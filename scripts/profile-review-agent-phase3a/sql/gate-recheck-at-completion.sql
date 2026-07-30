\set ON_ERROR_STOP on

-- Acquire the provider-dispatch fence for the gate-recheck run.
begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
insert into phase3a_rehearsal.state(key, value)
select 'dispatch:a3a40000-0000-0000-0000-000000000004',
  public.acquire_profile_review_agent_provider_fence(
    (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000004'),
    (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000004')
  )::text;
commit;

do $$
begin
  if (select value from phase3a_rehearsal.state where key = 'dispatch:a3a40000-0000-0000-0000-000000000004') is null then
    raise exception 'Fence acquisition for the gate-recheck run unexpectedly returned no token';
  end if;
end;
$$;

-- Close the database gate, then attempt guarded completion. It must fail and
-- leave the run unchanged (no findings/evidence, still running).
update public.profile_review_agent_settings
set shadow_enabled = false
where environment = 'development';

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
do $$
begin
  begin
    perform public.complete_profile_review_agent_run_guarded(
      (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000004'),
      (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000004'),
      (select value::uuid from phase3a_rehearsal.state where key = 'dispatch:a3a40000-0000-0000-0000-000000000004'),
      'gpt-5.6-terra',
      'resp_phase3a_should_not_persist',
      'This result must never be persisted.',
      false,
      '[]'::jsonb,
      '{"assessment_summary":"This result must never be persisted.","finding_limit_reached":false,"findings":[]}'::jsonb
    );
    raise exception 'Guarded completion unexpectedly succeeded with the database gate closed';
  exception
    when sqlstate '55000' then
      if sqlerrm <> 'Profile Review Agent persistence shadow gate is disabled' then
        raise;
      end if;
  end;
end;
$$;
commit;

do $$
declare
  run_row public.profile_review_agent_runs%rowtype;
begin
  select * into run_row
  from public.profile_review_agent_runs
  where profile_revision_id = 'a3a40000-0000-0000-0000-000000000004';

  if run_row.status <> 'running'
    or run_row.actual_model is not null
    or run_row.provider_response_id is not null then
    raise exception 'Gate-closed completion attempt left the run in an unexpected state';
  end if;

  if exists (
    select 1 from public.profile_review_agent_findings where run_id = run_row.id
  ) then
    raise exception 'Gate-closed completion attempt persisted findings despite failing';
  end if;
end;
$$;

-- Reopen the gate and confirm the SAME dispatch token can still complete the
-- run successfully once the gate is open again.
update public.profile_review_agent_settings
set shadow_enabled = true
where environment = 'development';

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.complete_profile_review_agent_run_guarded(
  (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000004'),
  (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000004'),
  (select value::uuid from phase3a_rehearsal.state where key = 'dispatch:a3a40000-0000-0000-0000-000000000004'),
  'gpt-5.6-terra',
  'resp_phase3a_gate_recheck_success',
  'Synthetic validated output contained no model-only findings.',
  false,
  '[]'::jsonb,
  '{"assessment_summary":"Synthetic validated output contained no model-only findings.","finding_limit_reached":false,"findings":[]}'::jsonb
);
commit;

do $$
declare
  run_row public.profile_review_agent_runs%rowtype;
begin
  select * into run_row
  from public.profile_review_agent_runs
  where profile_revision_id = 'a3a40000-0000-0000-0000-000000000004';

  if run_row.status <> 'succeeded'
    or run_row.actual_model <> 'gpt-5.6-terra'
    or run_row.provider_response_id <> 'resp_phase3a_gate_recheck_success' then
    raise exception 'Reopened-gate completion did not persist the expected terminal success state';
  end if;
end;
$$;

select 'PHASE3A_GATE_RECHECK_OK' as result;
