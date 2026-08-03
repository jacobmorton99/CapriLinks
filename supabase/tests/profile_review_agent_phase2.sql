begin;

create extension if not exists pgtap with schema extensions;
select plan(102);

select has_table(
  'public',
  'profile_review_agent_settings',
  'Profile Review Agent settings table exists'
);
select has_table(
  'public',
  'profile_review_agent_runs',
  'durable Profile Review Agent run queue exists'
);
select has_table(
  'public',
  'profile_review_agent_run_details',
  'purgeable run-detail table exists'
);
select has_table(
  'public',
  'profile_review_agent_failures',
  'append-only failure table exists'
);
select has_table(
  'public',
  'profile_review_agent_findings',
  'finding table exists'
);
select has_table(
  'public',
  'profile_review_agent_evidence',
  'evidence table exists'
);
select has_table(
  'public',
  'profile_review_agent_dispositions',
  'disposition table exists'
);
select has_table(
  'public',
  'profile_review_agent_events',
  'authoritative event ledger exists'
);
select has_table(
  'public',
  'profile_review_agent_legacy_archive_batches',
  'legacy archive batch evidence exists'
);
select has_table(
  'public',
  'profile_review_agent_legacy_results',
  'locked legacy result archive exists'
);

select ok(
  exists (
    select 1
    from pg_enum enum_value
    join pg_type enum_type on enum_type.oid = enum_value.enumtypid
    join pg_namespace namespace_record
      on namespace_record.oid = enum_type.typnamespace
    where namespace_record.nspname = 'public'
      and enum_type.typname = 'admin_capability'
      and enum_value.enumlabel = 'profile_review_agent_manage'
  ),
  'the dedicated management capability exists'
);

select is(
  (
    select count(*)::integer
    from public.profile_review_agent_settings
    where shadow_enabled
  ),
  0,
  'all database shadow gates default disabled'
);
select is(
  (
    select row(detail_retention_days, audit_retention_days)::text
    from public.profile_review_agent_settings
    where environment = 'staging'
  ),
  '(90,365)',
  'staging snapshots the approved 90/365 retention policy'
);
select ok(
  (
    select
      shadow_enabled = false
      and detail_retention_days is null
      and audit_retention_days is null
    from public.profile_review_agent_settings
    where environment = 'production'
  ),
  'production is structurally disabled with retention unapproved'
);
select throws_ok(
  $$
    update public.profile_review_agent_settings
    set detail_retention_days = 0,
        audit_retention_days = 365
    where environment = 'development'
  $$,
  '23514',
  null,
  'detail retention must be at least one day'
);
select throws_ok(
  $$
    update public.profile_review_agent_settings
    set detail_retention_days = 90,
        audit_retention_days = 89
    where environment = 'development'
  $$,
  '23514',
  null,
  'audit retention cannot expire before detailed content'
);
select throws_ok(
  $$
    update public.profile_review_agent_settings
    set detail_retention_days = null,
        audit_retention_days = 365
    where environment = 'development'
  $$,
  '23514',
  null,
  'retention approval must set both windows or neither'
);
select throws_ok(
  $$
    update public.profile_review_agent_settings
    set detail_retention_days = 90,
        audit_retention_days = 365
    where environment = 'production'
  $$,
  '23514',
  null,
  'production retention remains structurally unapproved'
);

select is(
  public.profile_review_agent_canonical_json(
    public.profile_review_agent_normalize_jsonb(
      jsonb_build_object(
        'z',
        U&'\00A0e\0301\000D\000Ax\0009',
        'a',
        U&'\00A0trim\00A0'
      )
    )
  ),
  '{"a":"trim","z":"é\nx"}',
  'canonical JSON uses C-order keys, NFC, CRLF normalization, and full edge trimming'
);
select is(
  public.compute_profile_review_agent_configuration_sha256(
    'openai',
    'gpt-5.6-terra',
    'medium',
    12000,
    false,
    false,
    false,
    'caprilinks.profile_review.prompt.v1',
    'caprilinks.profile_review.model_input.v1',
    'caprilinks.profile_review.model_output.v1',
    'caprilinks.profile_review.rules.v1'
  ),
  '0e5999b0c8d07fedc471b144854c63e015706b477bbe0a6fed861311e0283cfc',
  'configuration fingerprint matches the cross-language canonical v1 golden hash'
);

select ok(
  (
    select bool_and(class_record.relrowsecurity and class_record.relforcerowsecurity)
    from pg_class class_record
    join pg_namespace namespace_record
      on namespace_record.oid = class_record.relnamespace
    where namespace_record.nspname = 'public'
      and class_record.relname in (
        'profile_review_agent_settings',
        'profile_review_agent_runs',
        'profile_review_agent_run_details',
        'profile_review_agent_failures',
        'profile_review_agent_findings',
        'profile_review_agent_evidence',
        'profile_review_agent_dispositions',
        'profile_review_agent_events',
        'profile_review_agent_legacy_archive_batches',
        'profile_review_agent_legacy_results'
      )
  ),
  'every Profile Review Agent table has enabled and forced RLS'
);

