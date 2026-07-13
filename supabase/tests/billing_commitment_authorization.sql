begin;

create extension if not exists pgtap with schema extensions;
select plan(2);

set local role authenticated;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000103', true);
select throws_ok(
  $$
    select public.create_pending_subscription(
      (select id from public.billing_plans where plan_code = 'communication_hub_monthly'),
      '20000000-0000-0000-0000-000000000001'
    )
  $$,
  'Organization owner or admin access is required for this location',
  'manager cannot create a paid subscription commitment'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000104', true);
select throws_ok(
  $$
    select public.create_pending_subscription(
      (select id from public.billing_plans where plan_code = 'communication_hub_monthly'),
      '20000000-0000-0000-0000-000000000001'
    )
  $$,
  'Organization owner or admin access is required for this location',
  'staff cannot create a paid subscription commitment'
);

select * from finish();
rollback;
