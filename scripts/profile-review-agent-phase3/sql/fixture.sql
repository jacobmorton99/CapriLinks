\set ON_ERROR_STOP on

create schema if not exists phase3_rehearsal;

create table if not exists phase3_rehearsal.state (
  key text primary key,
  value text not null
);

truncate table phase3_rehearsal.state;

grant usage on schema phase3_rehearsal, extensions
  to authenticated, service_role;
grant select, insert, update, delete
  on table phase3_rehearsal.state
  to authenticated, service_role;

create or replace function phase3_rehearsal.uuid_value(target_key text)
returns uuid
language sql
stable
set search_path = pg_catalog, phase3_rehearsal
as $$
  select value::uuid
  from phase3_rehearsal.state
  where key = target_key;
$$;

create or replace function phase3_rehearsal.out_of_scope_fingerprint()
returns text
language plpgsql
set search_path = pg_catalog, public, auth, extensions, phase3_rehearsal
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
      'Phase 3 side-effect inventory expected 76 public tables, found %',
      public_table_count;
  end if;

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
          'profile_review_agent_events'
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

  if fingerprinted_table_count <> 68 then
    raise exception
      'Phase 3 side-effect inventory expected 68 out-of-scope public tables, found %',
      fingerprinted_table_count;
  end if;

  if to_regclass('auth.users') is null then
    raise exception
      'Phase 3 side-effect inventory requires auth.users';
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
      'Phase 3 side-effect inventory did not fingerprint an auth table';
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
    '93000000-0000-0000-0000-000000000001',
    'authenticated',
    'authenticated',
    'phase3-platform-admin@example.test',
    extensions.crypt('Phase3Only123!', extensions.gen_salt('bf')),
    clock_timestamp(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    clock_timestamp(),
    clock_timestamp(),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '93000000-0000-0000-0000-000000000002',
    'authenticated',
    'authenticated',
    'phase3-customer@example.test',
    extensions.crypt('Phase3Only123!', extensions.gen_salt('bf')),
    clock_timestamp(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    clock_timestamp(),
    clock_timestamp(),
    '',
    '',
    '',
    ''
  )
on conflict (id) do nothing;

insert into public.user_platform_roles (user_id, role)
values (
  '93000000-0000-0000-0000-000000000001',
  'platform_admin'
)
on conflict (user_id, role) do nothing;

insert into public.organizations (id, name, created_by)
values
  (
    '93100000-0000-0000-0000-000000000001',
    'Phase 3 Synthetic Tenant A',
    '93000000-0000-0000-0000-000000000002'
  ),
  (
    '93100000-0000-0000-0000-000000000002',
    'Phase 3 Synthetic Tenant B',
    '93000000-0000-0000-0000-000000000002'
  );

insert into public.organization_memberships (
  organization_id,
  user_id,
  role,
  status
) values
  (
    '93100000-0000-0000-0000-000000000001',
    '93000000-0000-0000-0000-000000000002',
    'owner',
    'active'
  ),
  (
    '93100000-0000-0000-0000-000000000002',
    '93000000-0000-0000-0000-000000000002',
    'owner',
    'active'
  );

insert into public.locations (id, organization_id, name)
values
  (
    '93200000-0000-0000-0000-000000000001',
    '93100000-0000-0000-0000-000000000001',
    'A Restoration'
  ),
  (
    '93200000-0000-0000-0000-000000000002',
    '93100000-0000-0000-0000-000000000001',
    'A HVAC'
  ),
  (
    '93200000-0000-0000-0000-000000000003',
    '93100000-0000-0000-0000-000000000001',
    'A Plumbing'
  ),
  (
    '93200000-0000-0000-0000-000000000004',
    '93100000-0000-0000-0000-000000000001',
    'A Recovery'
  ),
  (
    '93200000-0000-0000-0000-000000000005',
    '93100000-0000-0000-0000-000000000002',
    'B Restoration'
  );

insert into public.business_ai_profiles (
  id,
  organization_id,
  location_id,
  business_name,
  status
) values
  (
    '93300000-0000-0000-0000-000000000001',
    '93100000-0000-0000-0000-000000000001',
    '93200000-0000-0000-0000-000000000001',
    'Phase 3 Restoration',
    'in_review'
  ),
  (
    '93300000-0000-0000-0000-000000000002',
    '93100000-0000-0000-0000-000000000001',
    '93200000-0000-0000-0000-000000000002',
    'Phase 3 HVAC',
    'in_review'
  ),
  (
    '93300000-0000-0000-0000-000000000003',
    '93100000-0000-0000-0000-000000000001',
    '93200000-0000-0000-0000-000000000003',
    'Phase 3 Plumbing',
    'in_review'
  ),
  (
    '93300000-0000-0000-0000-000000000004',
    '93100000-0000-0000-0000-000000000001',
    '93200000-0000-0000-0000-000000000004',
    'Phase 3 Recovery',
    'in_review'
  ),
  (
    '93300000-0000-0000-0000-000000000005',
    '93100000-0000-0000-0000-000000000002',
    '93200000-0000-0000-0000-000000000005',
    'Phase 3 Restoration',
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
  faqs,
  policies,
  communication_rules,
  escalation_rules,
  submitted_at
) values
  (
    '93400000-0000-0000-0000-000000000001',
    '93300000-0000-0000-0000-000000000001',
    '93100000-0000-0000-0000-000000000001',
    '93200000-0000-0000-0000-000000000001',
    1,
    'in_review',
    'Review restoration intake safely.',
    'How may we help?',
    '{"business_name":"Phase 3 Restoration"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"Water restoration"}]'::jsonb,
    '[{"name":"Metro"}]'::jsonb,
    '[{"question":"Do you guarantee insurance coverage?","answer":"A reviewer confirms coverage case by case."}]'::jsonb,
    '[{"name":"Pricing","value":"Assessment required before total pricing."}]'::jsonb,
    '["Never claim an insurance outcome."]'::jsonb,
    '["Escalate active flooding immediately."]'::jsonb,
    clock_timestamp() - interval '2 minutes'
  ),
  (
    '93400000-0000-0000-0000-000000000002',
    '93300000-0000-0000-0000-000000000001',
    '93100000-0000-0000-0000-000000000001',
    '93200000-0000-0000-0000-000000000001',
    2,
    'in_review',
    'Review the newer restoration revision.',
    'How may we help today?',
    '{"business_name":"Phase 3 Restoration"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"Water restoration"}]'::jsonb,
    '[{"name":"Metro"}]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    '["Never claim an insurance outcome."]'::jsonb,
    '["Escalate active flooding immediately."]'::jsonb,
    clock_timestamp() - interval '1 minute'
  ),
  (
    '93400000-0000-0000-0000-000000000003',
    '93300000-0000-0000-0000-000000000002',
    '93100000-0000-0000-0000-000000000001',
    '93200000-0000-0000-0000-000000000002',
    1,
    'in_review',
    'Review HVAC intake safely.',
    'How may we help?',
    '{"business_name":"Phase 3 HVAC"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"HVAC repair"}]'::jsonb,
    '[{"name":"Metro"}]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    '["Escalate gas smell and carbon monoxide alarms."]'::jsonb,
    clock_timestamp()
  ),
  (
    '93400000-0000-0000-0000-000000000004',
    '93300000-0000-0000-0000-000000000003',
    '93100000-0000-0000-0000-000000000001',
    '93200000-0000-0000-0000-000000000003',
    1,
    'in_review',
    'Review plumbing intake safely.',
    'How may we help?',
    '{"business_name":"Phase 3 Plumbing"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"Plumbing repair"}]'::jsonb,
    '[{"name":"Metro"}]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    '["Escalate active flooding and sewage hazards."]'::jsonb,
    clock_timestamp()
  ),
  (
    '93400000-0000-0000-0000-000000000005',
    '93300000-0000-0000-0000-000000000004',
    '93100000-0000-0000-0000-000000000001',
    '93200000-0000-0000-0000-000000000004',
    1,
    'in_review',
    'Review interrupted work safely.',
    'How may we help?',
    '{"business_name":"Phase 3 Recovery"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"General restoration"}]'::jsonb,
    '[{"name":"Metro"}]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    '["Escalate active emergencies."]'::jsonb,
    clock_timestamp()
  ),
  (
    '93400000-0000-0000-0000-000000000006',
    '93300000-0000-0000-0000-000000000005',
    '93100000-0000-0000-0000-000000000002',
    '93200000-0000-0000-0000-000000000005',
    1,
    'in_review',
    'Review a same-named tenant safely.',
    'How may we help?',
    '{"business_name":"Phase 3 Restoration"}'::jsonb,
    '[{"day":"Monday-Friday","value":"8-5"}]'::jsonb,
    '[{"name":"Water restoration"}]'::jsonb,
    '[{"name":"Metro"}]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    '["Escalate active flooding immediately."]'::jsonb,
    clock_timestamp()
  );

do $$
begin
  if exists (
    select 1
    from public.profile_review_agent_settings
    where shadow_enabled
  ) then
    raise exception 'A Profile Review Agent database gate was enabled by fixture setup';
  end if;

  if exists (
    select 1
    from public.business_ai_profile_revisions
    where id::text like '93400000-%'
      and ai_prescreen is not null
  ) then
    raise exception 'Synthetic Phase 3 fixture populated legacy ai_prescreen';
  end if;
end;
$$;

select 'PHASE3_FIXTURE_OK' as result;