select is(
  (
    select count(*)::integer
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
  ),
  0,
  'locked tables expose no direct RLS policy'
);
select ok(
  (
    select
      count(*) = 23
      and bool_and(index_record.indisvalid)
      and bool_and(index_record.indisready)
    from unnest(array[
      'profile_review_agent_runs_idempotency_idx',
      'profile_review_agent_runs_automatic_base_idx',
      'profile_review_agent_runs_active_automatic_idx',
      'profile_review_agent_runs_manual_request_idx',
      'profile_review_agent_runs_queue_idx',
      'profile_review_agent_runs_expired_lease_idx',
      'profile_review_agent_runs_revision_history_idx',
      'profile_review_agent_runs_tenant_history_idx',
      'profile_review_agent_runs_retry_idx',
      'profile_review_agent_runs_detail_expiry_idx',
      'profile_review_agent_runs_audit_expiry_idx',
      'profile_review_agent_failures_run_timeline_idx',
      'profile_review_agent_findings_run_ordinal_idx',
      'profile_review_agent_findings_run_identity_idx',
      'profile_review_agent_findings_run_severity_idx',
      'profile_review_agent_evidence_finding_ordinal_idx',
      'profile_review_agent_dispositions_finding_sequence_idx',
      'profile_review_agent_dispositions_no_branch_idx',
      'profile_review_agent_events_run_timeline_idx',
      'profile_review_agent_events_actor_timeline_idx',
      'profile_review_agent_legacy_batches_status_idx',
      'profile_review_agent_legacy_results_source_idx',
      'profile_review_agent_legacy_results_tenant_idx'
    ]) expected(index_name)
    join pg_class index_class
      on index_class.oid =
        to_regclass(format('public.%I', expected.index_name))
    join pg_index index_record
      on index_record.indexrelid = index_class.oid
  ),
  'all 23 explicit Phase 2 indexes exist, are ready, and are valid'
);
select ok(
  (
    select bool_and(index_record.indisunique)
    from unnest(array[
      'profile_review_agent_runs_idempotency_idx',
      'profile_review_agent_runs_automatic_base_idx',
      'profile_review_agent_runs_active_automatic_idx',
      'profile_review_agent_runs_manual_request_idx'
    ]) expected(index_name)
    join pg_class index_class
      on index_class.oid =
        to_regclass(format('public.%I', expected.index_name))
    join pg_index index_record
      on index_record.indexrelid = index_class.oid
  )
  and (
    select
      not index_record.indisunique
      and pg_get_expr(
        index_record.indpred,
        index_record.indrelid
      ) ilike '%status = ''queued''%'
    from pg_index index_record
    where index_record.indexrelid =
      'public.profile_review_agent_runs_queue_idx'::regclass
  )
  and (
    select
      not index_record.indisunique
      and pg_get_expr(
        index_record.indpred,
        index_record.indrelid
      ) ilike '%status = ''running''%'
    from pg_index index_record
    where index_record.indexrelid =
      'public.profile_review_agent_runs_expired_lease_idx'::regclass
  )
  and (
    select
      pg_get_expr(
        index_record.indpred,
        index_record.indrelid
      ) ilike '%trigger_kind = ''automatic''%'
      and pg_get_expr(
        index_record.indpred,
        index_record.indrelid
      ) ilike '%status = any%'
    from pg_index index_record
    where index_record.indexrelid =
      'public.profile_review_agent_runs_active_automatic_idx'::regclass
  ),
  'idempotency indexes are unique and queue/cardinality predicates are intact'
);
select is(
  (
    select count(*)::integer
    from pg_constraint constraint_record
    where constraint_record.conname = any(array[
      'profile_review_agent_runs_revision_tenant_fk',
      'profile_review_agent_runs_environment_fk',
      'profile_review_agent_run_details_run_fk',
      'profile_review_agent_failures_run_fk',
      'profile_review_agent_findings_run_fk',
      'profile_review_agent_evidence_finding_fk',
      'profile_review_agent_dispositions_finding_fk',
      'profile_review_agent_dispositions_supersedes_fk',
      'profile_review_agent_events_run_fk',
      'profile_review_agent_legacy_results_batch_fk'
    ])
      and constraint_record.contype = 'f'
      and constraint_record.convalidated
      and (
        constraint_record.conname in (
          'profile_review_agent_runs_environment_fk',
          'profile_review_agent_dispositions_supersedes_fk',
          'profile_review_agent_legacy_results_batch_fk'
        )
        or cardinality(constraint_record.conkey) > 1
      )
  ),
  10,
  'all named foreign keys are valid and tenant-bearing relationships are composite'
);

select ok(
  (
    select bool_and(
      not has_table_privilege('anon', relation_name, privilege_name)
      and not has_table_privilege('authenticated', relation_name, privilege_name)
      and not has_table_privilege('service_role', relation_name, privilege_name)
    )
    from unnest(array[
      'public.profile_review_agent_settings',
      'public.profile_review_agent_runs',
      'public.profile_review_agent_run_details',
      'public.profile_review_agent_failures',
      'public.profile_review_agent_findings',
      'public.profile_review_agent_evidence',
      'public.profile_review_agent_dispositions',
      'public.profile_review_agent_events',
      'public.profile_review_agent_legacy_archive_batches',
      'public.profile_review_agent_legacy_results'
    ]) relation_name
    cross join unnest(array[
      'SELECT',
      'INSERT',
      'UPDATE',
      'DELETE',
      'TRUNCATE'
    ]) privilege_name
  ),
  'anon, authenticated, and service roles have zero direct agent-table authority'
);

select ok(
  has_function_privilege(
    'service_role',
    'public.enqueue_profile_review_agent_run(uuid,public.feature_flag_environment)',
    'execute'
  )
  and not has_function_privilege(
    'authenticated',
    'public.enqueue_profile_review_agent_run(uuid,public.feature_flag_environment)',
    'execute'
  ),
  'enqueue is service-only'
);
select ok(
  has_function_privilege(
    'service_role',
    'public.claim_profile_review_agent_runs(public.feature_flag_environment,text,integer,integer)',
    'execute'
  )
  and not has_function_privilege(
    'authenticated',
    'public.claim_profile_review_agent_runs(public.feature_flag_environment,text,integer,integer)',
    'execute'
  ),
  'leased claim is service-only'
);
select ok(
  has_function_privilege(
    'service_role',
    'public.load_profile_review_agent_claimed_source(uuid,uuid)',
    'execute'
  )
  and has_function_privilege(
    'service_role',
    'public.cancel_profile_review_agent_run(uuid,uuid,text)',
    'execute'
  )
  and not has_function_privilege(
    'authenticated',
    'public.load_profile_review_agent_claimed_source(uuid,uuid)',
    'execute'
  )
  and not has_function_privilege(
    'authenticated',
    'public.cancel_profile_review_agent_run(uuid,uuid,text)',
    'execute'
  ),
  'claimed-source and cancellation operations are service-only'
);
select ok(
  has_function_privilege(
    'service_role',
    'public.purge_profile_review_agent_details(public.feature_flag_environment,integer)',
    'execute'
  )
  and has_function_privilege(
    'service_role',
    'public.purge_profile_review_agent_audit(public.feature_flag_environment,integer)',
    'execute'
  )
  and not has_function_privilege(
    'authenticated',
    'public.purge_profile_review_agent_details(public.feature_flag_environment,integer)',
    'execute'
  )
  and not has_function_privilege(
    'authenticated',
    'public.purge_profile_review_agent_audit(public.feature_flag_environment,integer)',
    'execute'
  ),
  'detail and audit retention operations are service-only'
);
select ok(
  has_function_privilege(
    'authenticated',
    'public.get_profile_review_agent_run(uuid)',
    'execute'
  )
  and not has_function_privilege(
    'anon',
    'public.get_profile_review_agent_run(uuid)',
    'execute'
  ),
  'audited management read is authenticated-RPC only'
);
select ok(
  has_function_privilege(
    'authenticated',
    'public.record_profile_review_agent_disposition(uuid,uuid,text,text,uuid)',
    'execute'
  )
  and not has_function_privilege(
    'service_role',
    'public.record_profile_review_agent_disposition(uuid,uuid,text,text,uuid)',
    'execute'
  ),
  'human disposition RPC is not worker authority'
);
select ok(
  not has_function_privilege(
    'authenticated',
    'public.request_profile_review_agent_rerun(uuid,uuid,text)',
    'execute'
  )
  and not has_function_privilege(
    'service_role',
    'public.request_profile_review_agent_rerun(uuid,uuid,text)',
    'execute'
  ),
  'manual rerun remains locked until a server-only dual-gated boundary exists'
);

