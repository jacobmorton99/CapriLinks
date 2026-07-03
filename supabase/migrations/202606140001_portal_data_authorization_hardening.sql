create type public.organization_capability as enum (
  'reply_to_communications',
  'assign_conversations',
  'manage_leads',
  'manage_tasks',
  'invite_users',
  'change_settings'
);

create type public.admin_capability as enum (
  'profile_review',
  'activation_manage',
  'tenant_directory_view',
  'subscription_manage',
  'support_manage',
  'reliability_manage',
  'platform_health_view',
  'customer_health_view',
  'analytics_view'
);

create type public.organization_invitation_status as enum (
  'pending',
  'accepted',
  'revoked',
  'expired'
);

create or replace function public.user_has_organization_capability(
  target_user_id uuid,
  target_organization_id uuid,
  target_location_id uuid,
  required_capability public.organization_capability
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_memberships membership
    where membership.organization_id = target_organization_id
      and membership.user_id = target_user_id
      and membership.status = 'active'
      and (
        (required_capability in ('reply_to_communications', 'manage_leads', 'manage_tasks')
          and membership.role in ('owner', 'admin', 'manager', 'staff'))
        or (required_capability = 'assign_conversations'
          and membership.role in ('owner', 'admin', 'manager'))
        or (required_capability in ('invite_users', 'change_settings')
          and membership.role in ('owner', 'admin'))
      )
      and (
        target_location_id is null
        or membership.role in ('owner', 'admin')
        or exists (
          select 1
          from public.location_memberships location_membership
          where location_membership.organization_id = target_organization_id
            and location_membership.location_id = target_location_id
            and location_membership.user_id = target_user_id
        )
      )
  );
$$;

create or replace function public.has_organization_capability(
  target_organization_id uuid,
  target_location_id uuid,
  required_capability public.organization_capability
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.user_has_organization_capability(
    auth.uid(), target_organization_id, target_location_id, required_capability
  );
$$;

create or replace function public.has_admin_capability(required_capability public.admin_capability)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_platform_roles platform_role
    where platform_role.user_id = auth.uid()
      and (
        platform_role.role = 'platform_admin'
        or (platform_role.role = 'operations')
        or (platform_role.role = 'support' and required_capability in (
          'tenant_directory_view', 'support_manage', 'reliability_manage',
          'platform_health_view', 'customer_health_view'
        ))
        or (platform_role.role = 'billing_admin' and required_capability in (
          'tenant_directory_view', 'subscription_manage'
        ))
        or (platform_role.role = 'analyst' and required_capability in (
          'platform_health_view', 'customer_health_view', 'analytics_view'
        ))
      )
  );
$$;

revoke all on function public.user_has_organization_capability(uuid, uuid, uuid, public.organization_capability) from public, anon, authenticated;
revoke all on function public.has_organization_capability(uuid, uuid, public.organization_capability) from public, anon;
revoke all on function public.has_admin_capability(public.admin_capability) from public, anon;
grant execute on function public.user_has_organization_capability(uuid, uuid, uuid, public.organization_capability) to service_role;
grant execute on function public.has_organization_capability(uuid, uuid, public.organization_capability) to authenticated, service_role;
grant execute on function public.has_admin_capability(public.admin_capability) to authenticated, service_role;

alter table public.leads
  alter column business_ai_profile_id drop not null,
  add constraint leads_id_tenant_unique unique (id, organization_id, location_id),
  add constraint leads_location_tenant_fk foreign key (location_id, organization_id)
    references public.locations(id, organization_id),
  add constraint leads_profile_tenant_fk foreign key (business_ai_profile_id, organization_id, location_id)
    references public.business_ai_profiles(id, organization_id, location_id),
  add constraint leads_conversation_tenant_fk foreign key (conversation_id, organization_id, location_id)
    references public.conversations(id, organization_id, location_id);

