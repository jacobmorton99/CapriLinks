-- Standard package "Lead alerts" gap: ingest_inbound_sms never wrote to
-- public.notifications, so lead alerts only ever fired for missed calls
-- (ingest_missed_call). This is the smallest-safe fix: insert one
-- notification, reusing the existing 'lead_follow_up' type (no enum
-- migration — see docs/known-issues.md for why ALTER TYPE ... ADD VALUE
-- is risky in this schema), only when the inbound message created a new
-- conversation (a genuine new lead, not every reply in an existing
-- thread), and never for STOP/START/consent-keyword messages. Both
-- Twilio and Telnyx inbound SMS go through this single RPC
-- (lib/communications/service.ts ingestInboundMessage), so this covers
-- both providers.

create or replace function public.ingest_inbound_sms(
  provider_key text, provider_account_reference text, external_event_id text,
  provider_message_id text, from_address text, to_address text, message_body text,
  payload_digest text, sanitized_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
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
  normalized_from text := trim(from_address);
  normalized_to text := trim(to_address);
  normalized_body text := trim(message_body);
  normalized_keyword text := upper(trim(message_body));
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  if normalized_from = '' or normalized_to = '' or normalized_body = '' then raise exception 'Inbound SMS fields are required'; end if;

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
  if is_new_conversation
    and normalized_keyword not in ('STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT', 'START', 'UNSTOP')
  then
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
    'notification_id', notification.id);
end;
$$;

revoke all on function public.ingest_inbound_sms(text, text, text, text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.ingest_inbound_sms(text, text, text, text, text, text, text, text, jsonb) to service_role;