select ok(
  exists (
    select 1
    from pg_constraint constraint_record
    where constraint_record.conrelid =
      'public.business_ai_profile_revisions'::regclass
      and constraint_record.conname =
        'business_ai_profile_revisions_ai_prescreen_must_be_null'
      and constraint_record.convalidated
  ),
  'legacy ai_prescreen compatibility column has a validated null-only constraint'
);
select is(
  (
    select count(*)::integer
    from pg_trigger trigger_record
    where trigger_record.tgrelid =
      'public.business_ai_profile_revisions'::regclass
      and not trigger_record.tgisinternal
      and (
        pg_get_triggerdef(trigger_record.oid) ilike '%enqueue_profile_review_agent_run%'
        or trigger_record.tgname ilike '%enqueue%'
      )
  ),
  0,
  'Phase 2 installs no automatic enqueue or execution trigger'
);

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_token,
  email_change,
  email_change_token,
  recovery_token
) values
  (
    '00000000-0000-0000-0000-000000000000',
    '98000000-0000-0000-0000-000000000001',
    'authenticated',
    'authenticated',
    'phase2-admin@example.test',
    crypt('Phase2Only123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '98000000-0000-0000-0000-000000000002',
    'authenticated',
    'authenticated',
    'phase2-operations@example.test',
    crypt('Phase2Only123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '98000000-0000-0000-0000-000000000003',
    'authenticated',
    'authenticated',
    'phase2-support@example.test',
    crypt('Phase2Only123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '98000000-0000-0000-0000-000000000004',
    'authenticated',
    'authenticated',
    'phase2-billing@example.test',
    crypt('Phase2Only123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '98000000-0000-0000-0000-000000000005',
    'authenticated',
    'authenticated',
    'phase2-analyst@example.test',
    crypt('Phase2Only123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '98000000-0000-0000-0000-000000000006',
    'authenticated',
    'authenticated',
    'phase2-owner@example.test',
    crypt('Phase2Only123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '98000000-0000-0000-0000-000000000007',
    'authenticated',
    'authenticated',
    'phase2-org-admin@example.test',
    crypt('Phase2Only123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '98000000-0000-0000-0000-000000000008',
    'authenticated',
    'authenticated',
    'phase2-org-manager@example.test',
    crypt('Phase2Only123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '98000000-0000-0000-0000-000000000009',
    'authenticated',
    'authenticated',
    'phase2-org-staff@example.test',
    crypt('Phase2Only123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  )
on conflict (id) do nothing;

insert into public.user_platform_roles (user_id, role)
values
  ('98000000-0000-0000-0000-000000000001', 'platform_admin'),
  ('98000000-0000-0000-0000-000000000002', 'operations'),
  ('98000000-0000-0000-0000-000000000003', 'support'),
  ('98000000-0000-0000-0000-000000000004', 'billing_admin'),
  ('98000000-0000-0000-0000-000000000005', 'analyst')
on conflict (user_id, role) do nothing;

insert into public.organizations (id, name, created_by)
values
  (
    '98100000-0000-0000-0000-000000000001',
    'Overlapping Synthetic Services',
    '98000000-0000-0000-0000-000000000006'
  ),
  (
    '98100000-0000-0000-0000-000000000002',
    'Overlapping Synthetic Services',
    '98000000-0000-0000-0000-000000000006'
  );

insert into public.organization_memberships (
  organization_id,
  user_id,
  role,
  status
) values
  (
    '98100000-0000-0000-0000-000000000001',
    '98000000-0000-0000-0000-000000000006',
    'owner',
    'active'
  ),
  (
    '98100000-0000-0000-0000-000000000001',
    '98000000-0000-0000-0000-000000000007',
    'admin',
    'active'
  ),
  (
    '98100000-0000-0000-0000-000000000001',
    '98000000-0000-0000-0000-000000000008',
    'manager',
    'active'
  ),
  (
    '98100000-0000-0000-0000-000000000001',
    '98000000-0000-0000-0000-000000000009',
    'staff',
    'active'
  );

insert into public.locations (id, organization_id, name)
values
  (
    '98200000-0000-0000-0000-000000000001',
    '98100000-0000-0000-0000-000000000001',
    'Same Name'
  ),
  (
    '98200000-0000-0000-0000-000000000002',
    '98100000-0000-0000-0000-000000000002',
    'Same Name'
  );

insert into public.business_ai_profiles (
  id,
  organization_id,
  location_id,
  business_name,
  status
) values
  (
    '98300000-0000-0000-0000-000000000001',
    '98100000-0000-0000-0000-000000000001',
    '98200000-0000-0000-0000-000000000001',
    'Synthetic Restoration HVAC Plumbing',
    'in_review'
  ),
  (
    '98300000-0000-0000-0000-000000000002',
    '98100000-0000-0000-0000-000000000002',
    '98200000-0000-0000-0000-000000000002',
    'Synthetic Restoration HVAC Plumbing',
    'in_review'
  );

insert into public.business_ai_profile_revisions (
  id,
  business_ai_profile_id,
  organization_id,
  location_id,
  version_number,
  status,
  primary_goal,
  greeting,
  business_information,
  hours,
  services,
  service_areas,
  submitted_by,
  submitted_at
) values
  (
    '98400000-0000-0000-0000-000000000001',
    '98300000-0000-0000-0000-000000000001',
    '98100000-0000-0000-0000-000000000001',
    '98200000-0000-0000-0000-000000000001',
    1,
    'in_review',
    'Review intake instructions without changing operations.',
    'How may we help?',
    '{"business_name":"Synthetic Restoration HVAC Plumbing"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"Water restoration"},{"name":"HVAC repair"},{"name":"Plumbing"}]'::jsonb,
    '[{"name":"Metro"}]'::jsonb,
    '98000000-0000-0000-0000-000000000006',
    now()
  ),
  (
    '98400000-0000-0000-0000-000000000002',
    '98300000-0000-0000-0000-000000000002',
    '98100000-0000-0000-0000-000000000002',
    '98200000-0000-0000-0000-000000000002',
    1,
    'in_review',
    'Review intake instructions without changing operations.',
    'How may we help?',
    '{"business_name":"Synthetic Restoration HVAC Plumbing"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"Water restoration"},{"name":"HVAC repair"},{"name":"Plumbing"}]'::jsonb,
    '[{"name":"Metro"}]'::jsonb,
    '98000000-0000-0000-0000-000000000006',
    now()
  );

create temporary table profile_review_agent_test_state (
  key text primary key,
  value text not null
) on commit drop;
grant select, insert, update, delete
  on table pg_temp.profile_review_agent_test_state
  to authenticated, service_role;
grant usage on schema extensions to authenticated, service_role;

set local role authenticated;
set local search_path = public, extensions, pg_catalog;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claim.sub',
  '98000000-0000-0000-0000-000000000001',
  true
);
select ok(
  public.has_admin_capability(
    'profile_review_agent_manage'::public.admin_capability
  ),
  'platform admin has the dedicated capability'
);
select set_config(
  'request.jwt.claim.sub',
  '98000000-0000-0000-0000-000000000002',
  true
);
select throws_ok(
  $$
    select public.list_profile_review_agent_runs(null, null)
  $$,
  'Profile Review Agent result limit must be between 1 and 100',
  'a null management-list limit fails closed'
);
select ok(
  public.has_admin_capability(
    'profile_review_agent_manage'::public.admin_capability
  ),
  'operations has the dedicated capability'
);
select set_config(
  'request.jwt.claim.sub',
  '98000000-0000-0000-0000-000000000003',
  true
);
select isnt(
  public.has_admin_capability(
    'profile_review_agent_manage'::public.admin_capability
  ),
  true,
  'support does not inherit internal finding access'
);
select set_config(
  'request.jwt.claim.sub',
  '98000000-0000-0000-0000-000000000004',
  true
);
select isnt(
  public.has_admin_capability(
    'profile_review_agent_manage'::public.admin_capability
  ),
  true,
  'billing admin does not inherit internal finding access'
);
select set_config(
  'request.jwt.claim.sub',
  '98000000-0000-0000-0000-000000000005',
  true
);
select isnt(
  public.has_admin_capability(
    'profile_review_agent_manage'::public.admin_capability
  ),
  true,
  'analyst does not inherit internal finding access'
);

reset role;
select throws_ok(
  $$
    update public.profile_review_agent_settings
    set shadow_enabled = true
    where environment = 'production'
  $$,
  '23514',
  null,
  'production shadow mode cannot be enabled even by direct database mutation'
);

update public.profile_review_agent_settings
set shadow_enabled = true
where environment = 'development';

set local role service_role;
set local search_path = public, extensions, pg_catalog;
select set_config('request.jwt.claim.role', 'service_role', true);
select throws_ok(
  $$
    select *
    from public.claim_profile_review_agent_runs(
      'development',
      'phase2-null-test',
      null,
      120
    )
  $$,
  'Profile Review Agent claim batch must be between 1 and 25',
  'a null claim batch fails closed'
);
select throws_ok(
  $$
    select *
    from public.claim_profile_review_agent_runs(
      'development',
      'phase2-null-test',
      1,
      null
    )
  $$,
  'Profile Review Agent lease must be between 120 and 900 seconds',
  'a null claim lease duration fails closed'
);
select throws_ok(
  $$
    select public.renew_profile_review_agent_lease(
      '98000000-0000-0000-0000-000000000099',
      '98000000-0000-0000-0000-000000000098',
      null
    )
  $$,
  'Profile Review Agent lease must be between 120 and 900 seconds',
  'a null renewal duration fails closed'
);
select throws_ok(
  $$
    select public.cancel_profile_review_agent_run(
      '98000000-0000-0000-0000-000000000099',
      '98000000-0000-0000-0000-000000000098',
      null
    )
  $$,
  'Invalid Profile Review Agent cancellation reason',
  'a null cancellation reason fails closed'
);
select throws_ok(
  $$
    select public.fail_profile_review_agent_run(
      '98000000-0000-0000-0000-000000000099',
      '98000000-0000-0000-0000-000000000098',
      null,
      'Synthetic safe summary.',
      null,
      '{}'::jsonb
    )
  $$,
  'Invalid Profile Review Agent failure classification',
  'a null failure classification fails closed'
);
select throws_ok(
  $$
    select public.reconcile_expired_profile_review_agent_runs(
      'development',
      null
    )
  $$,
  'Profile Review Agent reconcile batch must be between 1 and 100',
  'a null reconciliation batch fails closed'
);
select throws_ok(
  $$
    select public.purge_profile_review_agent_details(
      'development',
      null
    )
  $$,
  'Profile Review Agent retention batch must be between 1 and 500',
  'a null detail-retention batch fails closed'
);
select throws_ok(
  $$
    select public.purge_profile_review_agent_audit(
      'development',
      null
    )
  $$,
  'Profile Review Agent audit purge batch must be between 1 and 500',
  'a null audit-retention batch fails closed'
);
insert into pg_temp.profile_review_agent_test_state (key, value)
values (
  'run_one',
  public.enqueue_profile_review_agent_run(
    '98400000-0000-0000-0000-000000000001',
    'development'
  )::text
);
insert into pg_temp.profile_review_agent_test_state (key, value)
values (
  'run_two',
  public.enqueue_profile_review_agent_run(
    '98400000-0000-0000-0000-000000000002',
    'development'
  )::text
);
insert into pg_temp.profile_review_agent_test_state (key, value)
values (
  'run_one_duplicate',
  public.enqueue_profile_review_agent_run(
    '98400000-0000-0000-0000-000000000001',
    'development'
  )::text
);

reset role;
select throws_ok(
  $$
    insert into public.profile_review_agent_run_details (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id,
      normalized_snapshot,
      normalized_snapshot_sha256
    )
    select
      run.id,
      run.profile_revision_id,
      run.business_ai_profile_id,
      run.organization_id,
      run.location_id,
      null,
      repeat('a', 64)
    from public.profile_review_agent_runs run
    where run.id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
  $$,
  '23514',
  null,
  'a snapshot hash cannot exist without its normalized snapshot'
);
select throws_ok(
  $$
    insert into public.profile_review_agent_run_details (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id,
      normalized_snapshot,
      normalized_snapshot_sha256
    )
    select
      run.id,
      run.profile_revision_id,
      run.business_ai_profile_id,
      run.organization_id,
      run.location_id,
      '{}'::jsonb,
      null
    from public.profile_review_agent_runs run
    where run.id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
  $$,
  '23514',
  null,
  'a normalized snapshot cannot exist without its canonical hash'
);
select is(
  (
    select value
    from pg_temp.profile_review_agent_test_state
    where key = 'run_one'
  ),
  (
    select value
    from pg_temp.profile_review_agent_test_state
    where key = 'run_one_duplicate'
  ),
  'duplicate automatic enqueue returns the same authoritative run'
);
select is(
  (
    select count(*)::integer
    from public.profile_review_agent_runs
    where profile_revision_id =
      '98400000-0000-0000-0000-000000000001'
      and trigger_kind = 'automatic'
  ),
  1,
  'atomic automatic idempotency stores one run'
);
select is(
  (
    select count(*)::integer
    from public.profile_review_agent_events
    where run_id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
      and event_type = 'run.queued'
  ),
  1,
  'duplicate enqueue creates one queue event'
);
select isnt(
  (
    select organization_id
    from public.profile_review_agent_runs
    where id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
  ),
  (
    select organization_id
    from public.profile_review_agent_runs
    where id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_two'
    )
  ),
  'identical names and content remain tenant-bound'
);

set local role service_role;
set local search_path = public, extensions, pg_catalog;
select set_config('request.jwt.claim.role', 'service_role', true);
insert into pg_temp.profile_review_agent_test_state (key, value)
select
  'lease:' || (claimed.value ->> 'run_id'),
  claimed.value ->> 'lease_token'
from public.claim_profile_review_agent_runs(
  'development',
  'phase2-test-worker',
  2,
  120
) as claimed(value);

reset role;
select is(
  (
    select count(*)::integer
    from public.profile_review_agent_runs
    where id in (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key in ('run_one', 'run_two')
    )
      and status = 'running'
      and attempt_count = 1
      and lease_token is not null
  ),
  2,
  'leased claim atomically starts both eligible runs'
);

insert into pg_temp.profile_review_agent_test_state (key, value)
select
  'old_lease_two',
  lease.value
from pg_temp.profile_review_agent_test_state lease
join pg_temp.profile_review_agent_test_state run_two
  on lease.key = 'lease:' || run_two.value
where run_two.key = 'run_two';

update public.profile_review_agent_runs
set
  leased_at = clock_timestamp() - interval '3 minutes',
  lease_expires_at = clock_timestamp() - interval '1 minute'
where id = (
  select value::uuid
  from pg_temp.profile_review_agent_test_state
  where key = 'run_two'
);

set local role service_role;
set local search_path = public, extensions, pg_catalog;
select set_config('request.jwt.claim.role', 'service_role', true);
insert into pg_temp.profile_review_agent_test_state (key, value)
select
  'new_lease_two',
  claimed.value ->> 'lease_token'
from public.claim_profile_review_agent_runs(
  'development',
  'phase2-test-worker-reclaim',
  1,
  120
) as claimed(value)
where claimed.value ->> 'run_id' = (
  select value
  from pg_temp.profile_review_agent_test_state
  where key = 'run_two'
);

select throws_ok(
  format(
    'select public.mark_profile_review_agent_provider_started(%L::uuid,%L::uuid)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_two'
    ),
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'old_lease_two'
    )
  ),
  'Profile Review Agent lease unavailable',
  'a stale pre-reclaim token cannot start a provider request'
);

select ok(
  public.load_profile_review_agent_claimed_source(
    (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_two'
    ),
    (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'new_lease_two'
    )
  ) ->> 'organizationId' = '98100000-0000-0000-0000-000000000002',
  'claimed-source RPC returns only the lease-bound tenant tuple'
);
select throws_ok(
  format(
    'select public.load_profile_review_agent_claimed_source(%L::uuid,%L::uuid)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    ),
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'new_lease_two'
    )
  ),
  'Profile Review Agent lease unavailable',
  'a foreign run and lease-token pairing cannot load source material'
);

select throws_ok(
  $$
    select public.record_profile_review_agent_input(
      (
        select value::uuid
        from pg_temp.profile_review_agent_test_state
        where key = 'run_two'
      ),
      (
        select value::uuid
        from pg_temp.profile_review_agent_test_state
        where key = 'new_lease_two'
      ),
      jsonb_set(
        public.load_profile_review_agent_claimed_source(
          (
            select value::uuid
            from pg_temp.profile_review_agent_test_state
            where key = 'run_two'
          ),
          (
            select value::uuid
            from pg_temp.profile_review_agent_test_state
            where key = 'new_lease_two'
          )
        ),
        '{profileRevisionId}',
        'null'::jsonb
      ),
      '{"input_schema_version":"caprilinks.profile_review.model_input.v1","verticals":[],"profile_fields":[],"deterministic_findings":[]}'::jsonb
    )
  $$,
  'Profile Review Agent normalized snapshot is invalid',
  'JSON null cannot bypass normalized-snapshot identity validation'
);
select throws_ok(
  $$
    select public.record_profile_review_agent_input(
      (
        select value::uuid
        from pg_temp.profile_review_agent_test_state
        where key = 'run_two'
      ),
      (
        select value::uuid
        from pg_temp.profile_review_agent_test_state
        where key = 'new_lease_two'
      ),
      public.load_profile_review_agent_claimed_source(
        (
          select value::uuid
          from pg_temp.profile_review_agent_test_state
          where key = 'run_two'
        ),
        (
          select value::uuid
          from pg_temp.profile_review_agent_test_state
          where key = 'new_lease_two'
        )
      ),
      '{"input_schema_version":null,"verticals":[],"profile_fields":[],"deterministic_findings":[]}'::jsonb
    )
  $$,
  'Profile Review Agent provider projection is invalid',
  'JSON null cannot bypass provider-projection schema-version validation'
);
select public.record_profile_review_agent_input(
  (
    select value::uuid
    from pg_temp.profile_review_agent_test_state
    where key = 'run_two'
  ),
  (
    select value::uuid
    from pg_temp.profile_review_agent_test_state
    where key = 'new_lease_two'
  ),
  public.load_profile_review_agent_claimed_source(
    (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_two'
    ),
    (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'new_lease_two'
    )
  ),
  '{"input_schema_version":"caprilinks.profile_review.model_input.v1","verticals":["restoration","hvac","plumbing"],"profile_fields":[],"deterministic_findings":[]}'::jsonb
);

reset role;
update public.profile_review_agent_settings
set shadow_enabled = false
where environment = 'development';

set local role service_role;
select throws_ok(
  format(
    'select public.mark_profile_review_agent_provider_started(%L::uuid,%L::uuid)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_two'
    ),
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'new_lease_two'
    )
  ),
  'Profile Review Agent shadow gate is disabled',
  'provider-start transition rechecks the database shadow gate'
);

reset role;
update public.profile_review_agent_settings
set shadow_enabled = true
where environment = 'development';
alter table public.profile_review_agent_runs
  disable trigger protect_profile_review_agent_run_history;
update public.profile_review_agent_runs
set configuration_fingerprint = repeat('0', 64)
where id = (
  select value::uuid
  from pg_temp.profile_review_agent_test_state
  where key = 'run_two'
);
alter table public.profile_review_agent_runs
  enable trigger protect_profile_review_agent_run_history;

set local role service_role;
select throws_ok(
  format(
    'select public.mark_profile_review_agent_provider_started(%L::uuid,%L::uuid)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_two'
    ),
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'new_lease_two'
    )
  ),
  'Profile Review Agent configuration changed',
  'provider-start transition rechecks the configuration fingerprint'
);

reset role;
alter table public.profile_review_agent_runs
  disable trigger protect_profile_review_agent_run_history;
update public.profile_review_agent_runs
set configuration_fingerprint =
  '0e5999b0c8d07fedc471b144854c63e015706b477bbe0a6fed861311e0283cfc'
where id = (
  select value::uuid
  from pg_temp.profile_review_agent_test_state
  where key = 'run_two'
);
alter table public.profile_review_agent_runs
  enable trigger protect_profile_review_agent_run_history;
update public.business_ai_profiles
set business_name = 'Synthetic Restoration HVAC Plumbing changed'
where id = '98300000-0000-0000-0000-000000000002';

set local role service_role;
select throws_ok(
  format(
    'select public.mark_profile_review_agent_provider_started(%L::uuid,%L::uuid)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_two'
    ),
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'new_lease_two'
    )
  ),
  'Profile Review Agent input snapshot changed',
  'provider-start transition rechecks mutable parent snapshot material'
);

