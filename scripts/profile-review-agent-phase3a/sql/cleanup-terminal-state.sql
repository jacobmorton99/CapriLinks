\set ON_ERROR_STOP on

-- Bring every remaining Phase 3A synthetic run to a terminal state, except
-- the two deliberately non-terminal fixtures: run 7 (proves the terminal-
-- parent rerun guard) and the queued manual rerun of run 6 (proves the
-- authorized rerun request itself reaches the durable queue). Run/lease
-- identifiers are read here as the unrestricted migration-owning role
-- (bypassing the intentional RLS lockdown that blocks direct table access
-- for every application role) and captured client-side with \gset, since
-- revisions 1 and 3 were enqueued through the atomic submit+enqueue path and
-- their run ids were never recorded under a 'run:<revision>' scratch key.

select id as run1_id, lease_token as run1_lease
from public.profile_review_agent_runs
where profile_revision_id = 'a3a40000-0000-0000-0000-000000000001' and status = 'running' \gset

select id as run3_id, lease_token as run3_lease
from public.profile_review_agent_runs
where profile_revision_id = 'a3a40000-0000-0000-0000-000000000003' and status = 'running' \gset

select id as run5_id, lease_token as run5_lease
from public.profile_review_agent_runs
where profile_revision_id = 'a3a40000-0000-0000-0000-000000000005' and status = 'running' \gset

select id as run8_id, lease_token as run8_lease
from public.profile_review_agent_runs
where profile_revision_id = 'a3a40000-0000-0000-0000-000000000008' and status = 'running' \gset

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

select public.cancel_profile_review_agent_run(:'run1_id', :'run1_lease', 'operator_cancelled');
select public.cancel_profile_review_agent_run(:'run3_id', :'run3_lease', 'operator_cancelled');
select public.cancel_profile_review_agent_run(:'run5_id', :'run5_lease', 'operator_cancelled');

-- Run 8 already holds an acquired dispatch token from the concurrency race
-- (session A's token, stored as 'fence_a'); finish it with a normal guarded
-- completion so no run is left holding a live fence.
select public.complete_profile_review_agent_run_guarded(
  :'run8_id', :'run8_lease',
  (select value::uuid from phase3a_rehearsal.state where key = 'fence_a'),
  'gpt-5.6-terra',
  'resp_phase3a_fence_race_success',
  'Synthetic validated output contained no model-only findings.',
  false,
  '[]'::jsonb,
  '{"assessment_summary":"Synthetic validated output contained no model-only findings.","finding_limit_reached":false,"findings":[]}'::jsonb
);
commit;

do $$
begin
  if exists (
    select 1 from public.profile_review_agent_runs
    where profile_revision_id in (
      'a3a40000-0000-0000-0000-000000000001',
      'a3a40000-0000-0000-0000-000000000003',
      'a3a40000-0000-0000-0000-000000000005',
      'a3a40000-0000-0000-0000-000000000008'
    )
    and status not in ('succeeded', 'failed', 'cancelled')
  ) then
    raise exception 'Phase 3A cleanup did not reach a terminal state for every targeted run';
  end if;
end;
$$;

select 'PHASE3A_CLEANUP_OK' as result;
