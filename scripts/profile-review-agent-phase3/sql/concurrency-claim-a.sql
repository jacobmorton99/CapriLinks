\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

begin;
set local application_name = 'phase3-concurrency-claim-a';
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

with claimed as (
  select value
  from public.claim_profile_review_agent_runs(
    'development',
    'phase3-worker-a',
    1,
    180
  ) as claimed_row(value)
),
stored_run as (
  insert into phase3_rehearsal.state (key, value)
  select
    'claimed_run:' || (value ->> 'profile_revision_id'),
    value ->> 'run_id'
  from claimed
  on conflict (key) do update
  set value = excluded.value
  returning key
)
insert into phase3_rehearsal.state (key, value)
select
  'lease:' || (value ->> 'profile_revision_id'),
  value ->> 'lease_token'
from claimed
on conflict (key) do update
set value = excluded.value;

select pg_sleep(8);
commit;