reset role;
update public.business_ai_profiles
set business_name = 'Synthetic Restoration HVAC Plumbing'
where id = '98300000-0000-0000-0000-000000000002';

set local role service_role;
select public.record_profile_review_agent_input(
  (
    select value::uuid
    from pg_temp.profile_review_agent_test_state
    where key = 'run_one'
  ),
  (
    select lease.value::uuid
    from pg_temp.profile_review_agent_test_state lease
    join pg_temp.profile_review_agent_test_state run_one
      on lease.key = 'lease:' || run_one.value
    where run_one.key = 'run_one'
  ),
  public.load_profile_review_agent_claimed_source(
    (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    ),
    (
      select lease.value::uuid
      from pg_temp.profile_review_agent_test_state lease
      join pg_temp.profile_review_agent_test_state run_one
        on lease.key = 'lease:' || run_one.value
      where run_one.key = 'run_one'
    )
  ),
  '{"input_schema_version":"caprilinks.profile_review.model_input.v1","verticals":["restoration","hvac","plumbing"],"profile_fields":[],"deterministic_findings":[]}'::jsonb
);
select public.mark_profile_review_agent_provider_started(
  (
    select value::uuid
    from pg_temp.profile_review_agent_test_state
    where key = 'run_one'
  ),
  (
    select lease.value::uuid
    from pg_temp.profile_review_agent_test_state lease
    join pg_temp.profile_review_agent_test_state run_one
      on lease.key = 'lease:' || run_one.value
    where run_one.key = 'run_one'
  )
);
select public.complete_profile_review_agent_run(
  (
    select value::uuid
    from pg_temp.profile_review_agent_test_state
    where key = 'run_one'
  ),
  (
    select lease.value::uuid
    from pg_temp.profile_review_agent_test_state lease
    join pg_temp.profile_review_agent_test_state run_one
      on lease.key = 'lease:' || run_one.value
    where run_one.key = 'run_one'
  ),
  'gpt-5.6-terra',
  'resp_phase2_synthetic',
  'Synthetic cross-vertical review requires one human confirmation.',
  false,
  '[
    {
      "source":"model",
      "code":"human_confirmation_needed",
      "issue_kind":"human_confirmation_required",
      "category":"policy",
      "severity":"warning",
      "vertical":"universal",
      "title":"Confirm the synthetic escalation policy",
      "explanation":"A human should confirm the policy before operational use.",
      "requested_correction":"Confirm or revise the escalation policy.",
      "requires_human_confirmation":true,
      "primary_field_ref":"/policies",
      "related_field_refs":[],
      "evidence":[
        {
          "kind":"missing_field",
          "field_ref":"/policies",
          "excerpt":""
        }
      ]
    }
  ]'::jsonb,
  '{
    "assessment_summary":"Synthetic cross-vertical review requires one human confirmation.",
    "finding_limit_reached":false,
    "findings":[]
  }'::jsonb,
  100,
  0,
  40,
  10,
  140,
  250
);

