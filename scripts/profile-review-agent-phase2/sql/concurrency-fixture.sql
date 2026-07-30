\set ON_ERROR_STOP on

create schema if not exists phase2_rehearsal;

insert into public.organizations (id, name)
values (
  '99500000-0000-0000-0000-000000000001',
  'Synthetic Queue Concurrency Tenant'
);

insert into public.locations (id, organization_id, name)
values
  (
    '99600000-0000-0000-0000-000000000001',
    '99500000-0000-0000-0000-000000000001',
    'Queue One'
  ),
  (
    '99600000-0000-0000-0000-000000000002',
    '99500000-0000-0000-0000-000000000001',
    'Queue Two'
  ),
  (
    '99600000-0000-0000-0000-000000000003',
    '99500000-0000-0000-0000-000000000001',
    'Concurrent Enqueue'
  );

insert into public.business_ai_profiles (
  id,
  organization_id,
  location_id,
  business_name,
  status
) values
  (
    '99700000-0000-0000-0000-000000000001',
    '99500000-0000-0000-0000-000000000001',
    '99600000-0000-0000-0000-000000000001',
    'Synthetic Queue Profile',
    'in_review'
  ),
  (
    '99700000-0000-0000-0000-000000000002',
    '99500000-0000-0000-0000-000000000001',
    '99600000-0000-0000-0000-000000000002',
    'Synthetic Queue Profile',
    'in_review'
  ),
  (
    '99700000-0000-0000-0000-000000000003',
    '99500000-0000-0000-0000-000000000001',
    '99600000-0000-0000-0000-000000000003',
    'Synthetic Queue Profile',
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
  services,
  submitted_at
) values
  (
    '99800000-0000-0000-0000-000000000001',
    '99700000-0000-0000-0000-000000000001',
    '99500000-0000-0000-0000-000000000001',
    '99600000-0000-0000-0000-000000000001',
    1,
    'in_review',
    'Synthetic queue lease one',
    '{"business_name":"Synthetic Queue Profile"}'::jsonb,
    '[{"name":"Restoration"}]'::jsonb,
    clock_timestamp()
  ),
  (
    '99800000-0000-0000-0000-000000000002',
    '99700000-0000-0000-0000-000000000002',
    '99500000-0000-0000-0000-000000000001',
    '99600000-0000-0000-0000-000000000002',
    1,
    'in_review',
    'Synthetic queue lease two',
    '{"business_name":"Synthetic Queue Profile"}'::jsonb,
    '[{"name":"HVAC"}]'::jsonb,
    clock_timestamp()
  ),
  (
    '99800000-0000-0000-0000-000000000003',
    '99700000-0000-0000-0000-000000000003',
    '99500000-0000-0000-0000-000000000001',
    '99600000-0000-0000-0000-000000000003',
    1,
    'in_review',
    'Synthetic atomic enqueue',
    '{"business_name":"Synthetic Queue Profile"}'::jsonb,
    '[{"name":"Plumbing"}]'::jsonb,
    clock_timestamp()
  );

update public.profile_review_agent_settings
set shadow_enabled = true
where environment = 'development';

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.enqueue_profile_review_agent_run(
  '99800000-0000-0000-0000-000000000001',
  'development'
);
select public.enqueue_profile_review_agent_run(
  '99800000-0000-0000-0000-000000000002',
  'development'
);
commit;

do $$
begin
  if (
    select count(*)
    from public.profile_review_agent_runs
    where profile_revision_id in (
      '99800000-0000-0000-0000-000000000001',
      '99800000-0000-0000-0000-000000000002'
    )
      and status = 'queued'
  ) <> 2 then
    raise exception 'Concurrency fixture did not create two queued runs';
  end if;
end;
$$;

select 'CONCURRENCY_FIXTURE_OK' as result;
