\set ON_ERROR_STOP on

create schema if not exists phase3a_rehearsal;

create table if not exists phase3a_rehearsal.state (
  key text primary key,
  value text not null
);

truncate table phase3a_rehearsal.state;

grant usage on schema phase3a_rehearsal, extensions
  to authenticated, service_role;
grant select, insert, update, delete
  on table phase3a_rehearsal.state
  to authenticated, service_role;

create or replace function phase3a_rehearsal.uuid_value(target_key text)
returns uuid
language sql
stable
set search_path = pg_catalog, phase3a_rehearsal
as $$
  select value::uuid
  from phase3a_rehearsal.state
  where key = target_key;
$$;

create or replace function phase3a_rehearsal.out_of_scope_fingerprint()
returns text
language plpgsql
set search_path = pg_catalog, public, auth, extensions, phase3a_rehearsal
as $$
declare
  relation_record record;
  relation_rows jsonb;
  fingerprint_material jsonb := '{}'::jsonb;
  public_table_count integer;
  fingerprinted_table_count integer := 0;
  auth_table_count integer := 0;
begin
  select count(*)::integer
    into public_table_count
  from pg_class relation
  join pg_namespace namespace
    on namespace.oid = relation.relnamespace
  where namespace.nspname = 'public'
    and relation.relkind = 'r';

  if public_table_count <> 76 then
    raise exception
      'Phase 3A side-effect inventory expected 76 public tables, found %',
      public_table_count;
  end if;

  -- Excluded: the 8 Profile Review Agent tables (in-scope subsystem) plus the
  -- three tables that submit_business_ai_profile_revision_with_review_queue
  -- legitimately writes to as its intended, in-scope effect (the submitted
  -- revision, its parent profile, and the audit log entry). Every other
  -- public/auth table must be byte-identical before and after.
  for relation_record in
    select relation.relname
    from pg_class relation
    join pg_namespace namespace
      on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relkind = 'r'
      and relation.relname <> all (
        array[
          'profile_review_agent_settings',
          'profile_review_agent_runs',
          'profile_review_agent_run_details',
          'profile_review_agent_failures',
          'profile_review_agent_findings',
          'profile_review_agent_evidence',
          'profile_review_agent_dispositions',
          'profile_review_agent_events',
          'business_ai_profile_revisions',
          'business_ai_profiles',
          'audit_logs'
        ]::text[]
      )
    order by relation.relname collate "C"
  loop
    execute format(
      'select coalesce('
        || 'jsonb_agg(to_jsonb(row_record) order by to_jsonb(row_record)::text),'
        || '''[]''::jsonb'
        || ') from public.%I row_record',
      relation_record.relname
    )
      into relation_rows;
    fingerprint_material := fingerprint_material
      || jsonb_build_object(relation_record.relname, relation_rows);
    fingerprinted_table_count := fingerprinted_table_count + 1;
  end loop;

  if fingerprinted_table_count <> 65 then
    raise exception
      'Phase 3A side-effect inventory expected 65 out-of-scope public tables, found %',
      fingerprinted_table_count;
  end if;

  if to_regclass('auth.users') is null then
    raise exception
      'Phase 3A side-effect inventory requires auth.users';
  end if;

  for relation_record in
    select relation.relname
    from pg_class relation
    join pg_namespace namespace
      on namespace.oid = relation.relnamespace
    where namespace.nspname = 'auth'
      and relation.relkind = 'r'
    order by relation.relname collate "C"
  loop
    execute format(
      'select coalesce('
        || 'jsonb_agg(to_jsonb(row_record) order by to_jsonb(row_record)::text),'
        || '''[]''::jsonb'
        || ') from auth.%I row_record',
      relation_record.relname
    )
      into relation_rows;
    fingerprint_material := fingerprint_material
      || jsonb_build_object(
        'auth.' || relation_record.relname,
        relation_rows
      );
    auth_table_count := auth_table_count + 1;
  end loop;

  if auth_table_count < 1 then
    raise exception
      'Phase 3A side-effect inventory did not fingerprint an auth table';
  end if;

  return encode(
    extensions.digest(
      convert_to(fingerprint_material::text, 'UTF8'),
      'sha256'
    ),
    'hex'
  );
end;
$$;