reset role;
update public.profile_review_agent_runs
set
  leased_at = clock_timestamp() - interval '3 minutes',
  lease_expires_at = clock_timestamp() - interval '1 minute'
where id = (
  select value::uuid
  from pg_temp.profile_review_agent_test_state
  where key = 'run_two'
);

set local role service_role;
set local search_path = public, extensions, pg_catalog;
select set_config('request.jwt.claim.role', 'service_role', true);
select throws_ok(
  format(
    'select public.fail_profile_review_agent_run(%L::uuid,%L::uuid,%L,%L,null,%L::jsonb)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_two'
    ),
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'new_lease_two'
    ),
    'provider_timeout',
    'Synthetic provider timeout.',
    '{"stage":"provider_request","code":"timeout","retryable":true}'
  ),
  'Profile Review Agent lease unavailable',
  'an expired worker lease cannot terminalize a run'
);
insert into pg_temp.profile_review_agent_test_state (key, value)
select
  'final_lease_two',
  claimed.value ->> 'lease_token'
from public.claim_profile_review_agent_runs(
  'development',
  'phase2-test-worker-final',
  1,
  120
) as claimed(value)
where claimed.value ->> 'run_id' = (
  select value
  from pg_temp.profile_review_agent_test_state
  where key = 'run_two'
);
select public.fail_profile_review_agent_run(
  (
    select value::uuid
    from pg_temp.profile_review_agent_test_state
    where key = 'run_two'
  ),
  (
    select value::uuid
    from pg_temp.profile_review_agent_test_state
    where key = 'final_lease_two'
  ),
  'provider_timeout',
  'Synthetic provider timeout.',
  null,
  '{"stage":"provider_request","code":"timeout","retryable":true}'::jsonb
);