alter table public.tasks
  alter column business_ai_profile_id drop not null,
  add constraint tasks_id_tenant_unique unique (id, organization_id, location_id),
  add constraint tasks_location_tenant_fk foreign key (location_id, organization_id)
    references public.locations(id, organization_id),
  add constraint tasks_profile_tenant_fk foreign key (business_ai_profile_id, organization_id, location_id)
    references public.business_ai_profiles(id, organization_id, location_id),
  add constraint tasks_lead_tenant_fk foreign key (lead_id, organization_id, location_id)
    references public.leads(id, organization_id, location_id),
  add constraint tasks_conversation_tenant_fk foreign key (conversation_id, organization_id, location_id)
    references public.conversations(id, organization_id, location_id);

create or replace function public.enforce_operational_assignment_tenant()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.assigned_to is null then return new; end if;
  if not exists (
    select 1
    from public.organization_memberships membership
    where membership.organization_id = new.organization_id
      and membership.user_id = new.assigned_to
      and membership.status = 'active'
      and (
        membership.role in ('owner', 'admin')
        or exists (
          select 1 from public.location_memberships location_membership
          where location_membership.organization_id = new.organization_id
            and location_membership.location_id = new.location_id
            and location_membership.user_id = new.assigned_to
        )
      )
  ) then
    raise exception 'Assignee must be an active member with access to the record location';
  end if;
  return new;
end;
$$;

create trigger enforce_lead_assignment_tenant
before insert or update of assigned_to, organization_id, location_id on public.leads
for each row execute function public.enforce_operational_assignment_tenant();
create trigger enforce_task_assignment_tenant
before insert or update of assigned_to, organization_id, location_id on public.tasks
for each row execute function public.enforce_operational_assignment_tenant();

drop policy if exists leads_location_access on public.leads;
create policy leads_location_read on public.leads for select
using (public.can_access_location(location_id));
create policy leads_capability_insert on public.leads for insert
with check (public.has_organization_capability(organization_id, location_id, 'manage_leads'));
create policy leads_capability_update on public.leads for update
using (public.has_organization_capability(organization_id, location_id, 'manage_leads'))
with check (public.has_organization_capability(organization_id, location_id, 'manage_leads'));
create policy leads_capability_delete on public.leads for delete
using (public.has_organization_capability(organization_id, location_id, 'manage_leads'));

drop policy if exists tasks_location_access on public.tasks;
create policy tasks_location_read on public.tasks for select
using (public.can_access_location(location_id));
create policy tasks_capability_insert on public.tasks for insert
with check (public.has_organization_capability(organization_id, location_id, 'manage_tasks'));
create policy tasks_capability_update on public.tasks for update
using (public.has_organization_capability(organization_id, location_id, 'manage_tasks'))
with check (public.has_organization_capability(organization_id, location_id, 'manage_tasks'));
create policy tasks_capability_delete on public.tasks for delete
using (public.has_organization_capability(organization_id, location_id, 'manage_tasks'));

create or replace function public.audit_operational_transition()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  record_id uuid := coalesce(new.id, old.id);
  record_organization_id uuid := coalesce(new.organization_id, old.organization_id);
  record_location_id uuid := coalesce(new.location_id, old.location_id);
  audit_action text;
  audit_metadata jsonb;
