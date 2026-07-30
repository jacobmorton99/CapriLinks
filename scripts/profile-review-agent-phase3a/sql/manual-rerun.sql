\set ON_ERROR_STOP on

-- Bring run 6 (rerun parent) to a terminal 'succeeded' state.
begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
insert into phase3a_rehearsal.state(key, value)
select 'dispatch:a3a40000-0000-0000-0000-000000000006',
  public.acquire_profile_review_agent_provider_fence(
    (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000006'),
    (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000006')
  )::text;
select public.complete_profile_review_agent_run_guarded(
  (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000006'),
  (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000006'),
  (select value::uuid from phase3a_rehearsal.state where key = 'dispatch:a3a40000-0000-0000-0000-000000000006'),
  'gpt-5.6-terra',
  'resp_phase3a_rerun_parent',
  'Synthetic terminal parent for the manual rerun proof.',
  false,
  '[]'::jsonb,
  '{"assessment_summary":"Synthetic terminal parent for the manual rerun proof.","finding_limit_reached":false,"findings":[]}'::jsonb
);
commit;

-- Reachability: the exact 72-migration baseline had no execute grant on this
-- function for 'authenticated'; migration 007 must add it.
do $$
begin
  if not has_function_privilege(
    'authenticated',
    'public.request_profile_review_agent_rerun(uuid,uuid,text)',
    'EXECUTE'
  ) then
    raise exception 'Manual rerun remains unreachable for authenticated after migration 007';
  end if;
end;
$$;

-- A platform_admin actor (has profile_review_agent_manage via role) can
-- request a rerun of the now-terminal parent run.
begin;
set local role authenticated;
set local search_path = public, extensions, phase3a_rehearsal, pg_catalog;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'a3a00000-0000-0000-0000-000000000001', true);

insert into phase3a_rehearsal.state(key, value)
select 'manual_rerun_run_id', public.request_profile_review_agent_rerun(
  (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000006'),
  'a3a50000-0000-0000-0000-000000000001',
  'Phase 3A authorized manual rerun proof.'
)::text;
commit;

do $$
declare
  rerun_row public.profile_review_agent_runs%rowtype;
begin
  select * into rerun_row
  from public.profile_review_agent_runs
  where id = (select value::uuid from phase3a_rehearsal.state where key = 'manual_rerun_run_id');

  if rerun_row.id is null
    or rerun_row.trigger_kind <> 'manual'
    or rerun_row.status <> 'queued'
    or rerun_row.retry_of_run_id <> (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000006')
    or rerun_row.requested_by_user_id <> 'a3a00000-0000-0000-0000-000000000001' then
    raise exception 'Authorized manual rerun did not create the expected queued run';
  end if;
end;
$$;

-- A customer/owner actor (no platform role, no capability) must be denied.
begin;
set local role authenticated;
set local search_path = public, extensions, phase3a_rehearsal, pg_catalog;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'a3a00000-0000-0000-0000-000000000002', true);
do $$
begin
  begin
    perform public.request_profile_review_agent_rerun(
      (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000006'),
      'a3a50000-0000-0000-0000-000000000002',
      'Unauthorized rerun attempt.'
    );
    raise exception 'An actor without profile_review_agent_manage was allowed to request a rerun';
  exception
    when sqlstate '42501' then
      if sqlerrm <> 'Profile Review Agent resource unavailable' then
        raise;
      end if;
  end;
end;
$$;
commit;

-- A rerun against a non-terminal parent (run 7 is still running) must be
-- rejected by the terminal-parent trigger, regardless of capability.
begin;
set local role authenticated;
set local search_path = public, extensions, phase3a_rehearsal, pg_catalog;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'a3a00000-0000-0000-0000-000000000001', true);
do $$
begin
  begin
    perform public.request_profile_review_agent_rerun(
      (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000007'),
      'a3a50000-0000-0000-0000-000000000003',
      'Non-terminal parent rerun attempt.'
    );
    raise exception 'A rerun against a non-terminal parent was unexpectedly accepted';
  exception
    when sqlstate '55000' then
      if sqlerrm <> 'Profile Review Agent rerun parent is not terminal' then
        raise;
      end if;
  end;
end;
$$;
commit;

select 'PHASE3A_MANUAL_RERUN_OK' as result;
