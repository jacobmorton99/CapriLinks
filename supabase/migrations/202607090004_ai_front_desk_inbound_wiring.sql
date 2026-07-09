-- Wires the existing AI Front Desk answer engine into live inbound SMS for
-- Pro-eligible locations. Two changes:
--
-- 1. ingest_inbound_sms now returns is_consent_keyword so the application
--    layer can skip AI entirely for STOP/START/etc. without re-deriving the
--    keyword list in TypeScript (avoids drift between SQL and TS copies).
--    Purely additive to the returned jsonb — every existing field, all
--    existing behavior (contact/conversation/message/consent/notification
--    logic) is unchanged.
--
-- 2. queue_ai_sms_reply is a new service-role-only RPC for AI-authored
--    replies, mirroring queue_sms_reply's exact shape (same entitlement,
--    endpoint, identity, consent, and outbound-mode/A2P/test-allowlist gates)
--    but for actor_type='ai_agent' instead of a human user. It additionally
--    re-checks the ai_front_desk entitlement itself — the same
--    never-trust-the-caller-alone pattern used everywhere else in this
--    schema (see runAiFrontDeskTestAction's re-check of the admin capability
--    gate). Requires business_ai_profile_id/profile_revision_id, satisfying
--    the existing messages_ai_actor_profile_check constraint.

