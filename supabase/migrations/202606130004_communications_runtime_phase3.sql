alter table public.provider_events
  add constraint provider_events_id_tenant_unique unique (id, organization_id, location_id);

alter table public.messages
  add column provider_event_id uuid,
  add constraint messages_provider_event_tenant_fk
    foreign key (provider_event_id, organization_id, location_id)
    references public.provider_events(id, organization_id, location_id) on delete restrict;

create unique index messages_provider_event_unique_idx on public.messages(provider_event_id)
where provider_event_id is not null;

create unique index conversations_one_open_sms_thread_idx
on public.conversations(contact_id, communication_endpoint_id)
where closed_at is null and communication_endpoint_id is not null;

alter table public.communication_endpoints
  add constraint communication_endpoints_active_sms_account_check check (
    channel <> 'sms' or status <> 'active' or nullif(trim(provider_account_reference), '') is not null
  );

create unique index communication_endpoints_sms_route_unique_idx
on public.communication_endpoints(provider_key, provider_account_reference, normalized_address)
where channel = 'sms' and status = 'active';

create table public.conversation_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null,
  conversation_id uuid not null,
  assigned_user_id uuid not null references auth.users(id) on delete restrict,
  assigned_by uuid references auth.users(id) on delete set null,
  reason text,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  constraint conversation_assignments_id_tenant_unique unique (id, organization_id, location_id),
  constraint conversation_assignments_conversation_tenant_fk
    foreign key (conversation_id, organization_id, location_id)
    references public.conversations(id, organization_id, location_id) on delete cascade,
  constraint conversation_assignments_time_check check (ended_at is null or ended_at >= started_at)
);

create unique index conversation_assignments_one_active_idx
on public.conversation_assignments(conversation_id) where ended_at is null;
create index conversation_assignments_user_active_idx
on public.conversation_assignments(assigned_user_id, started_at desc) where ended_at is null;

create or replace function public.has_active_communication_entitlement(target_location_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.activated_services service
    join public.subscriptions subscription
      on subscription.id = service.subscription_id and subscription.organization_id = service.organization_id
    where service.location_id = target_location_id
      and service.service_type = 'communication_hub'
      and service.status = 'active'
      and subscription.status in ('trialing', 'active')
      and coalesce((subscription.entitlements->>'communication_hub')::boolean, false)
  );
$$;

