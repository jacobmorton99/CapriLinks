\set ON_ERROR_STOP on

create schema if not exists phase2_rehearsal;

insert into public.organizations (id, name)
values (
  '99100000-0000-0000-0000-000000000001',
  'Synthetic Legacy Archive Tenant'
);

insert into public.locations (id, organization_id, name)
values
  (
    '99200000-0000-0000-0000-000000000001',
    '99100000-0000-0000-0000-000000000001',
    'Restoration'
  ),
  (
    '99200000-0000-0000-0000-000000000002',
    '99100000-0000-0000-0000-000000000001',
    'HVAC'
  ),
  (
    '99200000-0000-0000-0000-000000000003',
    '99100000-0000-0000-0000-000000000001',
    'Plumbing'
  ),
  (
    '99200000-0000-0000-0000-000000000004',
    '99100000-0000-0000-0000-000000000001',
    'Scalar'
  );

insert into public.business_ai_profiles (
  id,
  organization_id,
  location_id,
  business_name,
  status
) values
  (
    '99300000-0000-0000-0000-000000000001',
    '99100000-0000-0000-0000-000000000001',
    '99200000-0000-0000-0000-000000000001',
    'Synthetic Legacy Profile',
    'in_review'
  ),
  (
    '99300000-0000-0000-0000-000000000002',
    '99100000-0000-0000-0000-000000000001',
    '99200000-0000-0000-0000-000000000002',
    'Synthetic Legacy Profile',
    'in_review'
  ),
  (
    '99300000-0000-0000-0000-000000000003',
    '99100000-0000-0000-0000-000000000001',
    '99200000-0000-0000-0000-000000000003',
    'Synthetic Legacy Profile',
    'in_review'
  ),
  (
    '99300000-0000-0000-0000-000000000004',
    '99100000-0000-0000-0000-000000000001',
    '99200000-0000-0000-0000-000000000004',
    'Synthetic Legacy Profile',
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
  business_information,
  submitted_at,
  reviewed_at,
  created_at,
  updated_at,
  ai_prescreen
) values
  (
    '99400000-0000-0000-0000-000000000001',
    '99300000-0000-0000-0000-000000000001',
    '99100000-0000-0000-0000-000000000001',
    '99200000-0000-0000-0000-000000000001',
    1,
    'in_review',
    'Synthetic restoration review',
    '{"business_name":"Synthetic Legacy Profile"}'::jsonb,
    '2026-07-01 10:00:00+00',
    null,
    '2026-07-01 09:00:00+00',
    '2026-07-01 10:01:00+00',
    '{
      "checked_at":"2026-07-01T10:00:30Z",
      "provider":"openai",
      "model":"legacy-synthetic-model",
      "engine_version":"legacy-engine-v1",
      "rules_version":"legacy-rules-v1",
      "result":{"status":"review","vertical":"restoration"}
    }'::jsonb
  ),
  (
    '99400000-0000-0000-0000-000000000002',
    '99300000-0000-0000-0000-000000000002',
    '99100000-0000-0000-0000-000000000001',
    '99200000-0000-0000-0000-000000000002',
    1,
    'rejected',
    'Synthetic HVAC review',
    '{"business_name":"Synthetic Legacy Profile"}'::jsonb,
    '2026-07-02 10:00:00+00',
    '2026-07-02 11:00:00+00',
    '2026-07-02 09:00:00+00',
    '2026-07-02 11:01:00+00',
    '[{"code":"legacy_hvac"},{"severity":"warning"}]'::jsonb
  ),
  (
    '99400000-0000-0000-0000-000000000003',
    '99300000-0000-0000-0000-000000000003',
    '99100000-0000-0000-0000-000000000001',
    '99200000-0000-0000-0000-000000000003',
    1,
    'superseded',
    'Synthetic plumbing review',
    '{"business_name":"Synthetic Legacy Profile"}'::jsonb,
    '2026-07-03 10:00:00+00',
    '2026-07-03 11:00:00+00',
    '2026-07-03 09:00:00+00',
    '2026-07-03 11:01:00+00',
    '"legacy-plumbing-scalar"'::jsonb
  ),
  (
    '99400000-0000-0000-0000-000000000004',
    '99300000-0000-0000-0000-000000000004',
    '99100000-0000-0000-0000-000000000001',
    '99200000-0000-0000-0000-000000000004',
    1,
    'draft',
    'Synthetic JSON-null review',
    '{"business_name":"Synthetic Legacy Profile"}'::jsonb,
    null,
    null,
    '2026-07-04 09:00:00+00',
    '2026-07-04 09:01:00+00',
    'null'::jsonb
  );

create table phase2_rehearsal.expected_legacy_ai_prescreen as
select
  revision.id as source_revision_id,
  revision.business_ai_profile_id,
  revision.organization_id,
  revision.location_id,
  revision.version_number,
  revision.status::text as revision_status,
  revision.created_at as revision_created_at,
  revision.updated_at as revision_updated_at,
  revision.submitted_at as revision_submitted_at,
  revision.reviewed_at as revision_reviewed_at,
  revision.ai_prescreen as legacy_result,
  encode(
    extensions.digest(
      convert_to(revision.ai_prescreen::text, 'UTF8'),
      'sha256'
    ),
    'hex'
  ) as source_payload_sha256
from public.business_ai_profile_revisions revision
where revision.id between
  '99400000-0000-0000-0000-000000000001'::uuid
  and '99400000-0000-0000-0000-000000000004'::uuid;

do $$
begin
  if (
    select count(*)
    from phase2_rehearsal.expected_legacy_ai_prescreen
  ) <> 4 then
    raise exception 'Expected exactly four representative legacy fixtures';
  end if;
end;
$$;

select 'LEGACY_FIXTURE_OK' as result;
