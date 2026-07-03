create or replace function public.has_platform_role(allowed_roles public.platform_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_platform_roles roles
    where roles.user_id = auth.uid()
      and roles.role = any(allowed_roles)
  );
$$;

create or replace function public.is_platform_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_platform_role(
    array['platform_admin', 'operations', 'support', 'billing_admin', 'analyst']::public.platform_role[]
  );
$$;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_platform_role(array['platform_admin']::public.platform_role[]);
$$;

create or replace function public.is_platform_operator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_platform_role(
    array['platform_admin', 'operations']::public.platform_role[]
  );
$$;

create or replace function public.is_org_member(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_platform_operator() or exists (
    select 1
    from public.organization_memberships memberships
    where memberships.organization_id = org_id
      and memberships.user_id = auth.uid()
      and memberships.status = 'active'
  );
$$;

create or replace function public.has_org_role(org_id uuid, allowed_roles public.organization_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_platform_operator() or exists (
    select 1
    from public.organization_memberships memberships
    where memberships.organization_id = org_id
      and memberships.user_id = auth.uid()
      and memberships.status = 'active'
      and memberships.role = any(allowed_roles)
  );
$$;

create or replace function public.can_access_location(loc_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_platform_operator() or exists (
    select 1
    from public.locations locations
    join public.organization_memberships org_membership
      on org_membership.organization_id = locations.organization_id
     and org_membership.user_id = auth.uid()
     and org_membership.status = 'active'
    where locations.id = loc_id
      and (
        org_membership.role in ('owner', 'admin', 'manager')
        or exists (
          select 1
          from public.location_memberships location_membership
          where location_membership.location_id = loc_id
            and location_membership.user_id = auth.uid()
        )
      )
  );
$$;

revoke all on function public.has_platform_role(public.platform_role[]) from public;
revoke all on function public.is_platform_staff() from public;
revoke all on function public.is_platform_admin() from public;
revoke all on function public.is_platform_operator() from public;
revoke all on function public.is_org_member(uuid) from public;
revoke all on function public.has_org_role(uuid, public.organization_role[]) from public;
revoke all on function public.can_access_location(uuid) from public;
grant execute on function public.has_platform_role(public.platform_role[]) to authenticated;
grant execute on function public.is_platform_staff() to authenticated;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.is_platform_operator() to authenticated;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.has_org_role(uuid, public.organization_role[]) to authenticated;
grant execute on function public.can_access_location(uuid) to authenticated;

create or replace function public.create_customer_foundation(
  org_name text,
  location_name text,
  business_name text
)
returns table (organization_id uuid, location_id uuid, business_ai_profile_id uuid)
language plpgsql
security definer
set search_path = public
as $$
declare
  new_org_id uuid;
  new_location_id uuid;
  new_profile_id uuid;
  new_revision_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if nullif(trim(org_name), '') is null
    or nullif(trim(location_name), '') is null
    or nullif(trim(business_name), '') is null then
    raise exception 'Organization, location, and business names are required';
  end if;

  insert into public.organizations (name, created_by)
  values (trim(org_name), auth.uid())
  returning id into new_org_id;

  insert into public.organization_memberships (organization_id, user_id, role, status)
  values (new_org_id, auth.uid(), 'owner', 'active');

  insert into public.locations (organization_id, name)
  values (new_org_id, trim(location_name))
  returning id into new_location_id;

  insert into public.location_memberships (organization_id, location_id, user_id, role)
  values (new_org_id, new_location_id, auth.uid(), 'owner');

  insert into public.business_ai_profiles (
    organization_id, location_id, business_name, status, profile_health, profile_strength
  ) values (
    new_org_id, new_location_id, trim(business_name), 'draft', 'action_required', 10
  ) returning id into new_profile_id;

  insert into public.business_ai_profile_revisions (
    business_ai_profile_id, organization_id, location_id, version_number, status, created_by
  ) values (
    new_profile_id, new_org_id, new_location_id, 1, 'draft', auth.uid()
  ) returning id into new_revision_id;

  update public.business_ai_profiles
  set current_revision_id = new_revision_id
  where id = new_profile_id;

  insert into public.subscriptions (
    organization_id, scope, plan_code, status, entitlements
  ) values (
    new_org_id, 'organization', 'foundation', 'trialing', '{}'::jsonb
  );

  organization_id := new_org_id;
  location_id := new_location_id;
  business_ai_profile_id := new_profile_id;
  return next;
end;
$$;

revoke all on function public.create_customer_foundation(text, text, text) from public;
grant execute on function public.create_customer_foundation(text, text, text) to authenticated;

create or replace function public.approve_business_ai_profile_revision(revision_id uuid)
returns public.business_ai_profile_revisions
language plpgsql
security definer
set search_path = public
as $$
declare
  approved_revision public.business_ai_profile_revisions;
begin
  if not public.has_platform_role(array['platform_admin', 'operations']::public.platform_role[]) then
    raise exception 'Platform operations access required';
  end if;

  update public.business_ai_profile_revisions
  set status = 'superseded'
  where business_ai_profile_id = (
    select business_ai_profile_id from public.business_ai_profile_revisions where id = revision_id
  ) and status = 'approved' and id <> revision_id;

  update public.business_ai_profile_revisions
  set status = 'approved', approved_by = auth.uid(), approved_at = now()
  where id = revision_id
  returning * into approved_revision;

  if approved_revision.id is null then
    raise exception 'Profile revision not found';
  end if;

  update public.business_ai_profiles
  set approved_revision_id = approved_revision.id,
      current_revision_id = approved_revision.id,
      status = 'active'
  where id = approved_revision.business_ai_profile_id;

  return approved_revision;
end;
$$;

revoke all on function public.approve_business_ai_profile_revision(uuid) from public;
grant execute on function public.approve_business_ai_profile_revision(uuid) to authenticated;

alter table public.user_profiles enable row level security;
alter table public.user_platform_roles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.locations enable row level security;
alter table public.location_memberships enable row level security;
alter table public.business_ai_profiles enable row level security;
alter table public.business_ai_profile_revisions enable row level security;
alter table public.subscriptions enable row level security;
alter table public.managed_activations enable row level security;
alter table public.activated_services enable row level security;
alter table public.conversations enable row level security;
alter table public.leads enable row level security;
alter table public.tasks enable row level security;
alter table public.notifications enable row level security;
alter table public.reliability_reviews enable row level security;
alter table public.integration_connections enable row level security;
alter table public.audit_logs enable row level security;
alter table public.support_tickets enable row level security;
alter table public.reliability_events enable row level security;
alter table public.feature_flags enable row level security;
alter table public.api_keys enable row level security;
alter table public.webhooks enable row level security;

create policy user_profiles_self_read on public.user_profiles for select
using (id = auth.uid() or public.is_platform_staff());
create policy user_profiles_self_update on public.user_profiles for update
using (id = auth.uid()) with check (id = auth.uid());

create policy platform_roles_platform_read on public.user_platform_roles for select
using (public.is_platform_staff());
create policy platform_roles_admin_manage on public.user_platform_roles for all
using (public.is_platform_admin()) with check (public.is_platform_admin());

create policy organizations_member_read on public.organizations for select
using (public.is_org_member(id));
create policy organizations_admin_update on public.organizations for update
using (public.has_org_role(id, array['owner', 'admin']::public.organization_role[]))
with check (public.has_org_role(id, array['owner', 'admin']::public.organization_role[]));
create policy organizations_platform_manage on public.organizations for all
using (public.is_platform_operator()) with check (public.is_platform_operator());

create policy org_memberships_member_read on public.organization_memberships for select
using (public.is_org_member(organization_id));
create policy org_memberships_owner_manage on public.organization_memberships for all
using (public.has_org_role(organization_id, array['owner']::public.organization_role[]))
with check (public.has_org_role(organization_id, array['owner']::public.organization_role[]));
create policy org_memberships_admin_insert on public.organization_memberships for insert
with check (
  public.has_org_role(organization_id, array['admin']::public.organization_role[])
  and role in ('manager', 'staff')
);
create policy org_memberships_admin_update on public.organization_memberships for update
using (
  public.has_org_role(organization_id, array['admin']::public.organization_role[])
  and role in ('manager', 'staff')
) with check (role in ('manager', 'staff'));
create policy org_memberships_admin_delete on public.organization_memberships for delete
using (
  public.has_org_role(organization_id, array['admin']::public.organization_role[])
  and role in ('manager', 'staff')
);

create policy locations_member_read on public.locations for select
using (public.is_org_member(organization_id));
create policy locations_admin_manage on public.locations for all
using (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]))
with check (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]));
create policy locations_manager_update on public.locations for update
using (public.has_org_role(organization_id, array['manager']::public.organization_role[]))
with check (public.has_org_role(organization_id, array['manager']::public.organization_role[]));

