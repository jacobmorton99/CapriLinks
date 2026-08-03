\set ON_ERROR_STOP on

-- Phase 3A postdeploy assertions. This is a new, forward-looking artifact —
-- it does not edit scripts/profile-review-agent-phase2/sql/postdeploy-assertions.sql,
-- which remains the frozen record for the exact 72-migration package. This
-- file reasserts every substantive Phase 2 invariant unchanged by migration
-- 007, extends the exact-ordinal check to the new 73rd migration, and adds
-- the Phase 3A-specific invariants (retired entrypoints locked, dispatch
-- fence column shape, actual-model constraint shape).

do $$
declare
  role_name text;
  table_name text;
  function_signature text;
  queue_function_definition text;
begin
  if current_setting('server_version_num')::integer < 170000
    or current_setting('server_version_num')::integer >= 180000 then
    raise exception 'PostgreSQL 17 is required; found %', version();
  end if;

  if (
    select count(*) from supabase_migrations.schema_migrations
  ) <> 73 then
    raise exception 'Expected exactly 73 migration-history rows';
  end if;

  if exists (
    with expected(version, name, ordinal_position) as (
      values
      ('202606120001', 'extensions_and_enums', 1),
      ('202606120002', 'identity_and_tenancy', 2),
      ('202606120003', 'profiles_subscriptions_and_activation', 3),
      ('202606120004', 'customer_operations', 4),
      ('202606120005', 'platform_operations', 5),
      ('202606120006', 'functions_and_rls', 6),
      ('202606120007', 'api_privileges', 7),
      ('202606120008', 'profile_status_enums', 8),
      ('202606120009', 'profile_vertical_slice', 9),
      ('202606120010', 'profile_runtime_separation', 10),
      ('202606120011', 'restore_api_access', 11),
      ('202606130001', 'harden_anonymous_api_access', 12),
      ('202606130002', 'communications_runtime_phase1', 13),
      ('202606130003', 'communications_runtime_phase2', 14),
      ('202606130004', 'communications_runtime_phase3', 15),
      ('202606130005', 'communications_runtime_hardening', 16),
      ('202606130006', 'sms_outbound_safety_gate', 17),
      ('202606140001', 'portal_data_authorization_hardening', 18),
      ('202606140002', 'communication_hub_operations', 19),
      ('202606150001', 'customer_operational_workflows', 20),
      ('202606150002', 'subscription_status_preflight_values', 21),
      ('202606160001', 'settings_operations', 22),
      ('202606160002', 'admin_operations', 23),
      ('202606160003', 'email_foundation', 24),
      ('2026061600040', 'email_billing_lifecycle_preflight_values', 25),
      ('202606160004', 'observability_foundation', 26),
      ('202606160005', 'auth_hardening', 27),
      ('202606160006', 'billing_foundation', 28),
      ('202606160007', 'billing_payment_method_optional', 29),
      ('202606160008', 'billing_notifications', 30),
      ('202606160009', 'email_billing_lifecycle', 31),
      ('202606160010', 'organization_invitation_management', 32),
      ('202606160011', 'communication_endpoint_provisioning', 33),
      ('202606160012', 'admin_capability_communication_manage', 34),
      ('202606160013', 'has_admin_capability_communication_manage', 35),
      ('202606160014', 'create_organization_location', 36),
      ('202606160015', 'admin_capability_ai_front_desk_manage', 37),
      ('202606160016', 'has_admin_capability_ai_front_desk_manage', 38),
      ('202606160017', 'ai_knowledge_sources', 39),
      ('202606160018', 'sync_knowledge_on_profile_approval', 40),
      ('202606260001', 'website_crawl_enums', 41),
      ('202606260002', 'website_crawl_jobs', 42),
      ('202606260003', 'website_crawl_pages', 43),
      ('202606290001', 'fix_activate_upserts_activated_services', 44),
      ('202606300001', 'missed_call_follow_up', 45),
      ('202607090001', 'inbound_sms_lead_notification', 46),
      ('202607090002', 'update_standard_pro_pricing', 47),
      ('202607090003', 'ai_front_desk_entitlement_foundation', 48),
      ('202607090004', 'ai_front_desk_inbound_wiring', 49),
      ('202607100001', 'ai_profile_prescreen', 50),
      ('202607100002', 'ai_voice_pilot_foundation', 51),
      ('202607100003', 'profile_fact_provenance', 52),
      ('202607130001', 'location_scoped_subscription_resolution', 53),
      ('202607130002', 'phone_routing_setup_foundation', 54),
      ('202607130003', 'activation_phone_evidence_guard', 55),
      ('202607130004', 'billing_commitment_authorization', 56),
      ('202607130005', 'cumulative_package_entitlements', 57),
      ('202607130006', 'activation_setup_subscription_binding', 58),
      ('202607130007', 'atomic_customer_onboarding', 59),
      ('202607130008', 'active_ai_message_revision_guard', 60),
      ('202607130009', 'admin_capability_role_lab_manage', 61),
      ('202607130010', 'worker_operating_foundation', 62),
      ('202607210001', 'website_funnel_events', 63),
      ('202607230001', 'customer_activation_approval_gate', 64),
      ('202607230002', 'admin_customer_approval_statuses', 65),
      ('202607270001', 'retire_legacy_standard', 66),
      ('202607280001', 'location_scoped_pro_catalog_and_cardinality', 67),
      ('202607280002', 'disable_subscription_and_billing_writes', 68),
      ('202607280003', 'profile_review_agent_capability', 69),
      ('202607280004', 'profile_review_agent_foundation', 70),
      ('202607280005', 'legacy_ai_prescreen_archive_foundation', 71),
      ('202607280006', 'legacy_ai_prescreen_archive_execute', 72),
      ('202607280007', 'profile_review_agent_runtime_safety_corrections', 73)
    ),
    actual as (
      select
        migration.version,
        migration.name,
        row_number() over (
          order by (migration.version || '_' || migration.name) collate "C"
        )::integer as ordinal_position
      from supabase_migrations.schema_migrations migration
    )
    select 1
    from expected
    full join actual using (version, name, ordinal_position)
    where expected.version is null or actual.version is null
  ) then
    raise exception
      'Migration history is not the exact approved 73-version ordinal package';
  end if;

  if (
    select count(*) from public.profile_review_agent_settings where shadow_enabled
  ) <> 0 then
    raise exception 'A Profile Review Agent database shadow gate is enabled';
  end if;

  if not (
    select shadow_enabled = false
      and detail_retention_days is null
      and audit_retention_days is null
    from public.profile_review_agent_settings
    where environment = 'production'
  ) then
    raise exception 'Production Profile Review Agent configuration is not locked';
  end if;

  if exists (select 1 from public.profile_review_agent_runs) then
    raise exception 'Migrations must not create Profile Review Agent runs';
  end if;

  if (
    select count(*)
    from pg_policy policy_record
    where policy_record.polrelid in (
      'public.profile_review_agent_settings'::regclass,
      'public.profile_review_agent_runs'::regclass,
      'public.profile_review_agent_run_details'::regclass,
      'public.profile_review_agent_failures'::regclass,
      'public.profile_review_agent_findings'::regclass,
      'public.profile_review_agent_evidence'::regclass,
      'public.profile_review_agent_dispositions'::regclass,
      'public.profile_review_agent_events'::regclass,
      'public.profile_review_agent_legacy_archive_batches'::regclass,
      'public.profile_review_agent_legacy_results'::regclass
    )
  ) <> 0 then
    raise exception 'A locked Profile Review Agent table has a direct policy';
  end if;

  foreach table_name in array array[
    'profile_review_agent_settings', 'profile_review_agent_runs',
    'profile_review_agent_run_details', 'profile_review_agent_failures',
    'profile_review_agent_findings', 'profile_review_agent_evidence',
    'profile_review_agent_dispositions', 'profile_review_agent_events',
    'profile_review_agent_legacy_archive_batches',
    'profile_review_agent_legacy_results'
  ]
  loop
    if not (
      select class_record.relrowsecurity and class_record.relforcerowsecurity
      from pg_class class_record
      where class_record.oid = format('public.%I', table_name)::regclass
    ) then
      raise exception 'RLS is not enabled and forced for public.%', table_name;
    end if;

    foreach role_name in array array['anon', 'authenticated', 'service_role']
    loop
      if has_table_privilege(
        role_name, format('public.%I', table_name),
        'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'
      ) then
        raise exception 'Direct table authority remains: public.% / %', table_name, role_name;
      end if;
    end loop;
  end loop;

  if not exists (
    select 1 from pg_constraint constraint_record
    where constraint_record.conrelid = 'public.business_ai_profile_revisions'::regclass
      and constraint_record.conname = 'business_ai_profile_revisions_ai_prescreen_must_be_null'
      and constraint_record.convalidated
  ) then
    raise exception 'Validated ai_prescreen null-only constraint is missing';
  end if;

  if exists (
    select 1 from public.business_ai_profile_revisions where ai_prescreen is not null
  ) then
    raise exception 'A customer-readable legacy ai_prescreen value remains';
  end if;

  if (
    select count(*) from pg_trigger trigger_record
    where trigger_record.tgrelid = 'public.business_ai_profile_revisions'::regclass
      and not trigger_record.tgisinternal
      and (
        pg_get_triggerdef(trigger_record.oid) ilike '%enqueue_profile_review_agent_run%'
        or trigger_record.tgname ilike '%enqueue%'
      )
  ) <> 0 then
    raise exception 'An automatic Profile Review Agent enqueue trigger exists';
  end if;

  select pg_get_functiondef(
    'public.claim_profile_review_agent_runs(public.feature_flag_environment,text,integer,integer)'::regprocedure
  )
    into queue_function_definition;
  if position('FOR UPDATE SKIP LOCKED' in upper(queue_function_definition)) = 0
    or position('PROVIDER_REQUEST_STARTED_AT IS NULL' in upper(queue_function_definition)) = 0 then
    raise exception 'Queue claim function lacks safe lease concurrency guards';
  end if;

  if exists (
    select 1 from public.billing_plans
    where package = 'ai_business_operations' and is_active
  ) then
    raise exception 'Pro catalog is active';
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
    foreach role_name in array array['anon', 'authenticated', 'service_role']
    loop
      if has_function_privilege(role_name, function_signature, 'EXECUTE') then
        raise exception 'Billing write function % is executable by %', function_signature, role_name;
      end if;
    end loop;
  end loop;

  foreach table_name in array array[
    'subscriptions', 'billing_plans', 'billing_events', 'payment_methods',
    'invoices', 'invoice_line_items', 'plan_changes'
  ]
  loop
    foreach role_name in array array['anon', 'authenticated', 'service_role']
    loop
      if has_table_privilege(
        role_name, format('public.%I', table_name), 'INSERT,UPDATE,DELETE'
      ) then
        raise exception 'Billing table public.% is writable by %', table_name, role_name;
      end if;
    end loop;
  end loop;

  if exists (
    select 1 from pg_trigger trigger_record
    where not trigger_record.tgisinternal
      and (
        pg_get_triggerdef(trigger_record.oid) ilike '%http%'
        or pg_get_triggerdef(trigger_record.oid) ilike '%net.%'
        or pg_get_triggerdef(trigger_record.oid) ilike '%openai%'
        or pg_get_triggerdef(trigger_record.oid) ilike '%anthropic%'
      )
      and trigger_record.tgname ilike '%profile%review%'
  ) then
    raise exception 'Profile Review Agent migration installed a network trigger';
  end if;

  -- Phase 3A-specific invariants introduced by migration 007.
  if not exists (
    select 1 from pg_constraint constraint_record
    where constraint_record.conrelid = 'public.profile_review_agent_runs'::regclass
      and constraint_record.conname = 'profile_review_agent_runs_dispatch_fence_check'
      and constraint_record.convalidated
  ) then
    raise exception 'The provider dispatch fence check constraint is missing or unvalidated';
  end if;

  if has_function_privilege(
    'service_role',
    'public.mark_profile_review_agent_provider_started(uuid,uuid)',
    'EXECUTE'
  ) or has_function_privilege(
    'service_role',
    'public.fail_profile_review_agent_run(uuid,uuid,text,text,integer,jsonb)',
    'EXECUTE'
  ) or has_function_privilege(
    'service_role',
    'public.complete_profile_review_agent_run(uuid,uuid,text,text,text,boolean,jsonb,jsonb,integer,integer,integer,integer,integer,integer)',
    'EXECUTE'
  ) then
    raise exception 'A retired unfenced provider-lifecycle entry point remains callable by service_role';
  end if;

  if not has_function_privilege(
    'service_role',
    'public.acquire_profile_review_agent_provider_fence(uuid,uuid)',
    'EXECUTE'
  ) or not has_function_privilege(
    'service_role',
    'public.fail_profile_review_agent_run_with_identity(uuid,uuid,uuid,text,text,integer,jsonb,text,text,integer,integer,integer,integer,integer,integer)',
    'EXECUTE'
  ) or not has_function_privilege(
    'service_role',
    'public.complete_profile_review_agent_run_guarded(uuid,uuid,uuid,text,text,text,boolean,jsonb,jsonb,integer,integer,integer,integer,integer,integer)',
    'EXECUTE'
  ) then
    raise exception 'A required Phase 3A fenced/guarded entry point is not granted to service_role';
  end if;

  if not has_function_privilege(
    'authenticated',
    'public.request_profile_review_agent_rerun(uuid,uuid,text)',
    'EXECUTE'
  ) then
    raise exception 'Manual rerun is not reachable by authenticated after migration 007';
  end if;
end;
$$;

select
  current_setting('server_version') as postgres_version,
  (select count(*) from supabase_migrations.schema_migrations) as migration_count,
  (select count(*) from public.profile_review_agent_runs) as created_runs,
  (select count(*) from public.profile_review_agent_settings where shadow_enabled) as enabled_database_gates,
  (select count(*) from public.billing_plans where package = 'ai_business_operations' and is_active) as active_pro_rows;

select 'PHASE3A_POSTDEPLOY_ASSERTIONS_OK' as result;
