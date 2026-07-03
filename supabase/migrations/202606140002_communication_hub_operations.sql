-- Narrow, audited Communication Hub operations for customer portal users.

alter type public.conversation_status add value if not exists 'closed' after 'follow_up';

create or replace function public.set_conversation_read_state(
  target_conversation_id uuid,
  target_is_read boolean
)
returns public.conversations
language plpgsql
security definer
set search_path = public
as $$
declare
  conversation public.conversations;
  previous_unread_count integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into conversation
  from public.conversations
  where id = target_conversation_id
  for update;

  if conversation.id is null then raise exception 'Conversation not found'; end if;
  if not public.has_organization_capability(
    conversation.organization_id,
    conversation.location_id,
    'reply_to_communications'
  ) then raise exception 'Communication operation access required'; end if;
  if not public.has_active_communication_entitlement(conversation.location_id) then
    raise exception 'Communication Hub entitlement is not active';
  end if;

  previous_unread_count := conversation.unread_count;
  update public.conversations
  set unread_count = case when target_is_read then 0 else greatest(unread_count, 1) end
  where id = conversation.id
  returning * into conversation;

  if conversation.unread_count <> previous_unread_count then
    insert into public.audit_logs (
      organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata
    ) values (
      conversation.organization_id,
      conversation.location_id,
      auth.uid(),
      'conversation.read_state_changed',
      'conversation',
      conversation.id,
      jsonb_build_object(
        'previous_unread_count', previous_unread_count,
        'unread_count', conversation.unread_count,
        'is_read', target_is_read
      )
    );
  end if;

  return conversation;
end;
$$;

create or replace function public.transition_conversation_status(
  target_conversation_id uuid,
  target_status public.conversation_status
)
returns public.conversations
language plpgsql
security definer
set search_path = public
as $$
declare
  conversation public.conversations;
  previous_status public.conversation_status;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into conversation
  from public.conversations
  where id = target_conversation_id
  for update;

  if conversation.id is null then raise exception 'Conversation not found'; end if;
  if not public.has_organization_capability(
    conversation.organization_id,
    conversation.location_id,
    'reply_to_communications'
  ) then raise exception 'Communication operation access required'; end if;
  if not public.has_active_communication_entitlement(conversation.location_id) then
    raise exception 'Communication Hub entitlement is not active';
  end if;
  if target_status::text not in ('needs_reply', 'handled', 'follow_up', 'booked', 'closed') then
    raise exception 'Unsupported conversation status';
  end if;

  previous_status := conversation.status;
  if previous_status = target_status then return conversation; end if;

  update public.conversations
  set status = target_status,
      closed_at = case when target_status::text = 'closed' then now() else null end
  where id = conversation.id
  returning * into conversation;

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata
  ) values (
    conversation.organization_id,
    conversation.location_id,
    auth.uid(),
    'conversation.status_transitioned',
    'conversation',
    conversation.id,
    jsonb_build_object('from', previous_status, 'to', target_status)
  );

  return conversation;
end;
$$;

create or replace function public.assign_conversation(
  target_conversation_id uuid,
  target_user_id uuid,
  assignment_reason text default null
)
returns public.conversation_assignments
language plpgsql
security definer
set search_path = public
as $$
declare
  conversation public.conversations;
  assignment public.conversation_assignments;
  previous_assigned_user_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into conversation
  from public.conversations
  where id = target_conversation_id
  for update;

  if conversation.id is null then raise exception 'Conversation not found'; end if;
  if not public.has_organization_capability(
    conversation.organization_id,
    conversation.location_id,
    'assign_conversations'
  ) then raise exception 'Conversation assignment access required'; end if;
  if not public.has_active_communication_entitlement(conversation.location_id) then
    raise exception 'Communication Hub entitlement is not active';
  end if;
  if not exists (
    select 1
    from public.organization_memberships organization_membership
    where organization_membership.organization_id = conversation.organization_id
      and organization_membership.user_id = target_user_id
      and organization_membership.status = 'active'
      and (
        organization_membership.role in ('owner', 'admin')
        or exists (
          select 1
          from public.location_memberships location_membership
          where location_membership.organization_id = conversation.organization_id
            and location_membership.location_id = conversation.location_id
            and location_membership.user_id = target_user_id
        )
      )
  ) then raise exception 'Assignee must be an active member of the conversation location'; end if;

  select * into assignment
  from public.conversation_assignments
  where conversation_id = conversation.id and ended_at is null
  for update;

  if assignment.id is not null and assignment.assigned_user_id = target_user_id then
    return assignment;
  end if;

  previous_assigned_user_id := conversation.assigned_to;
  update public.conversation_assignments
  set ended_at = now()
  where conversation_id = conversation.id and ended_at is null;

  insert into public.conversation_assignments (
    organization_id, location_id, conversation_id, assigned_user_id, assigned_by, reason
  ) values (
    conversation.organization_id,
    conversation.location_id,
    conversation.id,
    target_user_id,
    auth.uid(),
    nullif(trim(assignment_reason), '')
  ) returning * into assignment;

  update public.conversations
  set assigned_to = target_user_id
  where id = conversation.id;

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata
  ) values (
    conversation.organization_id,
    conversation.location_id,
    auth.uid(),
    'conversation.assigned',
    'conversation',
    conversation.id,
    jsonb_build_object(
      'previous_assigned_user_id', previous_assigned_user_id,
      'assigned_user_id', target_user_id,
      'assignment_id', assignment.id,
      'reason', nullif(trim(assignment_reason), '')
    )
  );

  return assignment;