create policy location_memberships_member_read on public.location_memberships for select
using (public.is_org_member(organization_id));
create policy location_memberships_owner_manage on public.location_memberships for all
using (public.has_org_role(organization_id, array['owner']::public.organization_role[]))
with check (public.has_org_role(organization_id, array['owner']::public.organization_role[]));
create policy location_memberships_admin_insert on public.location_memberships for insert
with check (
  public.has_org_role(organization_id, array['admin']::public.organization_role[])
  and role in ('manager', 'staff')
);
create policy location_memberships_admin_update on public.location_memberships for update
using (
  public.has_org_role(organization_id, array['admin']::public.organization_role[])
  and role in ('manager', 'staff')
) with check (role in ('manager', 'staff'));
create policy location_memberships_admin_delete on public.location_memberships for delete
using (
  public.has_org_role(organization_id, array['admin']::public.organization_role[])
  and role in ('manager', 'staff')
);

create policy profiles_location_read on public.business_ai_profiles for select
using (public.can_access_location(location_id));
create policy profiles_manager_update on public.business_ai_profiles for update
using (public.has_org_role(organization_id, array['owner', 'admin', 'manager']::public.organization_role[]))
with check (public.has_org_role(organization_id, array['owner', 'admin', 'manager']::public.organization_role[]));

