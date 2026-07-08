-- Standard package "Missed call follow-up" MVP.
-- Every inbound call to a channel='phone' endpoint is treated as a missed call
-- (the business's own no-answer/busy forwarding is what routes the call here in
-- the first place — this migration does not build any call routing/IVR/dial logic).
-- Mirrors the existing ingest_inbound_sms shape: idempotent provider_events ledger,
-- contact/conversation resolution, and an outbox-enqueued follow-up so the existing
-- SMS outbound policy / A2P gate (claim_sms_communication_outbox) is the only place
-- that decides whether the follow-up text actually sends.

create unique index conversations_one_open_phone_thread_idx
on public.conversations(contact_id, communication_endpoint_id)
where channel = 'phone' and closed_at is null and communication_endpoint_id is not null;

create or replace function public.ingest_missed_call(
  provider_key text,
  provider_account_reference text,
  external_event_id text,
  provider_call_id text,
  from_address text,
  to_address text,
  call_status text,
  payload_digest text,
  sanitized_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  endpoint public.communication_endpoints;
  sms_endpoint public.communication_endpoints;
  phone_identity public.contact_channel_identities;
  sms_identity public.contact_channel_identities;
  contact public.contacts;
  existing_contact_id uuid;
  phone_conversation public.conversations;
  sms_conversation public.conversations;
  provider_event public.provider_events;
  call_message public.messages;
  followup_message public.messages;
  notification public.notifications;
  business_name text;
  followup_body text;
  followup_enqueued boolean := false;
  normalized_from text := trim(from_address);
  normalized_to text := trim(to_address);
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  if nullif(normalized_from, '') is null or nullif(normalized_to, '') is null then
    raise exception 'Call addresses are required';
  end if;

  select * into endpoint from public.communication_endpoints candidate
  where candidate.channel = 'phone' and candidate.normalized_address = normalized_to
    and candidate.provider_key = ingest_missed_call.provider_key and candidate.status = 'active'
    and candidate.provider_account_reference = ingest_missed_call.provider_account_reference
  for update;
  if endpoint.id is null then raise exception 'Communication endpoint not found'; end if;
  if not public.has_active_communication_entitlement(endpoint.location_id) then
    raise exception 'Communication Hub entitlement is not active';
  end if;

  -- Idempotent provider event ledger, identical shape to ingest_inbound_sms.
  insert into public.provider_events (
    organization_id, location_id, communication_endpoint_id, provider_key,
    provider_account_reference, external_event_id, event_category, event_type, payload_digest, payload
  ) values (
    endpoint.organization_id, endpoint.location_id, endpoint.id, ingest_missed_call.provider_key,
    ingest_missed_call.provider_account_reference, ingest_missed_call.external_event_id,
    'inbound', 'call.missed', ingest_missed_call.payload_digest, coalesce(sanitized_payload, '{}'::jsonb)
  ) on conflict on constraint provider_events_idempotency_unique do nothing
  returning * into provider_event;

  if provider_event.id is null then
    select event.* into provider_event from public.provider_events event
    where event.provider_key = ingest_missed_call.provider_key
      and event.provider_account_reference = ingest_missed_call.provider_account_reference
      and event.event_category = 'inbound' and event.event_type = 'call.missed'
      and event.external_event_id = ingest_missed_call.external_event_id;
    select existing.* into call_message from public.messages existing where existing.provider_event_id = provider_event.id;
    return jsonb_build_object('duplicate', true, 'provider_event_id', provider_event.id,
      'message_id', call_message.id, 'conversation_id', call_message.conversation_id);
  end if;

  -- Resolve/create the phone-channel identity. If this number already has an
  -- identity on any other channel (e.g. it texted before), contact_addresses
  -- canonicalization (resolve_contact_canonical_address) links the new phone
  -- identity to that same contact instead of creating a duplicate lead.
  select * into phone_identity from public.contact_channel_identities candidate
  where candidate.organization_id = endpoint.organization_id and candidate.location_id = endpoint.location_id
    and candidate.channel = 'phone' and candidate.normalized_address = normalized_from
  for update;

  if phone_identity.id is null then
    select address.contact_id into existing_contact_id
    from public.contact_addresses address
    where address.organization_id = endpoint.organization_id and address.location_id = endpoint.location_id
      and address.address_type = 'phone' and address.normalized_address = normalized_from
    limit 1;

    if existing_contact_id is null then
      insert into public.contacts (organization_id, location_id, display_name)
      values (endpoint.organization_id, endpoint.location_id, normalized_from)
      returning id into existing_contact_id;
    end if;

    insert into public.contact_channel_identities (
      organization_id, location_id, contact_id, channel, normalized_address, display_address, is_primary, verified_at
    ) values (
      endpoint.organization_id, endpoint.location_id, existing_contact_id, 'phone', normalized_from, normalized_from, true, now()
    ) on conflict (organization_id, location_id, channel, normalized_address) do nothing
    returning * into phone_identity;

    if phone_identity.id is null then
      select * into phone_identity from public.contact_channel_identities candidate
      where candidate.organization_id = endpoint.organization_id and candidate.location_id = endpoint.location_id
        and candidate.channel = 'phone' and candidate.normalized_address = normalized_from;
    end if;
  end if;
  select * into contact from public.contacts where id = phone_identity.contact_id;

  -- Resolve/create the phone-channel conversation, reusing the same open thread
  -- for repeated missed calls (mirrors conversations_one_open_sms_thread_idx).
  select * into phone_conversation from public.conversations candidate
  where candidate.contact_id = contact.id and candidate.communication_endpoint_id = endpoint.id
    and candidate.channel = 'phone' and candidate.closed_at is null
  order by candidate.last_activity_at desc limit 1 for update;

  if phone_conversation.id is null then
    insert into public.conversations (
      organization_id, location_id, business_ai_profile_id, activated_service_id,
      contact_id, communication_endpoint_id, customer_name, customer_phone,
      channel, status, summary, first_message_at, last_activity_at, unread_count
    ) values (
      endpoint.organization_id, endpoint.location_id, null, endpoint.activated_service_id,
      contact.id, endpoint.id, coalesce(contact.display_name, normalized_from), normalized_from,
      'phone', 'needs_reply', 'Missed call', now(), now(), 0
    ) on conflict (contact_id, communication_endpoint_id)
      where channel = 'phone' and closed_at is null and communication_endpoint_id is not null do nothing
    returning * into phone_conversation;
    if phone_conversation.id is null then
      select * into phone_conversation from public.conversations candidate
      where candidate.contact_id = contact.id and candidate.communication_endpoint_id = endpoint.id
        and candidate.channel = 'phone' and candidate.closed_at is null
      for update;
    end if;
  end if;

  insert into public.messages (
    organization_id, location_id, conversation_id, contact_id, contact_channel_identity_id,
    communication_endpoint_id, business_ai_profile_id, profile_revision_id, provider_event_id,
    channel, direction, sender_type, actor_type, body, status, occurred_at, metadata
  ) values (
    endpoint.organization_id, endpoint.location_id, phone_conversation.id, contact.id, phone_identity.id,
    endpoint.id, null, null, provider_event.id,
    'phone', 'inbound', 'contact', 'human_contact', 'Missed call', 'received', now(),
    jsonb_build_object('provider_call_id', provider_call_id, 'call_status', call_status)
  ) returning * into call_message;
  insert into public.message_parts (organization_id, location_id, message_id, sequence_number, part_type, content)
  values (call_message.organization_id, call_message.location_id, call_message.id, 1, 'text', 'Missed call');

  update public.conversations
  set customer_name = coalesce(contact.display_name, normalized_from), customer_phone = normalized_from,
      status = 'needs_reply', summary = 'Missed call',
      first_message_at = coalesce(first_message_at, call_message.occurred_at),
      last_activity_at = call_message.occurred_at, unread_count = unread_count + 1
  where id = phone_conversation.id;

  update public.provider_events set status = 'processed', processed_at = now() where id = provider_event.id;
  insert into public.audit_logs (organization_id, location_id, action, entity_type, entity_id, metadata)
  values (endpoint.organization_id, endpoint.location_id, 'message.missed_call_received', 'message', call_message.id,
    jsonb_build_object('conversation_id', phone_conversation.id, 'provider_event_id', provider_event.id));

  -- Automated follow-up SMS: only enqueued if the caller's number has not opted
  -- out of transactional SMS. Missed-call detection/notification above always
  -- happens regardless of consent; only the auto-text is consent-gated.
  -- Deliberately no per-contact throttling here yet — repeat missed calls each
  -- enqueue their own follow-up (only the conversation dedups). See
  -- docs/known-issues.md ("Missed-call follow-up SMS has no per-contact
  -- throttling") for the deferred 15-30min-window fix.
  select * into sms_identity from public.contact_channel_identities candidate
  where candidate.organization_id = endpoint.organization_id and candidate.location_id = endpoint.location_id
    and candidate.channel = 'sms' and candidate.normalized_address = normalized_from
  for update;

  if sms_identity.id is null then
    insert into public.contact_channel_identities (
      organization_id, location_id, contact_id, channel, normalized_address, display_address, is_primary, verified_at
    ) values (
      endpoint.organization_id, endpoint.location_id, contact.id, 'sms', normalized_from, normalized_from, true, now()
    ) on conflict (organization_id, location_id, channel, normalized_address) do nothing
    returning * into sms_identity;

    if sms_identity.id is null then
      select * into sms_identity from public.contact_channel_identities candidate
      where candidate.organization_id = endpoint.organization_id and candidate.location_id = endpoint.location_id
        and candidate.channel = 'sms' and candidate.normalized_address = normalized_from;
    end if;
  end if;

  if public.can_send_communication(sms_identity.id, 'transactional') then
    select * into sms_endpoint from public.communication_endpoints
    where organization_id = endpoint.organization_id and location_id = endpoint.location_id
      and channel = 'sms' and normalized_address = endpoint.normalized_address and status = 'active'
    limit 1;

    if sms_endpoint.id is not null then
      select business_ai_profiles.business_name into business_name
      from public.business_ai_profiles
      where business_ai_profiles.location_id = endpoint.location_id
      limit 1;
      followup_body := 'Hi, thanks for calling ' || coalesce(business_name, 'us')
        || '. Sorry we missed you. How can we help?';

      select * into sms_conversation from public.conversations candidate
      where candidate.contact_id = contact.id and candidate.communication_endpoint_id = sms_endpoint.id
        and candidate.channel = 'sms' and candidate.closed_at is null
      order by candidate.last_activity_at desc limit 1 for update;

      if sms_conversation.id is null then
        insert into public.conversations (
          organization_id, location_id, business_ai_profile_id, activated_service_id,
          contact_id, communication_endpoint_id, customer_name, customer_phone,
          channel, status, summary, first_message_at, last_activity_at, unread_count
        ) values (
          sms_endpoint.organization_id, sms_endpoint.location_id, null, sms_endpoint.activated_service_id,
          contact.id, sms_endpoint.id, coalesce(contact.display_name, normalized_from), normalized_from,
          'sms', 'handled', followup_body, now(), now(), 0
        ) on conflict (contact_id, communication_endpoint_id)
          where channel = 'sms' and closed_at is null and communication_endpoint_id is not null do nothing
        returning * into sms_conversation;
        if sms_conversation.id is null then
          select * into sms_conversation from public.conversations candidate
          where candidate.contact_id = contact.id and candidate.communication_endpoint_id = sms_endpoint.id
            and candidate.channel = 'sms' and candidate.closed_at is null
          for update;
        end if;
      end if;

      insert into public.messages (
        organization_id, location_id, conversation_id, contact_id, contact_channel_identity_id,
        communication_endpoint_id, business_ai_profile_id, profile_revision_id,
        channel, direction, sender_type, sender_user_id, actor_type, body, status, occurred_at
      ) values (
        sms_endpoint.organization_id, sms_endpoint.location_id, sms_conversation.id, contact.id, sms_identity.id,
        sms_endpoint.id, null, null, 'sms', 'outbound', 'system', null, 'system', followup_body, 'queued', now()
      ) returning * into followup_message;
      insert into public.message_parts (organization_id, location_id, message_id, sequence_number, part_type, content)
      values (followup_message.organization_id, followup_message.location_id, followup_message.id, 1, 'text', followup_body);
      insert into public.communication_outbox (
        organization_id, location_id, aggregate_type, aggregate_id, event_type, idempotency_key, payload
      ) values (
        followup_message.organization_id, followup_message.location_id, 'message', followup_message.id,
        'message.send_requested', 'message:' || followup_message.id || ':send', jsonb_build_object('message_id', followup_message.id)
      );
      update public.conversations
      set summary = left(followup_body, 500), last_activity_at = followup_message.occurred_at
      where id = sms_conversation.id;

      followup_enqueued := true;
    end if;
  end if;

  insert into public.notifications (
    organization_id, location_id, recipient_user_id, type, title, detail,
    requires_review, action_url, metadata, deduplication_key
  ) values (
    endpoint.organization_id, endpoint.location_id, null, 'lead_follow_up',
    'Missed call',
    case when followup_enqueued
      then 'A call from ' || normalized_from || ' was missed. A follow-up text has been queued.'
      else 'A call from ' || normalized_from || ' was missed. No follow-up text was sent (recipient has opted out of SMS).'
    end,
    true,
    '/communication-hub?conversation=' || phone_conversation.id,
    jsonb_build_object('conversation_id', phone_conversation.id, 'followup_enqueued', followup_enqueued),
    'missed_call:' || provider_event.id
  ) returning * into notification;

  return jsonb_build_object(
    'duplicate', false,
    'provider_event_id', provider_event.id,
    'message_id', call_message.id,
    'conversation_id', phone_conversation.id,
    'followup_enqueued', followup_enqueued,
    'notification_id', notification.id
  );
end;
$$;

revoke all on function public.ingest_missed_call(text, text, text, text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.ingest_missed_call(text, text, text, text, text, text, text, text, jsonb) to service_role;