end;
$$;

create or replace function public.list_assignable_communication_members(target_location_id uuid)
returns table (
  user_id uuid,
  display_name text,
  role public.organization_role
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  target_organization_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select organization_id into target_organization_id
  from public.locations
  where id = target_location_id;

  if target_organization_id is null then raise exception 'Location not found'; end if;
  if not public.has_organization_capability(
    target_organization_id,
    target_location_id,
    'assign_conversations'
  ) then raise exception 'Conversation assignment access required'; end if;
  if not public.has_active_communication_entitlement(target_location_id) then
    raise exception 'Communication Hub entitlement is not active';
  end if;

  return query
  select
    membership.user_id,
    coalesce(nullif(trim(profile.full_name), ''), nullif(trim(profile.email), ''), 'Team member'),
    membership.role
  from public.organization_memberships membership
  left join public.user_profiles profile on profile.id = membership.user_id
  where membership.organization_id = target_organization_id
    and membership.status = 'active'
    and (
      membership.role in ('owner', 'admin')
      or exists (
        select 1
        from public.location_memberships location_membership
        where location_membership.organization_id = membership.organization_id
          and location_membership.location_id = target_location_id
          and location_membership.user_id = membership.user_id
      )
    )
  order by coalesce(nullif(trim(profile.full_name), ''), nullif(trim(profile.email), ''), membership.user_id::text), membership.user_id;
end;
$$;

create or replace function public.get_conversation_delivery_attempts(target_conversation_id uuid)
returns table (
  message_id uuid,
  attempt_number integer,
  status public.delivery_attempt_status,
  error_code text,
  error_category text,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  conversation public.conversations;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into conversation
  from public.conversations
  where id = target_conversation_id;

  if conversation.id is null then raise exception 'Conversation not found'; end if;
  if not public.can_access_location(conversation.location_id) then
    raise exception 'Conversation access required';
  end if;
  if not public.has_active_communication_entitlement(conversation.location_id) then
    raise exception 'Communication Hub entitlement is not active';
  end if;

  return query
  select
    attempt.message_id,
    attempt.attempt_number,
    attempt.status,
    attempt.error_code,
    attempt.error_category,
    attempt.updated_at
  from public.delivery_attempts attempt
  join public.messages message on message.id = attempt.message_id
  where message.conversation_id = target_conversation_id
  order by attempt.message_id, attempt.attempt_number desc;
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
  if outbound_mode not in ('disabled', 'test_allowlist', 'production') then raise exception 'Invalid SMS outbound mode'; end if;
  if outbound_mode = 'disabled' then raise exception 'SMS outbound is disabled'; end if;
  if nullif(trim(message_body), '') is null then raise exception 'Message body is required'; end if;
  if char_length(message_body) > 1600 then raise exception 'Message body exceeds SMS limit'; end if;

  select * into conversation from public.conversations where id = target_conversation_id for update;
  if conversation.id is null then raise exception 'Conversation not found'; end if;
  if not public.user_has_organization_capability(
    actor_user_id,
    conversation.organization_id,
    conversation.location_id,
    'reply_to_communications'
  ) then raise exception 'Communication reply access required'; end if;
  if not public.has_active_communication_entitlement(conversation.location_id) then
    raise exception 'Communication Hub entitlement is not active';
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
    actor_user_id,
    'message.outbound_queued',
    'message',
    queued_message.id,
    jsonb_build_object('conversation_id', conversation.id, 'outbound_mode', outbound_mode)
  );

  return queued_message;
end;
$$;

revoke all on function public.set_conversation_read_state(uuid, boolean) from public, anon;
revoke all on function public.transition_conversation_status(uuid, public.conversation_status) from public, anon;
revoke all on function public.assign_conversation(uuid, uuid, text) from public, anon;
revoke all on function public.list_assignable_communication_members(uuid) from public, anon;
revoke all on function public.get_conversation_delivery_attempts(uuid) from public, anon;
revoke all on function public.queue_sms_reply(uuid, text, uuid, text, text[]) from public, anon, authenticated;

grant execute on function public.set_conversation_read_state(uuid, boolean) to authenticated, service_role;
grant execute on function public.transition_conversation_status(uuid, public.conversation_status) to authenticated, service_role;
grant execute on function public.assign_conversation(uuid, uuid, text) to authenticated, service_role;
grant execute on function public.list_assignable_communication_members(uuid) to authenticated, service_role;
grant execute on function public.get_conversation_delivery_attempts(uuid) to authenticated, service_role;
grant execute on function public.queue_sms_reply(uuid, text, uuid, text, text[]) to service_role;
