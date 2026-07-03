-- Auth hardening: email confirmation enforcement in create_customer_foundation.
-- Prevents unconfirmed users from creating organizations and accessing the platform.
-- Additive: replaces the existing function body with a confirmation guard.
-- The hosting-level setting (Supabase dashboard > Authentication > Email Confirmations)
-- must also be enabled; this RPC guard is the server-enforced database layer.

create or replace function public.create_customer_foundation(
  org_name       text,
  location_name  text,
  business_name  text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  new_organization   public.organizations;
  new_location       public.locations;
  new_profile        public.business_ai_profiles;
  new_revision       public.business_ai_profile_revisions;
  new_subscription   public.subscriptions;
  v_confirmed_at     timestamptz;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  -- Confirm the user's email address before allowing organization setup.
  -- Prevents spam registrations, bot-created orgs, and typo email addresses
  -- from polluting the platform's tenant directory.
  select confirmed_at into v_confirmed_at from auth.users where id = auth.uid();
  if v_confirmed_at is null then
    raise exception 'Email confirmation required. Please check your inbox and confirm your email address before setting up your organization.';
  end if;

  if nullif(trim(org_name), '') is null
     or nullif(trim(location_name), '') is null
     or nullif(trim(business_name), '') is null
  then
    raise exception 'Organization, location, and business names are required';
  end if;

  if exists (
    select 1 from public.organization_memberships
    where user_id = auth.uid() and status = 'active'
  ) then
    raise exception 'Account already belongs to an organization';
  end if;

  insert into public.organizations (name, created_by)
  values (trim(org_name), auth.uid())
  returning * into new_organization;

  insert into public.organization_memberships (organization_id, user_id, role, status)
  values (new_organization.id, auth.uid(), 'owner', 'active');

  insert into public.locations (organization_id, name)
  values (new_organization.id, trim(location_name))
  returning * into new_location;

  insert into public.location_memberships (organization_id, location_id, user_id, role)
  values (new_organization.id, new_location.id, auth.uid(), 'owner');

  insert into public.business_ai_profiles (organization_id, location_id, business_name)
  values (new_organization.id, new_location.id, trim(business_name))
  returning * into new_profile;

  insert into public.business_ai_profile_revisions (
    business_ai_profile_id, organization_id, location_id, version_number, status,
    business_information, created_by
  ) values (
    new_profile.id, new_organization.id, new_location.id, 1, 'draft',
    jsonb_build_object('business_name', trim(business_name)), auth.uid()
  ) returning * into new_revision;

  update public.business_ai_profiles
  set working_revision_id = new_revision.id
  where id = new_profile.id
  returning * into new_profile;

  insert into public.subscriptions (
    organization_id, scope, plan_code, status,
    current_period_start, current_period_end, entitlements
  ) values (
    new_organization.id, 'organization', 'communication_hub', 'trialing',
    now(), now() + interval '14 days',
    '{"communication_hub":true,"ai_front_desk":false,"ai_business_operations":false,"location_limit":1}'::jsonb
  ) returning * into new_subscription;

  insert into public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (new_organization.id, auth.uid(), 'organization.created', 'organization', new_organization.id,
    jsonb_build_object('location_id', new_location.id, 'business_ai_profile_id', new_profile.id));

  return jsonb_build_object(
    'organization_id',       new_organization.id,
    'location_id',           new_location.id,
    'business_ai_profile_id', new_profile.id,
    'subscription_id',       new_subscription.id
  );
end;
$$;

-- Preserve the existing grant (already set in 202606120010, idempotent here)
grant execute on function public.create_customer_foundation(text, text, text) to authenticated;