begin
  if tg_table_name = 'leads' then
    if tg_op = 'INSERT' then
      audit_action := 'lead.created';
      audit_metadata := jsonb_build_object('stage', new.stage, 'assigned_to', new.assigned_to);
    elsif tg_op = 'DELETE' then
      audit_action := 'lead.deleted';
      audit_metadata := jsonb_build_object('stage', old.stage, 'assigned_to', old.assigned_to);
    elsif old.stage is distinct from new.stage
      or old.assigned_to is distinct from new.assigned_to
      or old.estimated_value is distinct from new.estimated_value
      or old.next_step is distinct from new.next_step then
      audit_action := 'lead.transitioned';
      audit_metadata := jsonb_build_object(
        'from_stage', old.stage, 'to_stage', new.stage,
        'from_assigned_to', old.assigned_to, 'to_assigned_to', new.assigned_to,
        'estimated_value_changed', old.estimated_value is distinct from new.estimated_value,
        'next_step_changed', old.next_step is distinct from new.next_step
      );
    end if;
  elsif tg_table_name = 'tasks' then
    if tg_op = 'INSERT' then
      audit_action := 'task.created';
      audit_metadata := jsonb_build_object('status', new.status, 'priority', new.priority, 'assigned_to', new.assigned_to);
    elsif tg_op = 'DELETE' then
      audit_action := 'task.deleted';
      audit_metadata := jsonb_build_object('status', old.status, 'priority', old.priority, 'assigned_to', old.assigned_to);
    elsif old.status is distinct from new.status
      or old.priority is distinct from new.priority
      or old.assigned_to is distinct from new.assigned_to
      or old.due_at is distinct from new.due_at then
      audit_action := 'task.transitioned';
      audit_metadata := jsonb_build_object(
        'from_status', old.status, 'to_status', new.status,
        'from_priority', old.priority, 'to_priority', new.priority,
        'from_assigned_to', old.assigned_to, 'to_assigned_to', new.assigned_to,
        'due_at_changed', old.due_at is distinct from new.due_at
      );
    end if;
  end if;

  if audit_action is not null then
    insert into public.audit_logs (
      organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata
    ) values (
      record_organization_id, record_location_id, auth.uid(), audit_action,
      case when tg_table_name = 'leads' then 'lead' else 'task' end,
      record_id, coalesce(audit_metadata, '{}'::jsonb)
    );
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger audit_lead_transition
after insert or update or delete on public.leads
for each row execute function public.audit_operational_transition();
create trigger audit_task_transition
after insert or update or delete on public.tasks
for each row execute function public.audit_operational_transition();

alter table public.notifications
  add column action_url text,
  add column metadata jsonb not null default '{}'::jsonb,
  add column deduplication_key text,
  add constraint notifications_action_url_internal_check check (
    action_url is null or (left(action_url, 1) = '/' and left(action_url, 2) <> '//')
  ),
  add constraint notifications_deduplication_key_not_blank check (
    deduplication_key is null or nullif(trim(deduplication_key), '') is not null
  );

create unique index notifications_scope_deduplication_unique
on public.notifications (
  organization_id,
  location_id,
  coalesce(recipient_user_id, '00000000-0000-0000-0000-000000000000'::uuid),
  deduplication_key
)
where deduplication_key is not null;

drop policy if exists notifications_location_update on public.notifications;
revoke insert, update, delete on public.notifications from authenticated;
grant select on public.notifications to authenticated;

create or replace function public.mark_notification_reviewed(target_notification_id uuid)
returns public.notifications
language plpgsql
security definer
set search_path = public
as $$
declare
  reviewed_notification public.notifications;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.notifications notification
  set reviewed_at = coalesce(notification.reviewed_at, now())
  where notification.id = target_notification_id
    and public.can_access_location(notification.location_id)
    and (notification.recipient_user_id is null or notification.recipient_user_id = auth.uid())
  returning notification.* into reviewed_notification;
  if reviewed_notification.id is null then raise exception 'Notification review access required'; end if;

  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (reviewed_notification.organization_id, reviewed_notification.location_id, auth.uid(),
    'notification.reviewed', 'notification', reviewed_notification.id, '{}'::jsonb);
  return reviewed_notification;
end;
$$;

revoke all on function public.mark_notification_reviewed(uuid) from public, anon;
grant execute on function public.mark_notification_reviewed(uuid) to authenticated, service_role;

create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  role public.organization_role not null,
  status public.organization_invitation_status not null default 'pending',
  token_hash text not null unique,
  invited_by uuid not null references auth.users(id) on delete restrict,
  expires_at timestamptz not null,
  accepted_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  revoked_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organization_invitations_id_org_unique unique (id, organization_id),
  constraint organization_invitations_email_normalized check (email = lower(trim(email)) and position('@' in email) > 1),
  constraint organization_invitations_token_hash_check check (token_hash ~ '^[0-9a-f]{64}$'),
  constraint organization_invitations_expiry_check check (expires_at > created_at),
  constraint organization_invitations_state_check check (
    (status = 'pending' and accepted_at is null and revoked_at is null)
    or (status = 'accepted' and accepted_by is not null and accepted_at is not null and revoked_at is null)
    or (status = 'revoked' and revoked_by is not null and revoked_at is not null and accepted_at is null)
    or (status = 'expired' and accepted_at is null and revoked_at is null)
  )
);

