\set ON_ERROR_STOP on

create temporary table expected_caprilinks_migration_history (
  version text primary key,
  name text not null
);

insert into expected_caprilinks_migration_history(version, name)
values
  ('202606120001', 'extensions_and_enums'),
  ('202606120002', 'identity_and_tenancy'),
  ('202606120003', 'profiles_subscriptions_and_activation'),
  ('202606120004', 'customer_operations'),
  ('202606120005', 'platform_operations'),
  ('202606120006', 'functions_and_rls'),
  ('202606120007', 'api_privileges'),
  ('202606120008', 'profile_status_enums'),
  ('202606120009', 'profile_vertical_slice'),
  ('202606120010', 'profile_runtime_separation'),
  ('202606120011', 'restore_api_access'),
  ('202606130001', 'harden_anonymous_api_access'),
  ('202606130002', 'communications_runtime_phase1'),
  ('202606130003', 'communications_runtime_phase2'),
  ('202606130004', 'communications_runtime_phase3'),
  ('202606130005', 'communications_runtime_hardening'),
  ('202606130006', 'sms_outbound_safety_gate'),
  ('202606140001', 'portal_data_authorization_hardening'),
  ('202606140002', 'communication_hub_operations'),
  ('202606150001', 'customer_operational_workflows'),
  ('202606150002', 'subscription_status_preflight_values'),
  ('202606160001', 'settings_operations'),
  ('202606160002', 'admin_operations'),
  ('202606160003', 'email_foundation'),
  ('2026061600040', 'email_billing_lifecycle_preflight_values'),
  ('202606160004', 'observability_foundation'),
  ('202606160005', 'auth_hardening'),
  ('202606160006', 'billing_foundation'),
  ('202606160007', 'billing_payment_method_optional'),
  ('202606160008', 'billing_notifications'),
  ('202606160009', 'email_billing_lifecycle'),
  ('202606160010', 'organization_invitation_management'),
  ('202606160011', 'communication_endpoint_provisioning'),
  ('202606160012', 'admin_capability_communication_manage'),
  ('202606160013', 'has_admin_capability_communication_manage'),
  ('202606160014', 'create_organization_location'),
  ('202606160015', 'admin_capability_ai_front_desk_manage'),
  ('202606160016', 'has_admin_capability_ai_front_desk_manage'),
  ('202606160017', 'ai_knowledge_sources'),
  ('202606160018', 'sync_knowledge_on_profile_approval'),
  ('202606260001', 'website_crawl_enums'),
  ('202606260002', 'website_crawl_jobs'),
  ('202606260003', 'website_crawl_pages'),
  ('202606290001', 'fix_activate_upserts_activated_services'),
  ('202606300001', 'missed_call_follow_up'),
  ('202607090001', 'inbound_sms_lead_notification'),
  ('202607090002', 'update_standard_pro_pricing'),
  ('202607090003', 'ai_front_desk_entitlement_foundation'),
  ('202607090004', 'ai_front_desk_inbound_wiring'),
  ('202607100001', 'ai_profile_prescreen'),
  ('202607100002', 'ai_voice_pilot_foundation'),
  ('202607100003', 'profile_fact_provenance'),
  ('202607130001', 'location_scoped_subscription_resolution'),
  ('202607130002', 'phone_routing_setup_foundation'),
  ('202607130003', 'activation_phone_evidence_guard'),
  ('202607130004', 'billing_commitment_authorization'),
  ('202607130005', 'cumulative_package_entitlements'),
  ('202607130006', 'activation_setup_subscription_binding'),
  ('202607130007', 'atomic_customer_onboarding'),
  ('202607130008', 'active_ai_message_revision_guard'),
  ('202607130009', 'admin_capability_role_lab_manage'),
  ('202607130010', 'worker_operating_foundation'),
  ('202607210001', 'website_funnel_events'),
  ('202607230001', 'customer_activation_approval_gate'),
  ('202607230002', 'admin_customer_approval_statuses'),
  ('202607270001', 'retire_legacy_standard'),
  ('202607280001', 'location_scoped_pro_catalog_and_cardinality'),
  ('202607280002', 'disable_subscription_and_billing_writes');

