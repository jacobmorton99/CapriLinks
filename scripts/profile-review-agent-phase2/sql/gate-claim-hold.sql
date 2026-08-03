\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

begin;
set local application_name = 'phase2-gate-claim-hold';
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select value
from public.claim_profile_review_agent_runs(
  'development',
  'phase2-gate-lock-worker',
  1,
  120
) as claimed(value)
where claimed.value ->> 'profile_revision_id' =
  '99800000-0000-0000-0000-000000000003';
select pg_sleep(6);
commit;