reset role;
select is(
  (
    select status
    from public.profile_review_agent_runs
    where id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
  ),
  'succeeded',
  'valid output commits a succeeded run'
);
select is(
  (
    select recommended_result
    from public.profile_review_agent_runs
    where id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
  ),
  'human_review',
  'the database derives human_review from a warning'
);
select is(
  (
    select count(*)::integer
    from public.profile_review_agent_findings finding
    join public.profile_review_agent_evidence evidence
      on evidence.finding_id = finding.id
    where finding.run_id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
  ),
  1,
  'successful completion atomically stores finding and evidence'
);
select is(
  (
    select status || ':' || failure_classification
    from public.profile_review_agent_runs
    where id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_two'
    )
  ),
  'failed:provider_timeout',
  'classified failure remains visible and never becomes pass'
);

insert into pg_temp.profile_review_agent_test_state (key, value)
select
  'finding_one',
  finding.id::text
from public.profile_review_agent_findings finding
where finding.run_id = (
  select value::uuid
  from pg_temp.profile_review_agent_test_state
  where key = 'run_one'
);

set local role authenticated;
set local search_path = public, extensions, pg_catalog;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claim.sub',
  '98000000-0000-0000-0000-000000000003',
  true
);
select throws_ok(
  format(
    'select public.get_profile_review_agent_run(%L::uuid)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
  ),
  'Profile Review Agent resource unavailable',
  'support cannot read internal findings even with a valid run ID'
);