create policy profile_revisions_location_read on public.business_ai_profile_revisions for select
using (public.can_access_location(location_id));
create policy profile_revisions_manager_insert on public.business_ai_profile_revisions for insert
with check (
  public.has_org_role(organization_id, array['owner', 'admin', 'manager']::public.organization_role[])
  and status in ('draft', 'in_review')
);
create policy profile_revisions_manager_update on public.business_ai_profile_revisions for update
using (
  public.has_org_role(organization_id, array['owner', 'admin', 'manager']::public.organization_role[])
  and status in ('draft', 'in_review')
) with check (status in ('draft', 'in_review'));
create policy profile_revisions_platform_manage on public.business_ai_profile_revisions for all
using (public.has_platform_role(array['platform_admin', 'operations']::public.platform_role[]))
with check (public.has_platform_role(array['platform_admin', 'operations']::public.platform_role[]));

create policy subscriptions_owner_read on public.subscriptions for select
using (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]));
create policy subscriptions_platform_manage on public.subscriptions for all
using (public.has_platform_role(array['platform_admin', 'billing_admin', 'operations']::public.platform_role[]))
with check (public.has_platform_role(array['platform_admin', 'billing_admin', 'operations']::public.platform_role[]));

create policy activations_location_read on public.managed_activations for select
using (public.can_access_location(location_id));
create policy activations_platform_manage on public.managed_activations for all
using (public.has_platform_role(array['platform_admin', 'operations', 'support']::public.platform_role[]))
with check (public.has_platform_role(array['platform_admin', 'operations', 'support']::public.platform_role[]));

