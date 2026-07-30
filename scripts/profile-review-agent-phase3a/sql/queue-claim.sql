\set ON_ERROR_STOP on

-- Enqueue the six pre-submitted revisions (gate is already open from the
-- submit+enqueue scenario) and claim all six in one batch. The lease uses a
-- long rehearsal-only duration (not a production value) because the
-- remaining Phase 3A scenarios run many sequential docker-exec round trips
-- against these same claimed rows before cleanup.
begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

insert into phase3a_rehearsal.state (key, value)
select
  'run:' || revision_id::text,
  public.enqueue_profile_review_agent_run(revision_id, 'development')::text
from unnest(array[
  'a3a40000-0000-0000-0000-000000000004'::uuid,
  'a3a40000-0000-0000-0000-000000000005'::uuid,
  'a3a40000-0000-0000-0000-000000000006'::uuid,
  'a3a40000-0000-0000-0000-000000000007'::uuid,
  'a3a40000-0000-0000-0000-000000000008'::uuid,
  'a3a40000-0000-0000-0000-000000000009'::uuid
]) revision_id;

with claimed as materialized (
  select value
  from public.claim_profile_review_agent_runs('development', 'phase3a-worker', 25, 900)
    as claimed_row(value)
),
stored as (
  insert into phase3a_rehearsal.state (key, value)
  select 'claimed_run:' || (value ->> 'profile_revision_id'), value ->> 'run_id'
  from claimed
  returning key
)
insert into phase3a_rehearsal.state (key, value)
select 'lease:' || (value ->> 'profile_revision_id'), value ->> 'lease_token'
from claimed;

commit;

do $$
begin
  if (
    select count(*) from public.profile_review_agent_runs
    where profile_revision_id in (
      'a3a40000-0000-0000-0000-000000000004',
      'a3a40000-0000-0000-0000-000000000005',
      'a3a40000-0000-0000-0000-000000000006',
      'a3a40000-0000-0000-0000-000000000007',
      'a3a40000-0000-0000-0000-000000000008',
      'a3a40000-0000-0000-0000-000000000009'
    )
    and status = 'running'
    and lease_token is not null
  ) <> 6 then
    raise exception 'Expected all six Phase 3A revisions claimed and running';
  end if;
end;
$$;

-- Record deterministic input for each claimed run (required before the
-- provider-dispatch fence will accept an acquisition attempt).
begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

select public.record_profile_review_agent_input(
  (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000004'),
  (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000004'),
  public.load_profile_review_agent_claimed_source(
    (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000004'),
    (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000004')
  ),
  '{"input_schema_version":"caprilinks.profile_review.model_input.v1","verticals":["restoration"],"profile_fields":[],"deterministic_findings":[]}'::jsonb
);
select public.record_profile_review_agent_input(
  (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000005'),
  (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000005'),
  public.load_profile_review_agent_claimed_source(
    (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000005'),
    (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000005')
  ),
  '{"input_schema_version":"caprilinks.profile_review.model_input.v1","verticals":["restoration"],"profile_fields":[],"deterministic_findings":[]}'::jsonb
);
select public.record_profile_review_agent_input(
  (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000006'),
  (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000006'),
  public.load_profile_review_agent_claimed_source(
    (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000006'),
    (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000006')
  ),
  '{"input_schema_version":"caprilinks.profile_review.model_input.v1","verticals":["restoration"],"profile_fields":[],"deterministic_findings":[]}'::jsonb
);
-- run 7 deliberately left non-terminal/running (no input recorded, no fence).
select public.record_profile_review_agent_input(
  (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000008'),
  (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000008'),
  public.load_profile_review_agent_claimed_source(
    (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000008'),
    (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000008')
  ),
  '{"input_schema_version":"caprilinks.profile_review.model_input.v1","verticals":["restoration"],"profile_fields":[],"deterministic_findings":[]}'::jsonb
);
select public.record_profile_review_agent_input(
  (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000009'),
  (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000009'),
  public.load_profile_review_agent_claimed_source(
    (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000009'),
    (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000009')
  ),
  '{"input_schema_version":"caprilinks.profile_review.model_input.v1","verticals":["restoration"],"profile_fields":[],"deterministic_findings":[]}'::jsonb
);
commit;

select 'PHASE3A_QUEUE_CLAIM_OK' as result;