select set_config(
  'request.jwt.claim.sub',
  '98000000-0000-0000-0000-000000000006',
  true
);
select throws_ok(
  format(
    'select public.get_profile_review_agent_run(%L::uuid)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
  ),
  'Profile Review Agent resource unavailable',
  'tenant owner cannot read internal findings through the management RPC'
);
select set_config(
  'request.jwt.claim.sub',
  '98000000-0000-0000-0000-000000000007',
  true
);
select throws_ok(
  format(
    'select public.get_profile_review_agent_run(%L::uuid)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
  ),
  'Profile Review Agent resource unavailable',
  'tenant admin cannot read internal findings through the management RPC'
);
select set_config(
  'request.jwt.claim.sub',
  '98000000-0000-0000-0000-000000000008',
  true
);
select throws_ok(
  format(
    'select public.get_profile_review_agent_run(%L::uuid)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
  ),
  'Profile Review Agent resource unavailable',
  'tenant manager cannot read internal findings through the management RPC'
);
select set_config(
  'request.jwt.claim.sub',
  '98000000-0000-0000-0000-000000000009',
  true
);
select throws_ok(
  format(
    'select public.get_profile_review_agent_run(%L::uuid)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
  ),
  'Profile Review Agent resource unavailable',
  'tenant staff cannot read internal findings through the management RPC'
);
select set_config(
  'request.jwt.claim.sub',
  '98000000-0000-0000-0000-000000000004',
  true
);
select throws_ok(
  format(
    'select public.get_profile_review_agent_run(%L::uuid)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
  ),
  'Profile Review Agent resource unavailable',
  'billing admin cannot read internal findings with a valid run ID'
);
select set_config(
  'request.jwt.claim.sub',
  '98000000-0000-0000-0000-000000000005',
  true
);
select throws_ok(
  format(
    'select public.get_profile_review_agent_run(%L::uuid)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
  ),
  'Profile Review Agent resource unavailable',
  'analyst cannot read internal findings with a valid run ID'
);

select set_config(
  'request.jwt.claim.sub',
  '98000000-0000-0000-0000-000000000002',
  true
);
select ok(
  jsonb_typeof(
    public.list_profile_review_agent_runs(
      '98400000-0000-0000-0000-000000000001',
      10
    )
  ) = 'array',
  'operations can list runs only through the audited RPC'
);
select ok(
  public.get_profile_review_agent_run(
    (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
  ) -> 'findings' @> '[{"code":"human_confirmation_needed"}]'::jsonb,
  'operations can retrieve the expected internal finding'
);
select throws_ok(
  format(
    'select public.record_profile_review_agent_disposition(%L::uuid,%L::uuid,null,%L,null)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    ),
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'finding_one'
    ),
    'Synthetic note.'
  ),
  'Invalid Profile Review Agent disposition',
  'a null finding disposition fails closed'
);
insert into pg_temp.profile_review_agent_test_state (key, value)
values (
  'disposition_one',
  public.record_profile_review_agent_disposition(
    (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    ),
    (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'finding_one'
    ),
    'accepted',
    'Synthetic reviewer confirmed this warning.',
    null
  )::text
);
select throws_ok(
  format(
    'select public.record_profile_review_agent_disposition(%L::uuid,%L::uuid,%L,%L,null)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    ),
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'finding_one'
    ),
    'dismissed',
    '   '
  ),
  'Profile Review Agent disposition note must contain 1 to 2000 characters',
  'blank disposition notes fail closed'
);

-- The Phase 2 public grant remains locked. The owner invokes the defined
-- function here with the audited operations JWT claims still present so its
-- database behavior can be rehearsed without opening the runtime boundary.
reset role;
insert into pg_temp.profile_review_agent_test_state (key, value)
values (
  'manual_run',
  public.request_profile_review_agent_rerun(
    (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    ),
    '98900000-0000-0000-0000-000000000001',
    'Synthetic manual rerun for idempotency proof.'
  )::text
);
insert into pg_temp.profile_review_agent_test_state (key, value)
values (
  'manual_run_duplicate',
  public.request_profile_review_agent_rerun(
    (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    ),
    '98900000-0000-0000-0000-000000000001',
    'Synthetic manual rerun for idempotency proof.'
  )::text
);

reset role;
select is(
  (
    select value
    from pg_temp.profile_review_agent_test_state
    where key = 'manual_run'
  ),
  (
    select value
    from pg_temp.profile_review_agent_test_state
    where key = 'manual_run_duplicate'
  ),
  'manual request UUID is atomically idempotent'
);
select is(
  (
    select count(*)::integer
    from public.profile_review_agent_events
    where run_id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
      and event_type in ('run.viewed', 'findings.viewed')
  ),
  3,
  'authorized list/detail access creates authoritative audit events'
);
select is(
  (
    select count(*)::integer
    from public.profile_review_agent_events
    where run_id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'manual_run'
    )
      and event_type in ('run.queued', 'rerun.requested')
  ),
  2,
  'manual rerun creates a new child with an immutable audit trail'
);
select is(
  (
    select count(*)::integer
    from public.profile_review_agent_dispositions
    where id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'disposition_one'
    )
      and actor_user_id =
        '98000000-0000-0000-0000-000000000002'
      and actor_platform_role = 'operations'
  ),
  1,
  'disposition tenant and actor identity are database-derived'
);

