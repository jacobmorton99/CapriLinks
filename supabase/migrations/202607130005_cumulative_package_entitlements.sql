-- Public packages are cumulative even though the internal service keys remain
-- separate. A single Pro subscription must therefore authorize both the
-- Standard communication layer and the Pro receptionist layer; Pro+ includes
-- all three internal layers. Preserve unrelated entitlement metadata while
-- repairing both the catalog template and existing subscriptions.
with package_entitlements(plan_code, required_entitlements) as (
  values
    ('communication_hub_monthly', '{"communication_hub":true}'::jsonb),
    ('communication_hub_annual', '{"communication_hub":true}'::jsonb),
    ('ai_front_desk_monthly', '{"communication_hub":true,"ai_front_desk":true}'::jsonb),
    ('ai_front_desk_annual', '{"communication_hub":true,"ai_front_desk":true}'::jsonb),
    ('ai_business_operations_monthly', '{"communication_hub":true,"ai_front_desk":true,"ai_business_operations":true}'::jsonb),
    ('ai_business_operations_annual', '{"communication_hub":true,"ai_front_desk":true,"ai_business_operations":true}'::jsonb)
)
update public.billing_plans plan
set entitlements_template = coalesce(plan.entitlements_template, '{}'::jsonb) || package.required_entitlements,
    updated_at = now()
from package_entitlements package
where plan.plan_code = package.plan_code;

with package_entitlements(plan_code, required_entitlements) as (
  values
    ('communication_hub_monthly', '{"communication_hub":true}'::jsonb),
    ('communication_hub_annual', '{"communication_hub":true}'::jsonb),
    ('ai_front_desk_monthly', '{"communication_hub":true,"ai_front_desk":true}'::jsonb),
    ('ai_front_desk_annual', '{"communication_hub":true,"ai_front_desk":true}'::jsonb),
    ('ai_business_operations_monthly', '{"communication_hub":true,"ai_front_desk":true,"ai_business_operations":true}'::jsonb),
    ('ai_business_operations_annual', '{"communication_hub":true,"ai_front_desk":true,"ai_business_operations":true}'::jsonb)
)
update public.subscriptions subscription
set entitlements = coalesce(subscription.entitlements, '{}'::jsonb) || package.required_entitlements,
    updated_at = now()
from public.billing_plans plan
join package_entitlements package on package.plan_code = plan.plan_code
where subscription.billing_plan_id = plan.id
  and subscription.plan_code = plan.plan_code
  -- Keep the inactive catalog template cumulative, but do not mutate legacy
  -- organization-scoped Pro+ commitments into production runtime authority.
  and not (
    subscription.scope = 'organization'
    and plan.package = 'ai_business_operations'
  );

-- Reconcile missing cumulative service rows for already-live activations. The
-- candidate selection mirrors the location resolver and fails closed on a tie.
-- Existing paused/cancelled rows are never reactivated; active rows may have a
-- stale subscription/revision binding repaired.
with candidates as (
  select
    activation.organization_id,
    activation.location_id,
    activation.business_ai_profile_id,
    activation.active_profile_revision_id as profile_revision_id,
    subscription.id as subscription_id,
    entitlement.service_type,
    case
      when subscription.scope = 'location' and plan.package = entitlement.service_type then 0
      when subscription.scope = 'location' then 1
      when plan.package = entitlement.service_type then 2
      else 3
    end as priority
  from public.managed_activations activation
  cross join lateral unnest(enum_range(null::public.activated_service_type)) entitlement(service_type)
  join public.subscriptions subscription
    on subscription.organization_id = activation.organization_id
   and subscription.status in ('trialing', 'active', 'past_due')
   and (
     subscription.status <> 'past_due'
     or subscription.grace_period_ends_at > now()
   )
   and (
     (subscription.scope = 'location' and subscription.location_id = activation.location_id)
     or
     (subscription.scope = 'organization' and subscription.location_id is null)
   )
  join public.billing_plans plan
    on plan.id = subscription.billing_plan_id
   and plan.plan_code = subscription.plan_code
   and plan.scope = subscription.scope
  where activation.status = 'live'
    and activation.active_profile_revision_id is not null
    -- One location is the commercial activation unit. The legacy
    -- organization-scoped Pro+ plan remains fail-closed until a reviewed
    -- scope migration creates explicit location commitments.
    and not (
      subscription.scope = 'organization'
      and plan.package = 'ai_business_operations'
    )
    and coalesce(subscription.entitlements -> entitlement.service_type::text, 'false'::jsonb) = 'true'::jsonb
),
best_priority as (
  select location_id, service_type, min(priority) as priority
  from candidates
  group by location_id, service_type
),
best_candidates as (
  select candidate.*
  from candidates candidate
  join best_priority best
    on best.location_id = candidate.location_id
   and best.service_type = candidate.service_type
   and best.priority = candidate.priority
),
unambiguous as (
  select candidate.*
  from best_candidates candidate
  where (
    select count(*)
    from best_candidates peer
    where peer.location_id = candidate.location_id
      and peer.service_type = candidate.service_type
  ) = 1
)
insert into public.activated_services (
  organization_id,
  location_id,
  business_ai_profile_id,
  profile_revision_id,
  subscription_id,
  service_type,
  status,
  activated_at,
  settings
)
select
  organization_id,
  location_id,
  business_ai_profile_id,
  profile_revision_id,
  subscription_id,
  service_type,
  'active',
  now(),
  '{}'::jsonb
from unambiguous
on conflict (location_id, service_type) do update
set profile_revision_id = excluded.profile_revision_id,
    subscription_id = excluded.subscription_id,
    updated_at = now()
where public.activated_services.status = 'active';

-- Manual task writes are a Pro+ operations capability. UI navigation is not a
-- security boundary, so enforce the exact location entitlement for RPC and
-- direct table writes as well.
create or replace function public.enforce_pro_plus_task_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_organization_id uuid;
  target_location_id uuid;
begin
  if tg_op = 'DELETE' then
    target_organization_id := old.organization_id;
    target_location_id := old.location_id;
  else
    target_organization_id := new.organization_id;
    target_location_id := new.location_id;
  end if;

  if not public.check_entitlement(
    target_organization_id,
    'ai_business_operations',
    target_location_id
  ) then
    raise exception 'Pro+ task management entitlement required';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists enforce_pro_plus_task_mutation on public.tasks;
create trigger enforce_pro_plus_task_mutation
before insert or update or delete on public.tasks
for each row execute function public.enforce_pro_plus_task_mutation();

revoke all on function public.enforce_pro_plus_task_mutation() from public, anon, authenticated;