do $$
declare
  expected_package_versions text[] := array[
    '202606150001',
    '202606150002',
    '202606160001',
    '202606160002',
    '202606160003',
    '2026061600040',
    '202606160004',
    '202606160005',
    '202606160006',
    '202606160007',
    '202606160008',
    '202606160009',
    '202606160010',
    '202606160011',
    '202606160012',
    '202606160013',
    '202606160014',
    '202606160015',
    '202606160016',
    '202606160017',
    '202606160018',
    '202606260001',
    '202606260002',
    '202606260003',
    '202606290001',
    '202606300001',
    '202607090001',
    '202607090002',
    '202607090003',
    '202607090004',
    '202607100001',
    '202607100002',
    '202607100003',
    '202607130001',
    '202607130002',
    '202607130003',
    '202607130004',
    '202607130005',
    '202607130006',
    '202607130007',
    '202607130008',
    '202607130009',
    '202607130010',
    '202607210001',
    '202607230001',
    '202607230002',
    '202607270001',
    '202607280001',
    '202607280002'
  ];
  actual_versions text[];
  subscription_labels text[];
  index_definition text;
  role_name text;
  function_signature text;
  table_name text;
begin
  if current_setting('server_version_num')::integer < 170000
     or current_setting('server_version_num')::integer >= 180000
  then
    raise exception 'PostgreSQL 17 is required; found %', version();
  end if;

  if (
    select count(*) from expected_caprilinks_migration_history
  ) <> 68
     or exists (
       select version, name
       from expected_caprilinks_migration_history
       except
       select version, name
       from supabase_migrations.schema_migrations
     )
     or exists (
       select version, name
       from supabase_migrations.schema_migrations
       except
       select version, name
       from expected_caprilinks_migration_history
     )
  then
    raise exception
      'Exact 68-row migration version/name inventory does not match';
  end if;

  select array_agg(version order by version)
  into actual_versions
  from supabase_migrations.schema_migrations;

  if cardinality(actual_versions) <> 68
     or not expected_package_versions <@ actual_versions
  then
    raise exception
      'Migration history mismatch after deployment. Expected 68 total and package %, found %',
      expected_package_versions,
      actual_versions;
  end if;

  select array_agg(enumlabel order by enumsortorder)
  into subscription_labels
  from pg_enum
  where enumtypid = 'public.subscription_status'::regtype;

  if subscription_labels is distinct from array[
    'pending_payment', 'pending_activation', 'trialing', 'active',
    'past_due', 'suspended', 'paused', 'cancelled', 'expired'
  ]::text[] then
    raise exception 'subscription_status labels/order mismatch: %', subscription_labels;
  end if;

  if not exists (
    select 1
    from pg_enum
    where enumtypid = 'public.email_type'::regtype
      and enumlabel in ('payment_confirmed', 'past_due', 'suspended', 'reactivated')
    group by enumtypid
    having count(*) = 4
  ) then
    raise exception 'Billing lifecycle email labels are incomplete';
  end if;

  if (
    select count(*)
    from public.billing_plans
    where plan_code = 'ai_business_operations_monthly'
      and package = 'ai_business_operations'
      and scope = 'organization'
      and is_active = false
  ) <> 1 then
    raise exception 'Original organization-scoped Pro compatibility row changed';
  end if;

  if (
    select count(*)
    from public.billing_plans
    where plan_code = 'ai_business_operations_location_monthly'
      and package = 'ai_business_operations'
      and scope = 'location'
      and billing_interval = 'monthly'
      and recurring_price_cents = 149900
      and activation_fee_cents = 79900
      and location_limit = 1
      and is_active = false
      and entitlements_template
        = '{"communication_hub":true,"ai_front_desk":true,"ai_business_operations":true}'::jsonb
  ) <> 1 then
    raise exception 'Inactive location-scoped Pro catalog row is incorrect';
  end if;

  if exists (
    select 1
    from public.billing_plans
    where package = 'ai_business_operations' and is_active
  ) then
    raise exception 'Pro catalog must remain inactive';
  end if;

  if (
    select count(*)
    from public.billing_plans
    where plan_code = 'ai_front_desk_monthly'
      and scope = 'location'
      and entitlements_template
        = '{"communication_hub":true,"ai_front_desk":true}'::jsonb
  ) <> 1 then
    raise exception 'Standard catalog row is incorrect';
  end if;

  select indexdef into index_definition
  from pg_indexes
  where schemaname = 'public'
    and tablename = 'subscriptions'
    and indexname = 'subscriptions_one_open_location_idx';

  if index_definition is null
     or position('(location_id)' in index_definition) = 0
     or position('pending_payment' in index_definition) = 0
     or position('pending_activation' in index_definition) = 0
     or position('trialing' in index_definition) = 0
     or position('active' in index_definition) = 0
     or position('past_due' in index_definition) = 0
     or position('paused' in index_definition) = 0
     or position('suspended' in index_definition) = 0
  then
    raise exception 'Final location subscription index is missing or incomplete: %', index_definition;
  end if;

  if exists (
    select 1
    from public.subscriptions
    where scope = 'location'
      and status in (
        'pending_payment', 'pending_activation', 'trialing', 'active',
        'past_due', 'paused', 'suspended'
      )
    group by location_id
    having count(*) > 1
  ) then
    raise exception 'Multiple open subscriptions remain at one location';
  end if;

  if exists (
    select 1
    from public.subscriptions subscription
    join public.billing_plans plan on plan.id = subscription.billing_plan_id
    where subscription.scope = 'organization'
      and plan.package = 'ai_business_operations'
  ) then
    raise exception 'Unexpected organization-scoped Pro compatibility assignment exists';
  end if;

  foreach function_signature in array array[
    'public.create_pending_subscription(uuid,uuid)',
    'public.confirm_subscription_payment(uuid,uuid)',
    'public.approve_subscription_activation(uuid)',
    'public.fail_subscription_payment(uuid)',
    'public.suspend_subscription(uuid)',
    'public.reactivate_subscription(uuid,uuid)',
    'public.cancel_subscription(uuid,text,boolean)',
    'public.create_customer_foundation(text,text,text)'
  ]
  loop
    if to_regprocedure(function_signature) is null then
      raise exception 'Required fenced function is missing: %', function_signature;
    end if;

    foreach role_name in array array['anon', 'authenticated', 'service_role']
    loop
      if has_function_privilege(role_name, function_signature, 'EXECUTE') then
        raise exception
          'Billing write function % is executable by %',
          function_signature,
          role_name;
      end if;
    end loop;
  end loop;

  foreach table_name in array array[
    'subscriptions',
    'billing_plans',
    'billing_events',
    'payment_methods',
    'invoices',
    'invoice_line_items',
    'plan_changes'
  ]
  loop
    foreach role_name in array array['anon', 'authenticated', 'service_role']
    loop
      if has_table_privilege(
        role_name,
        format('public.%I', table_name),
        'INSERT,UPDATE,DELETE'
      ) then
        raise exception
          'Billing table public.% is writable by %',
          table_name,
          role_name;
      end if;
    end loop;
  end loop;
end;
$$;

select
  current_setting('server_version') as postgres_version,
  (select count(*) from supabase_migrations.schema_migrations) as applied_migrations,
  (
    select string_agg(enumlabel, ',' order by enumsortorder)
    from pg_enum
    where enumtypid = 'public.subscription_status'::regtype
  ) as subscription_status_labels,
  (
    select count(*)
    from public.billing_plans
    where package = 'ai_business_operations' and is_active
  ) as active_pro_catalog_rows,
  (
    select count(*)
    from public.subscriptions subscription
    join public.billing_plans plan on plan.id = subscription.billing_plan_id
    where subscription.scope = 'organization'
      and plan.package = 'ai_business_operations'
  ) as legacy_pro_assignments;

select 'POSTDEPLOY_ASSERTIONS_OK' as result;