select throws_ok(
  $$
    update public.business_ai_profile_revisions
    set primary_goal = 'forged submitted content'
    where id = '98400000-0000-0000-0000-000000000001'
  $$,
  'Submitted Business AI Profile review material is immutable',
  'submitted profile material cannot change during or after a run'
);
select throws_ok(
  $$
    delete from public.business_ai_profile_revisions
    where id = '98400000-0000-0000-0000-000000000001'
  $$,
  'Submitted Business AI Profile review material is immutable',
  'submitted profile material cannot be deleted during or after a run'
);
select throws_ok(
  $$
    update public.business_ai_profile_revisions
    set ai_prescreen = '{"forged":true}'::jsonb
    where id = '98400000-0000-0000-0000-000000000001'
  $$,
  'Legacy AI pre-screen writes are disabled',
  'legacy runner-shaped writes are permanently rejected'
);
select throws_ok(
  format(
    'update public.profile_review_agent_runs set recommended_result=%L where id=%L::uuid',
    'pass',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
  ),
  'Terminal Profile Review Agent runs are immutable',
  'a newer operation cannot rewrite terminal run history'
);
select throws_ok(
  $$
    update public.profile_review_agent_events
    set metadata = '{"forged":true}'::jsonb
  $$,
  'Profile Review Agent authoritative history is append-only',
  'authoritative access events reject owner-level tampering'
);

alter table public.profile_review_agent_runs
  disable trigger protect_profile_review_agent_run_history;
update public.profile_review_agent_runs
set
  detail_expires_at = clock_timestamp() - interval '2 minutes',
  audit_expires_at = clock_timestamp() - interval '1 minute'
where id in (
  select value::uuid
  from pg_temp.profile_review_agent_test_state
  where key in ('run_one', 'run_two')
);
alter table public.profile_review_agent_runs
  enable trigger protect_profile_review_agent_run_history;

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(
  public.purge_profile_review_agent_details('development', 10),
  2,
  'detail retention purges both expired terminal runs'
);

reset role;
select ok(
  (
    select
      failure.classification = 'provider_timeout'
      and failure.provider_http_status is null
      and failure.safe_summary is null
      and failure.safe_detail is null
      and failure.content_purged_at is not null
    from public.profile_review_agent_failures failure
    where failure.run_id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_two'
    )
  )
  and not exists (
    select 1
    from public.profile_review_agent_run_details detail
    where detail.run_id in (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key in ('run_one', 'run_two')
    )
  )
  and not exists (
    select 1
    from public.profile_review_agent_evidence evidence
    where evidence.run_id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    )
  )
  and (
    select
      finding.title is null
      and finding.explanation is null
      and finding.requested_correction is null
      and finding.content_purged_at is not null
    from public.profile_review_agent_findings finding
    where finding.id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'finding_one'
    )
  )
  and (
    select
      disposition.note is null
      and disposition.note_purged_at is not null
    from public.profile_review_agent_dispositions disposition
    where disposition.id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'disposition_one'
    )
  ),
  'detail retention redacts failure, finding, evidence, and human-note content'
);

set local role authenticated;
set local search_path = public, extensions, pg_catalog;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claim.sub',
  '98000000-0000-0000-0000-000000000002',
  true
);
select throws_ok(
  format(
    'select public.record_profile_review_agent_disposition(%L::uuid,%L::uuid,%L,%L,%L::uuid)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'run_one'
    ),
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'finding_one'
    ),
    'accepted',
    'This note must not outlive detail retention.',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'disposition_one'
    )
  ),
  'Profile Review Agent detail unavailable',
  'new human notes are rejected after detail retention expires'
);

reset role;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(
  public.purge_profile_review_agent_details('development', 10),
  0,
  'detail retention is idempotent'
);
select is(
  public.purge_profile_review_agent_audit('development', 10),
  2,
  'audit retention removes expired minimal records'
);

reset role;
select is(
  (
    select count(*)::integer
    from public.profile_review_agent_runs
    where id in (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key in ('run_one', 'run_two')
    )
  )
  + (
    select count(*)::integer
    from public.profile_review_agent_events
    where run_id in (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key in ('run_one', 'run_two')
    )
  )
  + (
    select count(*)::integer
    from public.profile_review_agent_failures
    where run_id in (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key in ('run_one', 'run_two')
    )
  ),
  0,
  'audit retention cascades expired run, event, and failure metadata'
);

set local role service_role;
select is(
  public.purge_profile_review_agent_audit('development', 10),
  0,
  'audit retention is idempotent'
);
insert into pg_temp.profile_review_agent_test_state (key, value)
select
  'manual_lease',
  claimed.value ->> 'lease_token'
from public.claim_profile_review_agent_runs(
  'development',
  'phase2-cancellation-worker',
  1,
  120
) as claimed(value)
where claimed.value ->> 'run_id' = (
  select value
  from pg_temp.profile_review_agent_test_state
  where key = 'manual_run'
);

reset role;
update public.profile_review_agent_settings
set shadow_enabled = false
where environment = 'development';
update public.profile_review_agent_runs
set
  leased_at = clock_timestamp() - interval '3 minutes',
  lease_expires_at = clock_timestamp() - interval '1 minute'
where id = (
  select value::uuid
  from pg_temp.profile_review_agent_test_state
  where key = 'manual_run'
);

set local role service_role;
select throws_ok(
  format(
    'select public.cancel_profile_review_agent_run(%L::uuid,%L::uuid,%L)',
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'manual_run'
    ),
    (
      select value
      from pg_temp.profile_review_agent_test_state
      where key = 'manual_lease'
    ),
    'gate_disabled'
  ),
  'Profile Review Agent lease unavailable',
  'an expired token cannot cancel a run directly'
);
select is(
  public.reconcile_expired_profile_review_agent_runs('development', 10),
  1,
  'gate-off reconciliation cancels an expired pre-provider lease'
);
select is(
  public.cancel_profile_review_agent_run(
    (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'manual_run'
    ),
    (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'manual_lease'
    ),
    'gate_disabled'
  )::text,
  (
    select value
    from pg_temp.profile_review_agent_test_state
    where key = 'manual_run'
  ),
  'repeating an identical cancellation is idempotent'
);

reset role;
select is(
  (
    select status || ':' || recommended_result
    from public.profile_review_agent_runs
    where id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'manual_run'
    )
  ),
  'cancelled:unavailable',
  'a claimed run safely cancels after the database gate closes'
);
select is(
  (
    select count(*)::integer
    from public.profile_review_agent_events
    where run_id = (
      select value::uuid
      from pg_temp.profile_review_agent_test_state
      where key = 'manual_run'
    )
      and event_type = 'run.cancelled'
      and actor_type = 'worker'
      and metadata ->> 'reason' = 'gate_disabled'
  ),
  1,
  'gate-close cancellation records one authoritative worker event'
);

select * from finish();
rollback;
