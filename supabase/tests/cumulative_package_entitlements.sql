begin;

create extension if not exists pgtap with schema extensions;
select plan(12);

select has_trigger(
  'public',
  'tasks',
  'enforce_pro_plus_task_mutation',
  'task mutations have a database-level Pro+ entitlement boundary'
);

select is(
  (select entitlements_template ->> 'communication_hub' from public.billing_plans where plan_code = 'communication_hub_monthly'),
  'true',
  'Standard grants the communication layer'
);
select is(
  (select entitlements_template ->> 'communication_hub' from public.billing_plans where plan_code = 'ai_front_desk_monthly'),
  'true',
  'Pro includes the Standard communication layer'
);
select is(
  (select entitlements_template ->> 'ai_front_desk' from public.billing_plans where plan_code = 'ai_front_desk_monthly'),
  'true',
  'Pro grants the receptionist layer'
);
select is(
  (select entitlements_template ->> 'communication_hub' from public.billing_plans where plan_code = 'ai_business_operations_monthly'),
  'true',
  'Pro+ includes the Standard communication layer'
);
select is(
  (select entitlements_template ->> 'ai_front_desk' from public.billing_plans where plan_code = 'ai_business_operations_monthly'),
  'true',
  'Pro+ includes the Pro receptionist layer'
);
select is(
  (select entitlements_template ->> 'ai_business_operations' from public.billing_plans where plan_code = 'ai_business_operations_monthly'),
  'true',
  'Pro+ grants the scoped operations layer'
);

-- Simulate the most permissive legacy state: an active organization-scoped
-- Pro+ subscription already carries cumulative entitlements and an historical
-- active operations service. It must still grant no location runtime until the
-- commercial scope is migrated explicitly.
insert into public.locations (id, organization_id, name)
values (
  '8a000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  'Legacy Pro+ scope fixture'
);

insert into public.business_ai_profiles (
  id, organization_id, location_id, business_name, status
)
values (
  '8a000000-0000-0000-0000-000000000002',
  '10000000-0000-0000-0000-000000000001',
  '8a000000-0000-0000-0000-000000000001',
  'Legacy Pro+ fixture',
  'active'
);

insert into public.business_ai_profile_revisions (
  id, business_ai_profile_id, organization_id, location_id, version_number,
  status, business_information, approved_by, approved_at
)
values (
  '8a000000-0000-0000-0000-000000000003',
  '8a000000-0000-0000-0000-000000000002',
  '10000000-0000-0000-0000-000000000001',
  '8a000000-0000-0000-0000-000000000001',
  1,
  'approved',
  '{"business_name":"Legacy Pro+ fixture"}'::jsonb,
  '00000000-0000-0000-0000-000000000101',
  now()
);

update public.business_ai_profiles
set current_revision_id = '8a000000-0000-0000-0000-000000000003',
    approved_revision_id = '8a000000-0000-0000-0000-000000000003'
where id = '8a000000-0000-0000-0000-000000000002';

insert into public.subscriptions (
  id, organization_id, location_id, scope, plan_code, billing_plan_id,
  status, entitlements
)
select
  '8a000000-0000-0000-0000-000000000004',
  '10000000-0000-0000-0000-000000000001',
  null,
  'organization',
  plan.plan_code,
  plan.id,
  'active',
  '{"communication_hub":true,"ai_front_desk":true,"ai_business_operations":true}'::jsonb
from public.billing_plans plan
where plan.plan_code = 'ai_business_operations_monthly';

insert into public.activated_services (
  id, organization_id, location_id, business_ai_profile_id,
  profile_revision_id, subscription_id, service_type, status, activated_at
)
values (
  '8a000000-0000-0000-0000-000000000005',
  '10000000-0000-0000-0000-000000000001',
  '8a000000-0000-0000-0000-000000000001',
  '8a000000-0000-0000-0000-000000000002',
  '8a000000-0000-0000-0000-000000000003',
  '8a000000-0000-0000-0000-000000000004',
  'ai_business_operations',
  'active',
  now()
);

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

select is(
  (select count(*)::integer from public.resolve_location_subscription(
    '10000000-0000-0000-0000-000000000001',
    '8a000000-0000-0000-0000-000000000001',
    'ai_business_operations'
  )),
  0,
  'legacy organization-scoped Pro+ cannot resolve as location runtime'
);
select is(
  (select count(*)::integer from public.resolve_location_package_identity(
    '10000000-0000-0000-0000-000000000001',
    '8a000000-0000-0000-0000-000000000001'
  )),
  0,
  'legacy organization-scoped Pro+ cannot become every location package identity'
);
select isnt(
  public.check_entitlement(
    '10000000-0000-0000-0000-000000000001',
    'ai_business_operations',
    '8a000000-0000-0000-0000-000000000001'
  ),
  true,
  'an historical active service cannot bypass the unresolved Pro+ scope boundary'
);
select throws_ok(
  $$ insert into public.tasks (
       organization_id, location_id, business_ai_profile_id, title
     ) values (
       '10000000-0000-0000-0000-000000000001',
       '8a000000-0000-0000-0000-000000000001',
       '8a000000-0000-0000-0000-000000000002',
       'Must remain blocked'
     ) $$,
  'Pro+ task management entitlement required',
  'legacy organization-scoped Pro+ cannot authorize task mutations'
);
select is(
  (select count(*)::integer from public.tasks
   where location_id = '8a000000-0000-0000-0000-000000000001'),
  0,
  'the blocked legacy-scope task does not persist'
);

reset role;

select * from finish();
rollback;
