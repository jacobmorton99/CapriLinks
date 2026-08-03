\set ON_ERROR_STOP on

do $$
declare
  expected_versions text[] := array[
    '202606120001',
    '202606120002',
    '202606120003',
    '202606120004',
    '202606120005',
    '202606120006',
    '202606120007',
    '202606120008',
    '202606120009',
    '202606120010',
    '202606120011',
    '202606130001',
    '202606130002',
    '202606130003',
    '202606130004',
    '202606130005',
    '202606130006',
    '202606140001',
    '202606140002'
  ];
  actual_versions text[];
  expected_history text[] := array[
    '202606120001:extensions_and_enums',
    '202606120002:identity_and_tenancy',
    '202606120003:profiles_subscriptions_and_activation',
    '202606120004:customer_operations',
    '202606120005:platform_operations',
    '202606120006:functions_and_rls',
    '202606120007:api_privileges',
    '202606120008:profile_status_enums',
    '202606120009:profile_vertical_slice',
    '202606120010:profile_runtime_separation',
    '202606120011:restore_api_access',
    '202606130001:harden_anonymous_api_access',
    '202606130002:communications_runtime_phase1',
    '202606130003:communications_runtime_phase2',
    '202606130004:communications_runtime_phase3',
    '202606130005:communications_runtime_hardening',
    '202606130006:sms_outbound_safety_gate',
    '202606140001:portal_data_authorization_hardening',
    '202606140002:communication_hub_operations'
  ];
  actual_history text[];
  subscription_labels text[];
begin
  if current_setting('server_version_num')::integer < 170000
     or current_setting('server_version_num')::integer >= 180000
  then
    raise exception 'PostgreSQL 17 is required; found %', version();
  end if;

  if to_regclass('supabase_migrations.schema_migrations') is null then
    raise exception 'Supabase migration history table is missing';
  end if;

  select coalesce(array_agg(version order by version), array[]::text[])
  into actual_versions
  from supabase_migrations.schema_migrations;

  if actual_versions is distinct from expected_versions then
    raise exception
      'Migration baseline mismatch. Expected %, found %',
      expected_versions,
      actual_versions;
  end if;

  select coalesce(
    array_agg(version || ':' || coalesce(name, '') order by version),
    array[]::text[]
  )
  into actual_history
  from supabase_migrations.schema_migrations;

  if actual_history is distinct from expected_history then
    raise exception
      'Migration baseline version/name mismatch. Expected %, found %',
      expected_history,
      actual_history;
  end if;

  select array_agg(enumlabel order by enumsortorder)
  into subscription_labels
  from pg_enum
  where enumtypid = 'public.subscription_status'::regtype;

  if subscription_labels is distinct from array[
    'trialing', 'active', 'past_due', 'paused', 'cancelled', 'expired'
  ]::text[] then
    raise exception
      'subscription_status baseline mismatch: %',
      subscription_labels;
  end if;

  if to_regclass('public.billing_plans') is not null
     or to_regclass('public.billing_events') is not null
  then
    raise exception 'Billing foundation objects already exist outside migration history';
  end if;

  if exists (
    select 1
    from public.subscriptions
    where plan_code in (
      'ai_business_operations',
      'ai_business_operations_monthly',
      'ai_business_operations_annual',
      'ai_business_operations_location_monthly'
    )
  ) then
    raise exception
      'Organization-scoped or unexpected Pro subscriptions require reviewed reconciliation';
  end if;

  if exists (
    select 1
    from public.subscriptions
    where scope = 'location'
      and status in ('trialing', 'active', 'past_due', 'paused')
    group by location_id
    having count(*) > 1
  ) then
    raise exception 'Multiple open location subscriptions exist at baseline';
  end if;

  if exists (
    select 1
    from public.communication_endpoints
    where channel = 'phone'
      and status = 'active'
      and nullif(trim(provider_account_reference), '') is null
  ) then
    raise exception
      'Active phone endpoints without provider_account_reference violate the pending constraint';
  end if;

  if exists (
    select 1
    from public.communication_endpoints
    where channel = 'phone'
      and status = 'active'
    group by provider_key, provider_account_reference, normalized_address
    having count(*) > 1
  ) then
    raise exception 'Duplicate active phone routes violate the pending unique index';
  end if;

  if exists (
    select 1
    from public.conversations
    where channel = 'phone'
      and closed_at is null
      and communication_endpoint_id is not null
    group by contact_id, communication_endpoint_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate open phone threads violate the pending unique index';
  end if;
end;
$$;

select
  current_setting('server_version') as postgres_version,
  (select count(*) from supabase_migrations.schema_migrations) as applied_migrations,
  (select count(*) from public.subscriptions) as subscriptions,
  (
    select count(*)
    from public.subscriptions
    where scope = 'location'
      and status in ('trialing', 'active', 'past_due', 'paused')
  ) as open_location_subscriptions,
  (
    select count(*)
    from public.communication_endpoints
    where channel = 'phone' and status = 'active'
  ) as active_phone_endpoints,
  (
    select count(*)
    from public.conversations
    where channel = 'phone' and closed_at is null
  ) as open_phone_threads;

select 'PREDEPLOY_CHECKS_OK' as result;
