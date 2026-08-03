\set ON_ERROR_STOP on

begin;

select set_config('request.jwt.claim.role', 'service_role', true);

do $$
declare
  standard_org_id uuid;
  standard_location_one uuid;
  standard_location_two uuid;
  pro_org_id uuid;
  pro_location_one uuid;
  pro_location_two uuid;
  standard_plan public.billing_plans;
  pro_plan public.billing_plans;
  standard_subscription_one uuid;
  standard_subscription_two uuid;
  pro_subscription_one uuid;
  pro_subscription_two uuid;
  resolved_subscription uuid;
begin
  select * into standard_plan
  from public.billing_plans
  where plan_code = 'ai_front_desk_monthly';

  if standard_plan.id is null
     or standard_plan.scope <> 'location'
     or standard_plan.is_active is not true
     or standard_plan.entitlements_template
        <> '{"communication_hub":true,"ai_front_desk":true}'::jsonb
  then
    raise exception 'Standard catalog assertion failed';
  end if;

  select * into pro_plan
  from public.billing_plans
  where plan_code = 'ai_business_operations_location_monthly';

  if pro_plan.id is null
     or pro_plan.scope <> 'location'
     or pro_plan.is_active is not false
     or pro_plan.location_limit <> 1
     or pro_plan.entitlements_template
        <> '{"communication_hub":true,"ai_front_desk":true,"ai_business_operations":true}'::jsonb
  then
    raise exception 'Pro catalog assertion failed';
  end if;

  -- Standard: one organization may buy the same package independently for two
  -- locations, while each location remains bound to exactly one open record.
  insert into public.organizations(name)
  values ('Migration Test - Standard')
  returning id into standard_org_id;

  insert into public.locations(organization_id, name)
  values (standard_org_id, 'Standard Location One')
  returning id into standard_location_one;

  insert into public.locations(organization_id, name)
  values (standard_org_id, 'Standard Location Two')
  returning id into standard_location_two;

  insert into public.subscriptions(
    organization_id, location_id, scope, plan_code, billing_plan_id,
    status, entitlements
  )
  values (
    standard_org_id, standard_location_one, 'location',
    standard_plan.plan_code, standard_plan.id, 'active',
    standard_plan.entitlements_template
  )
  returning id into standard_subscription_one;

  insert into public.subscriptions(
    organization_id, location_id, scope, plan_code, billing_plan_id,
    status, entitlements
  )
  values (
    standard_org_id, standard_location_two, 'location',
    standard_plan.plan_code, standard_plan.id, 'active',
    standard_plan.entitlements_template
  )
  returning id into standard_subscription_two;

  select subscription_id into resolved_subscription
  from public.resolve_location_subscription(
    standard_org_id, standard_location_one, 'ai_front_desk'
  );
  if resolved_subscription is distinct from standard_subscription_one then
    raise exception 'Standard location one did not resolve independently';
  end if;

  select subscription_id into resolved_subscription
  from public.resolve_location_subscription(
    standard_org_id, standard_location_two, 'communication_hub'
  );
  if resolved_subscription is distinct from standard_subscription_two then
    raise exception 'Standard location two did not resolve independently';
  end if;

  if exists (
    select 1
    from public.resolve_location_subscription(
      standard_org_id, standard_location_one, 'ai_business_operations'
    )
  ) then
    raise exception 'Standard incorrectly granted Pro entitlement';
  end if;

  begin
    insert into public.subscriptions(
      organization_id, location_id, scope, plan_code, billing_plan_id,
      status, entitlements
    )
    values (
      standard_org_id, standard_location_one, 'location',
      pro_plan.plan_code, pro_plan.id, 'pending_payment',
      pro_plan.entitlements_template
    );
    raise exception 'Expected one-open-subscription location guard to reject Standard plus Pro';
  exception
    when unique_violation then
      if position(
        'subscriptions_one_open_location_idx'
        in coalesce(sqlerrm, '')
      ) = 0 then
        raise;
      end if;
  end;

  -- Pro: one organization may buy Pro independently for two locations, and
  -- every cumulative entitlement resolves to the exact location record.
  insert into public.organizations(name)
  values ('Migration Test - Pro')
  returning id into pro_org_id;

  insert into public.locations(organization_id, name)
  values (pro_org_id, 'Pro Location One')
  returning id into pro_location_one;

  insert into public.locations(organization_id, name)
  values (pro_org_id, 'Pro Location Two')
  returning id into pro_location_two;

  insert into public.subscriptions(
    organization_id, location_id, scope, plan_code, billing_plan_id,
    status, entitlements
  )
  values (
    pro_org_id, pro_location_one, 'location',
    pro_plan.plan_code, pro_plan.id, 'active',
    pro_plan.entitlements_template
  )
  returning id into pro_subscription_one;

  insert into public.subscriptions(
    organization_id, location_id, scope, plan_code, billing_plan_id,
    status, entitlements
  )
  values (
    pro_org_id, pro_location_two, 'location',
    pro_plan.plan_code, pro_plan.id, 'active',
    pro_plan.entitlements_template
  )
  returning id into pro_subscription_two;

  select subscription_id into resolved_subscription
  from public.resolve_location_subscription(
    pro_org_id, pro_location_one, 'ai_business_operations'
  );
  if resolved_subscription is distinct from pro_subscription_one then
    raise exception 'Pro location one did not resolve independently';
  end if;

  select subscription_id into resolved_subscription
  from public.resolve_location_subscription(
    pro_org_id, pro_location_two, 'ai_front_desk'
  );
  if resolved_subscription is distinct from pro_subscription_two then
    raise exception 'Pro location two did not resolve independently';
  end if;

  select subscription_id into resolved_subscription
  from public.resolve_location_subscription(
    pro_org_id, pro_location_two, 'communication_hub'
  );
  if resolved_subscription is distinct from pro_subscription_two then
    raise exception 'Pro cumulative Standard entitlement did not resolve';
  end if;

  if exists (
    select 1
    from public.subscriptions subscription
    join public.billing_plans plan on plan.id = subscription.billing_plan_id
    where subscription.scope = 'organization'
      and plan.package = 'ai_business_operations'
  ) then
    raise exception 'Test created an unnecessary organization compatibility assignment';
  end if;
end;
$$;

rollback;

select 'STANDARD_PRO_TWO_LOCATION_TESTS_OK' as result;