create table public.organization_invitation_locations (
  invitation_id uuid not null,
  organization_id uuid not null,
  location_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (invitation_id, location_id),
  constraint invitation_locations_invitation_org_fk
    foreign key (invitation_id, organization_id)
    references public.organization_invitations(id, organization_id) on delete cascade,
  constraint invitation_locations_location_org_fk
    foreign key (location_id, organization_id)
    references public.locations(id, organization_id) on delete cascade
);

create unique index organization_invitations_pending_email_unique
on public.organization_invitations(organization_id, email)
where status = 'pending';
create index organization_invitations_org_status_idx
on public.organization_invitations(organization_id, status, expires_at);

create trigger set_organization_invitations_updated_at
before update on public.organization_invitations
for each row execute function public.set_updated_at();

alter table public.organization_invitations enable row level security;
alter table public.organization_invitation_locations enable row level security;
revoke all privileges on public.organization_invitations, public.organization_invitation_locations from authenticated;
grant all privileges on public.organization_invitations, public.organization_invitation_locations to service_role;

create or replace function public.create_organization_invitation(
  target_organization_id uuid,
  invitee_email text,
  invitee_role public.organization_role,
  target_location_ids uuid[],
  invitation_token_hash text,
  invitation_expires_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  invitation_id uuid;
  caller_role public.organization_role;
  normalized_email text := lower(trim(invitee_email));
begin
  if not public.has_organization_capability(target_organization_id, null, 'invite_users') then
    raise exception 'Organization invitation access required';
  end if;
  select role into caller_role from public.organization_memberships
  where organization_id = target_organization_id and user_id = auth.uid() and status = 'active';
  if invitee_role = 'owner' then raise exception 'Owner access cannot be granted through an invitation'; end if;
  if caller_role = 'admin' and invitee_role = 'admin' then raise exception 'Only an owner can invite an administrator'; end if;
  if normalized_email = '' or position('@' in normalized_email) <= 1 then raise exception 'Valid invitee email is required'; end if;
  if invitation_token_hash !~ '^[0-9a-f]{64}$' then raise exception 'Invitation token hash is invalid'; end if;
  if invitation_expires_at <= now() or invitation_expires_at > now() + interval '30 days' then
    raise exception 'Invitation expiry must be within 30 days';
  end if;
  if invitee_role in ('manager', 'staff') and coalesce(cardinality(target_location_ids), 0) = 0 then
    raise exception 'Manager and staff invitations require at least one location';
  end if;
  if exists (
    select 1
    from public.organization_memberships membership
    join auth.users invited_user on invited_user.id = membership.user_id
    where membership.organization_id = target_organization_id
      and lower(invited_user.email) = normalized_email
      and membership.status in ('active', 'disabled')
  ) then raise exception 'Invitee already has an active or disabled organization membership'; end if;
  if exists (
    select 1 from unnest(coalesce(target_location_ids, array[]::uuid[])) location_id
    where not exists (
      select 1 from public.locations location
      where location.id = location_id and location.organization_id = target_organization_id
    )
  ) then raise exception 'Invitation location must belong to the organization'; end if;

  insert into public.organization_invitations (
    organization_id, email, role, token_hash, invited_by, expires_at
  ) values (
    target_organization_id, normalized_email, invitee_role,
    invitation_token_hash, auth.uid(), invitation_expires_at
  ) returning id into invitation_id;

  insert into public.organization_invitation_locations (invitation_id, organization_id, location_id)
  select invitation_id, target_organization_id, location_id
  from unnest(coalesce(target_location_ids, array[]::uuid[])) location_id;

  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (target_organization_id, auth.uid(), 'organization_invitation.created',
    'organization_invitation', invitation_id,
    jsonb_build_object('role', invitee_role, 'location_count', coalesce(cardinality(target_location_ids), 0)));
  return invitation_id;
end;
$$;

create or replace function public.accept_organization_invitation(invitation_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  invitation public.organization_invitations;
  accepting_email text;
  membership_id uuid;
  existing_membership public.organization_memberships;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if nullif(trim(invitation_token), '') is null then raise exception 'Invitation token is required'; end if;
  select lower(email) into accepting_email from auth.users where id = auth.uid();
  select * into invitation from public.organization_invitations candidate
  where candidate.token_hash = encode(extensions.digest(invitation_token, 'sha256'), 'hex')
  for update;
  if invitation.id is null then raise exception 'Invitation is invalid'; end if;
  if invitation.status <> 'pending' then raise exception 'Invitation is not pending'; end if;
  if invitation.expires_at <= now() then raise exception 'Invitation has expired'; end if;
  if accepting_email is null or accepting_email <> invitation.email then raise exception 'Invitation email does not match the authenticated user'; end if;
  select * into existing_membership from public.organization_memberships membership
  where membership.organization_id = invitation.organization_id and membership.user_id = auth.uid()
  for update;
  if existing_membership.status = 'active' then raise exception 'User is already an active organization member'; end if;
  if existing_membership.status = 'disabled' then raise exception 'Disabled membership requires administrator review'; end if;
  if existing_membership.id is null then
    insert into public.organization_memberships (organization_id, user_id, role, status, invited_by)
    values (invitation.organization_id, auth.uid(), invitation.role, 'active', invitation.invited_by)
    returning id into membership_id;
  else
    update public.organization_memberships
    set role = invitation.role, status = 'active', invited_by = invitation.invited_by
    where id = existing_membership.id returning id into membership_id;
  end if;

  insert into public.location_memberships (organization_id, location_id, user_id, role)
  select scope.organization_id, scope.location_id, auth.uid(), invitation.role
  from public.organization_invitation_locations scope
  where scope.invitation_id = invitation.id
  on conflict (location_id, user_id) do update set role = excluded.role;

  update public.organization_invitations
  set status = 'accepted', accepted_by = auth.uid(), accepted_at = now()
  where id = invitation.id;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (invitation.organization_id, auth.uid(), 'organization_invitation.accepted',
    'organization_invitation', invitation.id, jsonb_build_object('membership_id', membership_id));
  return membership_id;
end;
$$;

create or replace function public.revoke_organization_invitation(target_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare invitation public.organization_invitations;
begin
  select * into invitation from public.organization_invitations where id = target_invitation_id for update;
  if invitation.id is null then raise exception 'Invitation not found'; end if;
  if not public.has_organization_capability(invitation.organization_id, null, 'invite_users') then
    raise exception 'Organization invitation access required';
  end if;
  if invitation.status <> 'pending' then raise exception 'Only pending invitations can be revoked'; end if;
  update public.organization_invitations
  set status = 'revoked', revoked_by = auth.uid(), revoked_at = now()
  where id = invitation.id;
  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (invitation.organization_id, auth.uid(), 'organization_invitation.revoked',
    'organization_invitation', invitation.id, '{}'::jsonb);
end;
$$;

revoke all on function public.create_organization_invitation(uuid, text, public.organization_role, uuid[], text, timestamptz) from public, anon;
revoke all on function public.accept_organization_invitation(text) from public, anon;
revoke all on function public.revoke_organization_invitation(uuid) from public, anon;
grant execute on function public.create_organization_invitation(uuid, text, public.organization_role, uuid[], text, timestamptz) to authenticated;
grant execute on function public.accept_organization_invitation(text) to authenticated;
grant execute on function public.revoke_organization_invitation(uuid) to authenticated;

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
  if not public.has_organization_capability(
    conversation.organization_id, conversation.location_id, 'assign_conversations'
  ) then raise exception 'Conversation assignment access required'; end if;
  if not exists (
    select 1 from public.organization_memberships organization_membership
    where organization_membership.organization_id = conversation.organization_id
      and organization_membership.user_id = target_user_id
      and organization_membership.status = 'active'
      and (
        organization_membership.role in ('owner', 'admin')
        or exists (
          select 1 from public.location_memberships location_membership
          where location_membership.organization_id = conversation.organization_id
            and location_membership.location_id = conversation.location_id
            and location_membership.user_id = target_user_id
        )
      )
  ) then raise exception 'Assignee must be an active member of the conversation location'; end if;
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

revoke all on function public.enforce_operational_assignment_tenant() from public, anon, authenticated;
revoke all on function public.audit_operational_transition() from public, anon, authenticated;
