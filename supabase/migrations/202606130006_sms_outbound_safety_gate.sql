-- Outbound SMS is fail-closed until an explicit server-side mode permits it.

update public.communication_endpoints
set capabilities = jsonb_build_object(
      'sms', true,
      'inbound', true,
      'delivery_receipts', true,
      'test_outbound', false
    ) || capabilities || jsonb_build_object(
      'outbound', false,
      'a2p_10dlc_status', 'pending'
    )
where channel = 'sms';

alter table public.communication_endpoints
  add constraint communication_endpoints_sms_capabilities_check check (
    channel <> 'sms'
    or (
      jsonb_typeof(capabilities) = 'object'
      and (not capabilities ? 'inbound' or jsonb_typeof(capabilities->'inbound') = 'boolean')
      and (not capabilities ? 'outbound' or jsonb_typeof(capabilities->'outbound') = 'boolean')
      and (not capabilities ? 'test_outbound' or jsonb_typeof(capabilities->'test_outbound') = 'boolean')
      and coalesce(capabilities->>'a2p_10dlc_status', 'pending') in ('pending', 'approved', 'rejected', 'not_required')
      and not (
        coalesce(capabilities->>'outbound', 'false') = 'true'
        and coalesce(capabilities->>'a2p_10dlc_status', 'pending') <> 'approved'
      )
    )
  );

create or replace function public.queue_sms_reply(target_conversation_id uuid, message_body text)
returns public.messages
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'SMS outbound must use the server-enforced safety gate';
end;
$$;

create or replace function public.queue_sms_reply(
  target_conversation_id uuid,
  message_body text,
  actor_user_id uuid,
  outbound_mode text,
  allowed_recipients text[]
)
returns public.messages
language plpgsql
security definer
set search_path = public
as $$
declare
  conversation public.conversations;
  endpoint public.communication_endpoints;
  identity public.contact_channel_identities;
  queued_message public.messages;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  if actor_user_id is null then raise exception 'Authentication required'; end if;
  if outbound_mode not in ('disabled', 'test_allowlist', 'production') then
    raise exception 'Invalid SMS outbound mode';
  end if;
  if outbound_mode = 'disabled' then raise exception 'SMS outbound is disabled'; end if;
  if nullif(trim(message_body), '') is null then raise exception 'Message body is required'; end if;
  if char_length(message_body) > 1600 then raise exception 'Message body exceeds SMS limit'; end if;

  select * into conversation from public.conversations where id = target_conversation_id for update;
  if conversation.id is null then raise exception 'Conversation not found'; end if;
  if not (
    exists (
      select 1
      from public.user_platform_roles platform_role
      where platform_role.user_id = actor_user_id and platform_role.role = 'platform_admin'
    )
    or exists (
      select 1
      from public.organization_memberships membership
      where membership.organization_id = conversation.organization_id
        and membership.user_id = actor_user_id
        and membership.status = 'active'
        and (
          membership.role in ('owner', 'admin')
          or exists (
            select 1 from public.location_memberships location_membership
            where location_membership.location_id = conversation.location_id
              and location_membership.user_id = actor_user_id
          )
        )
    )
  ) then
    raise exception 'Conversation access required';
  end if;
  if not public.has_active_communication_entitlement(conversation.location_id) then
    raise exception 'Communication Hub entitlement is not active';
  end if;

  select * into endpoint from public.communication_endpoints
  where id = conversation.communication_endpoint_id and channel = 'sms' and status = 'active';
  if endpoint.id is null then raise exception 'Active SMS endpoint is required'; end if;

  select * into identity from public.contact_channel_identities
  where contact_id = conversation.contact_id and organization_id = conversation.organization_id
    and location_id = conversation.location_id and channel = 'sms' and is_primary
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
    channel, direction, sender_type, sender_user_id, actor_type, body, status, occurred_at
  ) values (
    conversation.organization_id, conversation.location_id, conversation.id, conversation.contact_id, identity.id,
    endpoint.id, null, null, 'sms', 'outbound', 'user', actor_user_id, 'human_user', trim(message_body), 'queued', now()
  ) returning * into queued_message;

  insert into public.message_parts (organization_id, location_id, message_id, sequence_number, part_type, content)
  values (queued_message.organization_id, queued_message.location_id, queued_message.id, 1, 'text', trim(message_body));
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
  values (queued_message.organization_id, queued_message.location_id, actor_user_id,
    'message.outbound_queued', 'message', queued_message.id,
    jsonb_build_object('conversation_id', conversation.id, 'outbound_mode', outbound_mode));
  return queued_message;
