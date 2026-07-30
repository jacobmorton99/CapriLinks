\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

begin;
set local application_name = 'phase2-concurrency-claim-a';
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select value
from public.claim_profile_review_agent_runs(
  'development',
  'phase2-concurrency-worker-a',
  1,
  120
) as claimed(value);
select pg_sleep(8);
commit;