create policy services_location_read on public.activated_services for select
using (public.can_access_location(location_id));
create policy services_platform_manage on public.activated_services for all
using (public.has_platform_role(array['platform_admin', 'operations']::public.platform_role[]))
with check (public.has_platform_role(array['platform_admin', 'operations']::public.platform_role[]));

create policy conversations_location_access on public.conversations for all
using (public.can_access_location(location_id)) with check (public.can_access_location(location_id));
create policy leads_location_access on public.leads for all
using (public.can_access_location(location_id)) with check (public.can_access_location(location_id));
create policy tasks_location_access on public.tasks for all
using (public.can_access_location(location_id)) with check (public.can_access_location(location_id));
create policy notifications_location_read on public.notifications for select
using (public.can_access_location(location_id) and (recipient_user_id is null or recipient_user_id = auth.uid() or public.is_platform_staff()));
create policy notifications_location_update on public.notifications for update
using (public.can_access_location(location_id) and (recipient_user_id is null or recipient_user_id = auth.uid() or public.is_platform_staff()));
create policy reliability_reviews_owner_read on public.reliability_reviews for select
using (public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]));
create policy reliability_reviews_platform_manage on public.reliability_reviews for all
using (public.has_platform_role(array['platform_admin', 'operations', 'support']::public.platform_role[]))
with check (public.has_platform_role(array['platform_admin', 'operations', 'support']::public.platform_role[]));

create policy integrations_platform_manage on public.integration_connections for all
using (public.has_platform_role(array['platform_admin', 'operations']::public.platform_role[]))
with check (public.has_platform_role(array['platform_admin', 'operations']::public.platform_role[]));
create policy integrations_org_read on public.integration_connections for select
using (organization_id is not null and public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]));

create policy audit_logs_platform_read on public.audit_logs for select
using (public.is_platform_staff());
create policy audit_logs_org_read on public.audit_logs for select
using (organization_id is not null and public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]));
create policy audit_logs_platform_insert on public.audit_logs for insert
with check (public.is_platform_staff());

create policy support_tickets_org_read on public.support_tickets for select
using (organization_id is not null and public.is_org_member(organization_id));
create policy support_tickets_org_insert on public.support_tickets for insert
with check (organization_id is not null and public.is_org_member(organization_id) and requester_user_id = auth.uid());
create policy support_tickets_platform_manage on public.support_tickets for all
using (public.has_platform_role(array['platform_admin', 'support', 'operations']::public.platform_role[]))
with check (public.has_platform_role(array['platform_admin', 'support', 'operations']::public.platform_role[]));

create policy reliability_events_platform_manage on public.reliability_events for all
using (public.has_platform_role(array['platform_admin', 'operations', 'support']::public.platform_role[]))
with check (public.has_platform_role(array['platform_admin', 'operations', 'support']::public.platform_role[]));
create policy reliability_events_org_read on public.reliability_events for select
using (organization_id is not null and public.has_org_role(organization_id, array['owner', 'admin']::public.organization_role[]));

create policy feature_flags_platform_manage on public.feature_flags for all
using (public.has_platform_role(array['platform_admin', 'operations']::public.platform_role[]))
with check (public.has_platform_role(array['platform_admin', 'operations']::public.platform_role[]));
create policy api_keys_platform_manage on public.api_keys for all
using (public.has_platform_role(array['platform_admin', 'operations']::public.platform_role[]))
with check (public.has_platform_role(array['platform_admin', 'operations']::public.platform_role[]));
create policy webhooks_platform_manage on public.webhooks for all
using (public.has_platform_role(array['platform_admin', 'operations']::public.platform_role[]))
with check (public.has_platform_role(array['platform_admin', 'operations']::public.platform_role[]));