end;
$$;

create or replace function public.claim_communication_outbox(
  worker_id text,
  batch_size integer default 25,
  lease_seconds integer default 60
)
returns setof public.communication_outbox
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  if nullif(trim(worker_id), '') is null then raise exception 'Worker id is required'; end if;

  return query
  with candidates as (
    select outbox.id
    from public.communication_outbox outbox
    where outbox.event_type <> 'message.send_requested'
      and outbox.attempt_count < outbox.max_attempts
      and (
        (outbox.status in ('pending', 'failed') and outbox.available_at <= now())
        or (outbox.status = 'processing' and outbox.locked_at < now() - make_interval(secs => greatest(lease_seconds, 1)))
      )
    order by outbox.available_at, outbox.created_at
    for update skip locked
    limit least(greatest(batch_size, 1), 100)
  )
  update public.communication_outbox outbox
  set status = 'processing', attempt_count = outbox.attempt_count + 1,
      locked_at = now(), locked_by = trim(worker_id), last_error = null
  from candidates
  where outbox.id = candidates.id
  returning outbox.*;
end;
$$;

create or replace function public.claim_sms_communication_outbox(
  worker_id text,
  outbound_mode text,
  allowed_recipients text[],
  batch_size integer default 25,
  lease_seconds integer default 60
)
returns setof public.communication_outbox
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  if nullif(trim(worker_id), '') is null then raise exception 'Worker id is required'; end if;
  if outbound_mode not in ('disabled', 'test_allowlist', 'production') then
    raise exception 'Invalid SMS outbound mode';
  end if;
  if outbound_mode = 'disabled' then return; end if;

  return query
  with candidates as (
    select outbox.id
    from public.communication_outbox outbox
    join public.messages message on message.id = outbox.aggregate_id
    join public.contact_channel_identities identity on identity.id = message.contact_channel_identity_id
    join public.communication_endpoints endpoint on endpoint.id = message.communication_endpoint_id
    join public.activated_services service on service.id = endpoint.activated_service_id
    where outbox.aggregate_type = 'message'
      and outbox.event_type = 'message.send_requested'
      and message.channel = 'sms'
      and message.direction = 'outbound'
      and message.status = 'queued'
      and endpoint.channel = 'sms'
      and endpoint.status = 'active'
      and service.status = 'active'
      and public.has_active_communication_entitlement(message.location_id)
      and public.can_send_communication(identity.id, message.consent_purpose)
      and (
        (outbound_mode = 'test_allowlist'
          and coalesce(endpoint.capabilities->>'test_outbound', 'false') = 'true'
          and identity.normalized_address = any(coalesce(allowed_recipients, array[]::text[])))
        or
        (outbound_mode = 'production'
          and coalesce(endpoint.capabilities->>'outbound', 'false') = 'true'
          and coalesce(endpoint.capabilities->>'a2p_10dlc_status', 'pending') = 'approved')
      )
      and outbox.attempt_count < outbox.max_attempts
      and (
        (outbox.status in ('pending', 'failed') and outbox.available_at <= now())
        or (outbox.status = 'processing' and outbox.locked_at < now() - make_interval(secs => greatest(lease_seconds, 1)))
      )
    order by outbox.available_at, outbox.created_at
    for update of outbox skip locked
    limit least(greatest(batch_size, 1), 100)
  )
  update public.communication_outbox outbox
  set status = 'processing', attempt_count = outbox.attempt_count + 1,
      locked_at = now(), locked_by = trim(worker_id), last_error = null
  from candidates
  where outbox.id = candidates.id
  returning outbox.*;
end;
$$;

revoke all on function public.queue_sms_reply(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.queue_sms_reply(uuid, text, uuid, text, text[]) from public, anon, authenticated;
revoke all on function public.claim_sms_communication_outbox(text, text, text[], integer, integer) from public, anon, authenticated;
grant execute on function public.queue_sms_reply(uuid, text, uuid, text, text[]) to service_role;
grant execute on function public.claim_sms_communication_outbox(text, text, text[], integer, integer) to service_role;