create or replace function public.ingest_inbound_sms(
  provider_key text, provider_account_reference text, external_event_id text,
  provider_message_id text, from_address text, to_address text, message_body text,
  payload_digest text, sanitized_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  endpoint public.communication_endpoints;
  runtime_revision public.business_ai_profile_revisions;
  identity public.contact_channel_identities;
  contact public.contacts;
  conversation public.conversations;
  provider_event public.provider_events;
  message public.messages;
  created_contact_id uuid;
  normalized_from text := trim(from_address);
  normalized_to text := trim(to_address);
  normalized_body text := trim(message_body);
  normalized_keyword text := upper(trim(message_body));
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  if nullif(normalized_from, '') is null or nullif(normalized_to, '') is null then raise exception 'SMS addresses are required'; end if;
  if nullif(normalized_body, '') is null then raise exception 'SMS body is required'; end if;

  select * into endpoint from public.communication_endpoints candidate
  where candidate.channel = 'sms' and candidate.normalized_address = normalized_to
    and candidate.provider_key = ingest_inbound_sms.provider_key and candidate.status = 'active'
    and candidate.provider_account_reference = ingest_inbound_sms.provider_account_reference
  for update;
  if endpoint.id is null then raise exception 'Communication endpoint not found'; end if;
  if not public.has_active_communication_entitlement(endpoint.location_id) then raise exception 'Communication Hub entitlement is not active'; end if;

  select * into runtime_revision from public.get_active_business_ai_profile_revision(endpoint.location_id);
  if runtime_revision.id is null then raise exception 'Active runtime profile revision is required'; end if;

  insert into public.provider_events (
    organization_id, location_id, communication_endpoint_id, provider_key,
    provider_account_reference, external_event_id, event_type, payload_digest, payload
  ) values (
    endpoint.organization_id, endpoint.location_id, endpoint.id, ingest_inbound_sms.provider_key,
    ingest_inbound_sms.provider_account_reference, ingest_inbound_sms.external_event_id,
    'message.received', ingest_inbound_sms.payload_digest, coalesce(sanitized_payload, '{}'::jsonb)
  ) on conflict on constraint provider_events_idempotency_unique do nothing
  returning * into provider_event;

  if provider_event.id is null then
    select event.* into provider_event from public.provider_events event
    where event.provider_key = ingest_inbound_sms.provider_key
      and event.provider_account_reference = ingest_inbound_sms.provider_account_reference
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
    created_contact_id := contact.id;
    insert into public.contact_channel_identities (
      organization_id, location_id, contact_id, channel, normalized_address, display_address, is_primary, verified_at
    ) values (
      endpoint.organization_id, endpoint.location_id, contact.id, 'sms', normalized_from, normalized_from, true, now()
    ) on conflict (organization_id, location_id, channel, normalized_address) do nothing
    returning * into identity;
    if identity.id is null then
      delete from public.contacts where id = created_contact_id;
      select * into identity from public.contact_channel_identities candidate
      where candidate.organization_id = endpoint.organization_id and candidate.location_id = endpoint.location_id
        and candidate.channel = 'sms' and candidate.normalized_address = normalized_from;
    end if;
  end if;
  select * into contact from public.contacts where id = identity.contact_id;

  select * into conversation from public.conversations candidate
  where candidate.contact_id = contact.id and candidate.communication_endpoint_id = endpoint.id and candidate.closed_at is null
  order by candidate.last_activity_at desc limit 1 for update;
  if conversation.id is null then
    insert into public.conversations (
      organization_id, location_id, business_ai_profile_id, activated_service_id,
      contact_id, communication_endpoint_id, customer_name, customer_phone,
      channel, status, summary, first_message_at, last_activity_at, unread_count
    ) values (
      endpoint.organization_id, endpoint.location_id, runtime_revision.business_ai_profile_id, endpoint.activated_service_id,
      contact.id, endpoint.id, coalesce(contact.display_name, normalized_from), normalized_from,
      'sms', 'needs_reply', left(normalized_body, 500), now(), now(), 0
    ) on conflict (contact_id, communication_endpoint_id)
      where closed_at is null and communication_endpoint_id is not null do nothing
    returning * into conversation;
    if conversation.id is null then
      select * into conversation from public.conversations candidate
      where candidate.contact_id = contact.id and candidate.communication_endpoint_id = endpoint.id and candidate.closed_at is null
      for update;
    end if;
  end if;

  insert into public.messages (
    organization_id, location_id, conversation_id, contact_id, contact_channel_identity_id,
    communication_endpoint_id, business_ai_profile_id, profile_revision_id, provider_event_id,
    direction, sender_type, body, status, occurred_at, metadata
  ) values (
    endpoint.organization_id, endpoint.location_id, conversation.id, contact.id, identity.id,
    endpoint.id, runtime_revision.business_ai_profile_id, runtime_revision.id, provider_event.id,
    'inbound', 'contact', normalized_body, 'received', now(), jsonb_build_object('provider_message_id', provider_message_id)
  ) returning * into message;

  update public.conversations
  set customer_name = coalesce(contact.display_name, normalized_from), customer_phone = normalized_from,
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
  return jsonb_build_object('duplicate', false, 'provider_event_id', provider_event.id,
    'message_id', message.id, 'conversation_id', conversation.id);
end;
$$;

create or replace function public.queue_sms_reply(target_conversation_id uuid, message_body text)
returns public.messages
language plpgsql security definer set search_path = public
as $$
declare
  conversation public.conversations;
  endpoint public.communication_endpoints;
  identity public.contact_channel_identities;
  runtime_revision public.business_ai_profile_revisions;
  queued_message public.messages;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if nullif(trim(message_body), '') is null then raise exception 'Message body is required'; end if;
  if char_length(message_body) > 1600 then raise exception 'Message body exceeds SMS limit'; end if;
  select * into conversation from public.conversations where id = target_conversation_id for update;
  if conversation.id is null then raise exception 'Conversation not found'; end if;
  if not public.can_access_location(conversation.location_id) then raise exception 'Conversation access required'; end if;
  if not public.has_active_communication_entitlement(conversation.location_id) then raise exception 'Communication Hub entitlement is not active'; end if;
  select * into endpoint from public.communication_endpoints
  where id = conversation.communication_endpoint_id and channel = 'sms' and status = 'active';
  if endpoint.id is null then raise exception 'Active SMS endpoint is required'; end if;
  select * into identity from public.contact_channel_identities
  where contact_id = conversation.contact_id and organization_id = conversation.organization_id
    and location_id = conversation.location_id and channel = 'sms' and is_primary
  order by verified_at desc nulls last, created_at limit 1;
  if identity.id is null then raise exception 'SMS contact identity is required'; end if;
  if not public.can_send_communication(identity.id, 'transactional') then
    raise exception 'Communication consent does not permit this outbound message';
  end if;
  select * into runtime_revision from public.get_active_business_ai_profile_revision(conversation.location_id);
  if runtime_revision.id is null then raise exception 'Active runtime profile revision is required'; end if;
  insert into public.messages (
    organization_id, location_id, conversation_id, contact_id, contact_channel_identity_id,
    communication_endpoint_id, business_ai_profile_id, profile_revision_id,
    direction, sender_type, sender_user_id, body, status, occurred_at
  ) values (
    conversation.organization_id, conversation.location_id, conversation.id, conversation.contact_id, identity.id,
    endpoint.id, runtime_revision.business_ai_profile_id, runtime_revision.id,
    'outbound', 'user', auth.uid(), trim(message_body), 'queued', now()
  ) returning * into queued_message;
  insert into public.communication_outbox (
    organization_id, location_id, aggregate_type, aggregate_id, event_type, idempotency_key, payload
  ) values (
    queued_message.organization_id, queued_message.location_id, 'message', queued_message.id,
    'message.send_requested', 'message:' || queued_message.id || ':send', jsonb_build_object('message_id', queued_message.id)
  );
  update public.conversations set summary = left(trim(message_body), 500),
    last_activity_at = queued_message.occurred_at, status = 'handled', unread_count = 0
  where id = conversation.id;
  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (queued_message.organization_id, queued_message.location_id, auth.uid(),
    'message.outbound_queued', 'message', queued_message.id, jsonb_build_object('conversation_id', conversation.id));
  return queued_message;
end;
$$;

create or replace function public.apply_sms_delivery_receipt(
  provider_key text, provider_account_reference text, external_event_id text,
  provider_message_id text, delivery_status public.delivery_attempt_status,
  payload_digest text, error_code text default null, error_detail text default null,
  sanitized_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  attempt public.delivery_attempts;
  provider_event public.provider_events;
  mapped_message_status public.message_status;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  select * into attempt from public.delivery_attempts candidate
  where candidate.provider_key = apply_sms_delivery_receipt.provider_key
    and candidate.provider_message_id = apply_sms_delivery_receipt.provider_message_id for update;
  if attempt.id is null then raise exception 'Delivery attempt not found'; end if;
  insert into public.provider_events (
    organization_id, location_id, communication_endpoint_id, provider_key,
    provider_account_reference, external_event_id, event_type, payload_digest, payload
  ) values (
    attempt.organization_id, attempt.location_id, attempt.communication_endpoint_id,
    apply_sms_delivery_receipt.provider_key, apply_sms_delivery_receipt.provider_account_reference,
    apply_sms_delivery_receipt.external_event_id, 'message.delivery_status', payload_digest, coalesce(sanitized_payload, '{}'::jsonb)
  ) on conflict on constraint provider_events_idempotency_unique do nothing returning * into provider_event;
  if provider_event.id is null then
    return jsonb_build_object('duplicate', true, 'delivery_attempt_id', attempt.id, 'message_id', attempt.message_id);
  end if;
  update public.delivery_attempts
  set status = case
        when status = 'delivered' then status
        when status in ('failed', 'undelivered', 'cancelled') and delivery_status <> 'delivered' then status
        else delivery_status end,
      error_code = apply_sms_delivery_receipt.error_code,
      error_detail = left(apply_sms_delivery_receipt.error_detail, 2000),
      submitted_at = coalesce(submitted_at, now()),
      sent_at = case when delivery_status in ('sent', 'delivered') then coalesce(sent_at, now()) else sent_at end,
      delivered_at = case when delivery_status = 'delivered' then coalesce(delivered_at, now()) else delivered_at end,
      failed_at = case when delivery_status in ('failed', 'undelivered') then coalesce(failed_at, now()) else failed_at end
  where id = attempt.id returning * into attempt;
  mapped_message_status := case
    when attempt.status = 'delivered' then 'delivered'
    when attempt.status in ('failed', 'undelivered') then 'failed'
    when attempt.status in ('submitted', 'sent') then 'sent'
    when attempt.status = 'cancelled' then 'cancelled'
    else 'queued' end;
  update public.messages set status = case when status = 'delivered' then status else mapped_message_status end
  where id = attempt.message_id;
  update public.provider_events set status = 'processed', processed_at = now() where id = provider_event.id;
  if attempt.status in ('failed', 'undelivered') then
    insert into public.reliability_events (
      organization_id, location_id, event_type, severity, status, summary, details
    ) values (
      attempt.organization_id, attempt.location_id, 'sms_delivery_failed', 'medium', 'open',
      'An outbound SMS was not delivered.',
      jsonb_build_object(
        'message_id', attempt.message_id,
        'delivery_attempt_id', attempt.id,
        'error_code', apply_sms_delivery_receipt.error_code
      )
    );
  end if;
  return jsonb_build_object('duplicate', false, 'delivery_attempt_id', attempt.id,
    'message_id', attempt.message_id, 'status', attempt.status);
end;
$$;

create or replace function public.quarantine_communication_outbox(
  outbox_id uuid,
  worker_id text,
  error_category text,
  error_detail text
)
returns public.communication_outbox
language plpgsql security definer set search_path = public
as $$
declare
  quarantined public.communication_outbox;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  update public.communication_outbox
  set status = 'dead_letter', locked_at = null, locked_by = null,
      last_error = left(coalesce(error_detail, 'Delivery requires manual review'), 2000)
  where id = outbox_id and status = 'processing' and locked_by = worker_id
  returning * into quarantined;
  if quarantined.id is null then raise exception 'Outbox lease not found'; end if;
  insert into public.reliability_events (
    organization_id, location_id, event_type, severity, status, summary, details
  ) values (
    quarantined.organization_id, quarantined.location_id, 'communication_delivery_quarantined',
    'high', 'open', 'An outbound communication was quarantined to prevent a duplicate send.',
    jsonb_build_object(
      'outbox_id', quarantined.id,
      'event_type', quarantined.event_type,
      'error_category', nullif(trim(error_category), '')
    )
  );
  return quarantined;
end;
$$;

create or replace function public.assign_conversation(
  target_conversation_id uuid, target_user_id uuid, assignment_reason text default null
)
returns public.conversation_assignments
language plpgsql security definer set search_path = public
as $$
declare
  conversation public.conversations;
  assignment public.conversation_assignments;
begin
  select * into conversation from public.conversations where id = target_conversation_id for update;
  if conversation.id is null then raise exception 'Conversation not found'; end if;
  if not public.has_org_role(conversation.organization_id, array['owner','admin','manager']::public.organization_role[])
    or not public.can_access_location(conversation.location_id) then raise exception 'Conversation assignment access required'; end if;
  if not exists (
    select 1
    from public.organization_memberships organization_membership
    join public.location_memberships location_membership
      on location_membership.organization_id = organization_membership.organization_id
     and location_membership.user_id = organization_membership.user_id
     and location_membership.location_id = conversation.location_id
    where organization_membership.organization_id = conversation.organization_id
      and organization_membership.user_id = target_user_id
      and organization_membership.status = 'active'
  ) then raise exception 'Assignee must be an active member of the conversation location'; end if;
  if not exists (
    select 1 from public.organization_memberships membership
    where membership.organization_id = conversation.organization_id
      and membership.user_id = target_user_id and membership.status = 'active'
  ) then raise exception 'Assignee must be an active organization member'; end if;
  update public.conversation_assignments set ended_at = now()
  where conversation_id = conversation.id and ended_at is null;
  insert into public.conversation_assignments (
    organization_id, location_id, conversation_id, assigned_user_id, assigned_by, reason
  ) values (
    conversation.organization_id, conversation.location_id, conversation.id,
    target_user_id, auth.uid(), nullif(trim(assignment_reason), '')
  ) returning * into assignment;
  update public.conversations set assigned_to = target_user_id where id = conversation.id;
  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (conversation.organization_id, conversation.location_id, auth.uid(), 'conversation.assigned',
    'conversation', conversation.id, jsonb_build_object('assigned_user_id', target_user_id, 'assignment_id', assignment.id));
  return assignment;
end;
$$;

alter table public.conversation_assignments enable row level security;
create policy conversation_assignments_location_read on public.conversation_assignments for select
using (public.can_access_location(location_id));
revoke insert, update, delete on public.conversation_assignments from authenticated;
grant select on public.conversation_assignments to authenticated;
grant all privileges on public.conversation_assignments to service_role;

revoke all on function public.has_active_communication_entitlement(uuid) from public, anon;
revoke all on function public.ingest_inbound_sms(text,text,text,text,text,text,text,text,jsonb) from public, anon, authenticated;
revoke all on function public.apply_sms_delivery_receipt(text,text,text,text,public.delivery_attempt_status,text,text,text,jsonb) from public, anon, authenticated;
revoke all on function public.quarantine_communication_outbox(uuid,text,text,text) from public, anon, authenticated;
revoke all on function public.queue_sms_reply(uuid,text) from public, anon;
revoke all on function public.assign_conversation(uuid,uuid,text) from public, anon;
grant execute on function public.has_active_communication_entitlement(uuid) to authenticated, service_role;
grant execute on function public.ingest_inbound_sms(text,text,text,text,text,text,text,text,jsonb) to service_role;
grant execute on function public.apply_sms_delivery_receipt(text,text,text,text,public.delivery_attempt_status,text,text,text,jsonb) to service_role;
grant execute on function public.quarantine_communication_outbox(uuid,text,text,text) to service_role;
grant execute on function public.queue_sms_reply(uuid,text) to authenticated;
grant execute on function public.assign_conversation(uuid,uuid,text) to authenticated;