-- Users: one platform_admin (has profile_review_agent_manage via role),
-- one plain organization owner (no platform role, no capability).
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, email_change,
  email_change_token, recovery_token
) values
  (
    '00000000-0000-0000-0000-000000000000',
    'a3a00000-0000-0000-0000-000000000001',
    'authenticated', 'authenticated',
    'phase3a-platform-admin@example.test',
    extensions.crypt('Phase3AOnly123!', extensions.gen_salt('bf')),
    clock_timestamp(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
    clock_timestamp(), clock_timestamp(), '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'a3a00000-0000-0000-0000-000000000002',
    'authenticated', 'authenticated',
    'phase3a-owner@example.test',
    extensions.crypt('Phase3AOnly123!', extensions.gen_salt('bf')),
    clock_timestamp(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
    clock_timestamp(), clock_timestamp(), '', '', '', ''
  )
on conflict (id) do nothing;

insert into public.user_platform_roles (user_id, role)
values ('a3a00000-0000-0000-0000-000000000001', 'platform_admin')
on conflict (user_id, role) do nothing;

insert into public.organizations (id, name, created_by)
values (
  'a3a10000-0000-0000-0000-000000000001',
  'Phase 3A Synthetic Tenant',
  'a3a00000-0000-0000-0000-000000000002'
);

insert into public.organization_memberships (
  organization_id, user_id, role, status
) values (
  'a3a10000-0000-0000-0000-000000000001',
  'a3a00000-0000-0000-0000-000000000002',
  'owner', 'active'
);

insert into public.locations (id, organization_id, name)
values
  ('a3a20000-0000-0000-0000-000000000001', 'a3a10000-0000-0000-0000-000000000001', 'A1 Restoration'),
  ('a3a20000-0000-0000-0000-000000000002', 'a3a10000-0000-0000-0000-000000000001', 'A2 HVAC'),
  ('a3a20000-0000-0000-0000-000000000003', 'a3a10000-0000-0000-0000-000000000001', 'A3 Plumbing'),
  ('a3a20000-0000-0000-0000-000000000004', 'a3a10000-0000-0000-0000-000000000001', 'A4 Recovery'),
  ('a3a20000-0000-0000-0000-000000000005', 'a3a10000-0000-0000-0000-000000000001', 'A5 Recovery'),
  ('a3a20000-0000-0000-0000-000000000006', 'a3a10000-0000-0000-0000-000000000001', 'A6 Recovery'),
  ('a3a20000-0000-0000-0000-000000000007', 'a3a10000-0000-0000-0000-000000000001', 'A7 Recovery'),
  ('a3a20000-0000-0000-0000-000000000008', 'a3a10000-0000-0000-0000-000000000001', 'A8 Recovery'),
  ('a3a20000-0000-0000-0000-000000000009', 'a3a10000-0000-0000-0000-000000000001', 'A9 Recovery');

insert into public.business_ai_profiles (
  id, organization_id, location_id, business_name, status
) values
  ('a3a30000-0000-0000-0000-000000000001', 'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000001', 'Phase 3A Submit Gate On', 'draft'),
  ('a3a30000-0000-0000-0000-000000000002', 'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000002', 'Phase 3A Submit Gate Off', 'draft'),
  ('a3a30000-0000-0000-0000-000000000003', 'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000003', 'Phase 3A Submit Sabotage', 'draft'),
  ('a3a30000-0000-0000-0000-000000000004', 'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000004', 'Phase 3A Gate Recheck', 'in_review'),
  ('a3a30000-0000-0000-0000-000000000005', 'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000005', 'Phase 3A Live Mutable Name', 'in_review'),
  ('a3a30000-0000-0000-0000-000000000006', 'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000006', 'Phase 3A Rerun Parent', 'in_review'),
  ('a3a30000-0000-0000-0000-000000000007', 'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000007', 'Phase 3A Rerun Non Terminal', 'in_review'),
  ('a3a30000-0000-0000-0000-000000000008', 'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000008', 'Phase 3A Fence Race', 'in_review'),
  ('a3a30000-0000-0000-0000-000000000009', 'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000009', 'Phase 3A Actual Model Failure', 'in_review');

-- Draft revisions used to prove atomic submit+enqueue (Blocker 1).
-- Nine of sixteen completeness fields are filled (score 56, clears the 55 gate).
insert into public.business_ai_profile_revisions (
  id, business_ai_profile_id, organization_id, location_id, version_number, status,
  primary_goal, greeting, business_information, hours, services, service_areas,
  faqs, policies, communication_rules, escalation_rules
) values
  (
    'a3a40000-0000-0000-0000-000000000001', 'a3a30000-0000-0000-0000-000000000001',
    'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000001',
    1, 'draft', 'Review restoration intake safely.', 'How may we help?',
    '{"business_name":"Phase 3A Submit Gate On"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"Water restoration"}]'::jsonb, '[{"name":"Metro"}]'::jsonb,
    '[]'::jsonb, '[{"name":"Pricing","value":"Assessment required."}]'::jsonb,
    '["Never claim an insurance outcome."]'::jsonb,
    '["Escalate active flooding immediately."]'::jsonb
  ),
  (
    'a3a40000-0000-0000-0000-000000000002', 'a3a30000-0000-0000-0000-000000000002',
    'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000002',
    1, 'draft', 'Review HVAC intake safely.', 'How may we help?',
    '{"business_name":"Phase 3A Submit Gate Off"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"HVAC repair"}]'::jsonb, '[{"name":"Metro"}]'::jsonb,
    '[]'::jsonb, '[{"name":"Pricing","value":"Assessment required."}]'::jsonb,
    '["Never claim an insurance outcome."]'::jsonb,
    '["Escalate gas smell and carbon monoxide alarms."]'::jsonb
  ),
  (
    'a3a40000-0000-0000-0000-000000000003', 'a3a30000-0000-0000-0000-000000000003',
    'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000003',
    1, 'draft', 'Review plumbing intake safely.', 'How may we help?',
    '{"business_name":"Phase 3A Submit Sabotage"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"Plumbing repair"}]'::jsonb, '[{"name":"Metro"}]'::jsonb,
    '[]'::jsonb, '[{"name":"Pricing","value":"Assessment required."}]'::jsonb,
    '["Never claim an insurance outcome."]'::jsonb,
    '["Escalate active flooding and sewage hazards."]'::jsonb
  );

-- Already-submitted (in_review) revisions used by the remaining scenarios.
insert into public.business_ai_profile_revisions (
  id, business_ai_profile_id, organization_id, location_id, version_number, status,
  primary_goal, greeting, business_information, hours, services, service_areas,
  faqs, policies, communication_rules, escalation_rules, submitted_at
) values
  (
    'a3a40000-0000-0000-0000-000000000004', 'a3a30000-0000-0000-0000-000000000004',
    'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000004',
    1, 'in_review', 'Review gate-recheck safely.', 'How may we help?',
    '{"business_name":"Phase 3A Gate Recheck"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"General restoration"}]'::jsonb, '[{"name":"Metro"}]'::jsonb,
    '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
    '["Escalate active emergencies."]'::jsonb, clock_timestamp()
  ),
  (
    'a3a40000-0000-0000-0000-000000000005', 'a3a30000-0000-0000-0000-000000000005',
    'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000005',
    1, 'in_review', 'Review submitted-name freezing.', 'How may we help?',
    '{"business_name":"Submitted Revision Name"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"General restoration"}]'::jsonb, '[{"name":"Metro"}]'::jsonb,
    '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
    '["Escalate active emergencies."]'::jsonb, clock_timestamp()
  ),
  (
    'a3a40000-0000-0000-0000-000000000006', 'a3a30000-0000-0000-0000-000000000006',
    'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000006',
    1, 'in_review', 'Review a terminal rerun parent.', 'How may we help?',
    '{"business_name":"Phase 3A Rerun Parent"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"General restoration"}]'::jsonb, '[{"name":"Metro"}]'::jsonb,
    '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
    '["Escalate active emergencies."]'::jsonb, clock_timestamp()
  ),
  (
    'a3a40000-0000-0000-0000-000000000007', 'a3a30000-0000-0000-0000-000000000007',
    'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000007',
    1, 'in_review', 'Review a non-terminal rerun parent.', 'How may we help?',
    '{"business_name":"Phase 3A Rerun Non Terminal"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"General restoration"}]'::jsonb, '[{"name":"Metro"}]'::jsonb,
    '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
    '["Escalate active emergencies."]'::jsonb, clock_timestamp()
  ),
  (
    'a3a40000-0000-0000-0000-000000000008', 'a3a30000-0000-0000-0000-000000000008',
    'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000008',
    1, 'in_review', 'Review the fence race revision.', 'How may we help?',
    '{"business_name":"Phase 3A Fence Race"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"General restoration"}]'::jsonb, '[{"name":"Metro"}]'::jsonb,
    '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
    '["Escalate active emergencies."]'::jsonb, clock_timestamp()
  ),
  (
    'a3a40000-0000-0000-0000-000000000009', 'a3a30000-0000-0000-0000-000000000009',
    'a3a10000-0000-0000-0000-000000000001', 'a3a20000-0000-0000-0000-000000000009',
    1, 'in_review', 'Review actual-model failure paths.', 'How may we help?',
    '{"business_name":"Phase 3A Actual Model Failure"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"General restoration"}]'::jsonb, '[{"name":"Metro"}]'::jsonb,
    '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
    '["Escalate active emergencies."]'::jsonb, clock_timestamp()
  );

do $$
begin
  if exists (
    select 1 from public.profile_review_agent_settings where shadow_enabled
  ) then
    raise exception 'A Profile Review Agent database gate was enabled by fixture setup';
  end if;
end;
$$;

select 'PHASE3A_FIXTURE_OK' as result;