create or replace function public.ingest_inbound_sms(
  provider_key text, provider_account_reference text, external_event_id text,
  provider_message_id text, from_address text, to_address text, message_body text,
  payload_digest text, sanitized_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  endpoint public.communication_endpoints;
  identity public.contact_channel_identities;
  canonical_address public.contact_addresses;
  contact public.contacts;
  conversation public.conversations;
  provider_event public.provider_events;
  message public.messages;
  notification public.notifications;
  runtime_profile_id uuid;
  runtime_revision_id uuid;
  is_new_conversation boolean := false;
  is_consent_keyword boolean := false;
  normalized_from text := trim(from_address);
  normalized_to text := trim(to_address);
  normalized_body text := trim(message_body);
  normalized_keyword text := upper(trim(message_body));
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  if normalized_from = '' or normalized_to = '' or normalized_body = '' then raise exception 'Inbound SMS fields are required'; end if;

  is_consent_keyword := normalized_keyword in ('STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT', 'START', 'UNSTOP');

  select * into endpoint from public.communication_endpoints candidate
  where candidate.channel = 'sms' and candidate.normalized_address = normalized_to
    and candidate.provider_key = ingest_inbound_sms.provider_key and candidate.status = 'active'
    and candidate.provider_account_reference = ingest_inbound_sms.provider_account_reference
  for update;
  if endpoint.id is null then raise exception 'Communication endpoint not found'; end if;
  if not public.has_active_communication_entitlement(endpoint.location_id) then raise exception 'Communication Hub entitlement is not active'; end if;

  select revision.business_ai_profile_id, revision.id
  into runtime_profile_id, runtime_revision_id
  from public.get_active_business_ai_profile_revision(endpoint.location_id) revision;

  insert into public.provider_events (
    organization_id, location_id, communication_endpoint_id, provider_key,
    provider_account_reference, external_event_id, event_category, event_type, payload_digest, payload
  ) values (
    endpoint.organization_id, endpoint.location_id, endpoint.id, ingest_inbound_sms.provider_key,
    ingest_inbound_sms.provider_account_reference, ingest_inbound_sms.external_event_id,
    'inbound', 'message.received', ingest_inbound_sms.payload_digest, coalesce(sanitized_payload, '{}'::jsonb)
  ) on conflict on constraint provider_events_idempotency_unique do nothing
  returning * into provider_event;

  if provider_event.id is null then
    select event.* into provider_event from public.provider_events event
    where event.provider_key = ingest_inbound_sms.provider_key
      and event.provider_account_reference = ingest_inbound_sms.provider_account_reference
      and event.event_category = 'inbound'
      and event.event_type = 'message.received'
      and event.external_event_id = ingest_inbound_sms.external_event_id;
    select existing_message.* into message from public.messages existing_message where existing_message.provider_event_id = provider_event.id;
    return jsonb_build_object('duplicate', true, 'provider_event_id', provider_event.id,
      'message_id', message.id, 'conversation_id', message.conversation_id);
  end if;

  select * into identity from public.contact_channel_identities candidate
  where candidate.organization_id = endpoint.organization_id and candidate.location_id = endpoint.location_id
    and candidate.channel = 'sms' and candidate.normalized_address = normalized_from
  for update;

  if identity.id is null then
    insert into public.contacts (organization_id, location_id, display_name)
    values (endpoint.organization_id, endpoint.location_id, normalized_from) returning * into contact;
    insert into public.contact_addresses (
      organization_id, location_id, contact_id, address_type, normalized_address,
      display_address, verified_at
    ) values (
      endpoint.organization_id, endpoint.location_id, contact.id, 'phone', normalized_from,
      normalized_from, now()
    ) returning * into canonical_address;
    insert into public.contact_channel_identities (
      organization_id, location_id, contact_id, contact_address_id, channel,
      normalized_address, display_address, is_primary, verified_at
    ) values (
      endpoint.organization_id, endpoint.location_id, contact.id, canonical_address.id, 'sms',
      normalized_from, normalized_from, true, now()
    ) returning * into identity;
  end if;
  select * into contact from public.contacts where id = identity.contact_id;

  select * into conversation from public.conversations candidate
  where candidate.contact_id = contact.id and candidate.communication_endpoint_id = endpoint.id
    and candidate.channel = 'sms' and candidate.closed_at is null
  for update;
  is_new_conversation := conversation.id is null;
  if conversation.id is null then
    insert into public.conversations (
      organization_id, location_id, business_ai_profile_id, activated_service_id,
      contact_id, communication_endpoint_id, customer_name, customer_phone,
      channel, thread_key, status, summary, first_message_at, last_activity_at, unread_count
    ) values (
      endpoint.organization_id, endpoint.location_id, runtime_profile_id, endpoint.activated_service_id,
      contact.id, endpoint.id, coalesce(contact.display_name, normalized_from), normalized_from,
      'sms', 'sms:' || contact.id::text || ':' || endpoint.id::text,
      'needs_reply', normalized_body, now(), now(), 0
    ) on conflict (contact_id, communication_endpoint_id)
      where channel = 'sms' and closed_at is null and communication_endpoint_id is not null do nothing
    returning * into conversation;
    if conversation.id is null then
      is_new_conversation := false;
      select * into conversation from public.conversations candidate
      where candidate.contact_id = contact.id and candidate.communication_endpoint_id = endpoint.id
        and candidate.channel = 'sms' and candidate.closed_at is null
      for update;
    end if;
  end if;

  insert into public.messages (
    organization_id, location_id, conversation_id, contact_id, contact_channel_identity_id,
    communication_endpoint_id, business_ai_profile_id, profile_revision_id, provider_event_id,
    channel, direction, sender_type, actor_type, body, status, occurred_at, metadata
  ) values (
    endpoint.organization_id, endpoint.location_id, conversation.id, contact.id, identity.id,
    endpoint.id, runtime_profile_id, runtime_revision_id, provider_event.id,
    'sms', 'inbound', 'contact', 'human_contact', normalized_body, 'received', now(),
    jsonb_build_object('provider_message_id', provider_message_id)
  ) returning * into message;
  insert into public.message_parts (organization_id, location_id, message_id, sequence_number, part_type, content)
  values (message.organization_id, message.location_id, message.id, 1, 'text', normalized_body);

  update public.conversations
  set business_ai_profile_id = coalesce(business_ai_profile_id, runtime_profile_id),
      channel = 'sms', status = 'needs_reply', summary = left(normalized_body, 500),
      first_message_at = coalesce(first_message_at, message.occurred_at),
      last_activity_at = message.occurred_at, unread_count = unread_count + 1
  where id = conversation.id returning * into conversation;

  if normalized_keyword in ('STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT') then
    update public.communication_consents set superseded_at = now()
    where contact_channel_identity_id = identity.id and purpose = 'transactional' and superseded_at is null;
    insert into public.communication_consents (
      organization_id, location_id, contact_id, contact_channel_identity_id, channel, purpose, status, source, evidence
    ) values (
      endpoint.organization_id, endpoint.location_id, contact.id, identity.id, 'sms', 'transactional',
      'opted_out', 'keyword_stop', jsonb_build_object('provider_event_id', provider_event.id)
    );
  elsif normalized_keyword in ('START', 'UNSTOP') then
    update public.communication_consents set superseded_at = now()
    where contact_channel_identity_id = identity.id and purpose = 'transactional' and superseded_at is null;
    insert into public.communication_consents (
      organization_id, location_id, contact_id, contact_channel_identity_id, channel, purpose, status, source, evidence
    ) values (
      endpoint.organization_id, endpoint.location_id, contact.id, identity.id, 'sms', 'transactional',
      'granted', 'keyword_start', jsonb_build_object('provider_event_id', provider_event.id)
    );
  end if;

  update public.provider_events set status = 'processed', processed_at = now() where id = provider_event.id;
  insert into public.audit_logs (organization_id, location_id, action, entity_type, entity_id, metadata)
  values (endpoint.organization_id, endpoint.location_id, 'message.inbound_received', 'message', message.id,
    jsonb_build_object('conversation_id', conversation.id, 'provider_event_id', provider_event.id));

  -- Lead alert: only for a genuine new lead (new conversation), never for a
  -- bare consent keyword (STOP/START/etc. are opt-out/opt-in mechanics, not
  -- leads). Reuses the existing 'lead_follow_up' notification type rather
  -- than adding an enum value. deduplication_key on provider_event.id means
  -- a retried webhook delivery (which already short-circuits above via the
  -- provider_events idempotency check) can never produce a second row here.
  if is_new_conversation and not is_consent_keyword then
    insert into public.notifications (
      organization_id, location_id, recipient_user_id, type, title, detail,
      requires_review, action_url, metadata, deduplication_key
    ) values (
      endpoint.organization_id, endpoint.location_id, null, 'lead_follow_up',
      'New message',
      'New message from ' || normalized_from || ': ' || left(normalized_body, 200),
      true,
      '/communication-hub?conversation=' || conversation.id,
      jsonb_build_object('conversation_id', conversation.id, 'message_id', message.id),
      'inbound_sms:' || provider_event.id
    ) returning * into notification;
  end if;

  return jsonb_build_object('duplicate', false, 'provider_event_id', provider_event.id,
    'message_id', message.id, 'conversation_id', conversation.id,
    'notification_id', notification.id, 'is_consent_keyword', is_consent_keyword);
end;
$$;

revoke all on function public.ingest_inbound_sms(text, text, text, text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.ingest_inbound_sms(text, text, text, text, text, text, text, text, jsonb) to service_role;

-- ─── AI-authored outbound reply ──────────────────────────────────────────────

create or replace function public.queue_ai_sms_reply(
  target_conversation_id uuid,
  message_body text,
  business_ai_profile_id uuid,
  profile_revision_id uuid,
  confidence integer,
  provider_name text,
  outbound_mode text,
  allowed_recipients text[]
)
returns public.messages
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  conversation public.conversations;
  endpoint public.communication_endpoints;
  identity public.contact_channel_identities;
  queued_message public.messages;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  if queue_ai_sms_reply.business_ai_profile_id is null or queue_ai_sms_reply.profile_revision_id is null then
    raise exception 'AI-authored replies require the generating profile and revision';
  end if;
  if outbound_mode not in ('disabled', 'test_allowlist', 'production') then raise exception 'Invalid SMS outbound mode'; end if;
  if outbound_mode = 'disabled' then raise exception 'SMS outbound is disabled'; end if;
  if nullif(trim(message_body), '') is null then raise exception 'Message body is required'; end if;
  if char_length(message_body) > 1600 then raise exception 'Message body exceeds SMS limit'; end if;

  select * into conversation from public.conversations where id = target_conversation_id for update;
  if conversation.id is null then raise exception 'Conversation not found'; end if;

  -- Never trust the caller alone: re-check both entitlements here, the same
  -- as every other privileged RPC in this schema.
  if not public.has_active_communication_entitlement(conversation.location_id) then
    raise exception 'Communication Hub entitlement is not active';
  end if;
  if not public.check_entitlement(conversation.organization_id, 'ai_front_desk', conversation.location_id) then
    raise exception 'AI Front Desk entitlement is not active';
  end if;

  select * into endpoint from public.communication_endpoints
  where id = conversation.communication_endpoint_id and channel = 'sms' and status = 'active';
  if endpoint.id is null then raise exception 'Active SMS endpoint is required'; end if;

  select * into identity from public.contact_channel_identities
  where contact_id = conversation.contact_id
    and organization_id = conversation.organization_id
    and location_id = conversation.location_id
    and channel = 'sms'
    and is_primary
  limit 1;
  if identity.id is null then raise exception 'SMS contact identity is required'; end if;
  if not public.can_send_communication(identity.id, 'transactional') then
    raise exception 'Communication consent does not permit this outbound message';
  end if;

  if outbound_mode = 'test_allowlist' then
    if coalesce(endpoint.capabilities->>'test_outbound', 'false') <> 'true' then
      raise exception 'SMS endpoint is not enabled for test outbound';
    end if;
    if not (identity.normalized_address = any(coalesce(allowed_recipients, array[]::text[]))) then
      raise exception 'SMS recipient is not in the test allowlist';
    end if;
  elsif outbound_mode = 'production' then
    if coalesce(endpoint.capabilities->>'outbound', 'false') <> 'true'
      or coalesce(endpoint.capabilities->>'a2p_10dlc_status', 'pending') <> 'approved' then
      raise exception 'SMS production outbound requires A2P approval';
    end if;
  end if;

  insert into public.messages (
    organization_id, location_id, conversation_id, contact_id, contact_channel_identity_id,
    communication_endpoint_id, business_ai_profile_id, profile_revision_id,
    channel, direction, sender_type, actor_type, body, status, occurred_at, metadata
  ) values (
    conversation.organization_id, conversation.location_id, conversation.id, conversation.contact_id, identity.id,
    endpoint.id, queue_ai_sms_reply.business_ai_profile_id, queue_ai_sms_reply.profile_revision_id,
    'sms', 'outbound', 'system', 'ai_agent', trim(message_body), 'queued', now(),
    jsonb_build_object('ai_generated', true, 'confidence', confidence, 'provider_name', provider_name)
  ) returning * into queued_message;

  insert into public.message_parts (organization_id, location_id, message_id, sequence_number, part_type, content)
  values (queued_message.organization_id, queued_message.location_id, queued_message.id, 1, 'text', trim(message_body));

  insert into public.communication_outbox (
    organization_id, location_id, aggregate_type, aggregate_id, event_type, idempotency_key, payload
  ) values (
    queued_message.organization_id, queued_message.location_id, 'message', queued_message.id,
    'message.send_requested', 'message:' || queued_message.id || ':send', jsonb_build_object('message_id', queued_message.id)
  );

  update public.conversations
  set summary = left(trim(message_body), 500),
      last_activity_at = queued_message.occurred_at,
      status = 'handled',
      unread_count = 0,
      closed_at = null
  where id = conversation.id;

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata
  ) values (
    queued_message.organization_id,
    queued_message.location_id,
    null,
    'message.ai_reply_queued',
    'message',
    queued_message.id,
    jsonb_build_object('conversation_id', conversation.id, 'confidence', confidence, 'provider_name', provider_name, 'outbound_mode', outbound_mode)
  );

  return queued_message;
end;
$$;

revoke all on function public.queue_ai_sms_reply(uuid, text, uuid, uuid, integer, text, text, text[]) from public, anon, authenticated;
grant execute on function public.queue_ai_sms_reply(uuid, text, uuid, uuid, integer, text, text, text[]) to service_role;
