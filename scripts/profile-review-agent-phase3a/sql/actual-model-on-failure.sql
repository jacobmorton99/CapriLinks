\set ON_ERROR_STOP on

-- Pre-dispatch failure attempting to smuggle a provider identity must be
-- rejected, and must not mutate the run.
begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
do $$
begin
  begin
    perform public.fail_profile_review_agent_run_with_identity(
      (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000009'),
      (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000009'),
      null,
      'provider_network',
      'Synthetic pre-dispatch failure smuggling a model identity.',
      null,
      '{}'::jsonb,
      'gpt-5.6-terra',
      null, null, null, null, null, null, null
    );
    raise exception 'Pre-dispatch failure unexpectedly accepted a provider identity';
  exception
    when sqlstate '22023' then null;
  end;
end;
$$;
commit;

do $$
begin
  if (
    select status from public.profile_review_agent_runs
    where profile_revision_id = 'a3a40000-0000-0000-0000-000000000009'
  ) <> 'running' then
    raise exception 'Rejected pre-dispatch failure attempt mutated the run status';
  end if;
end;
$$;

-- Acquire the provider-dispatch fence.
begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
insert into phase3a_rehearsal.state(key, value)
select 'dispatch:a3a40000-0000-0000-0000-000000000009',
  public.acquire_profile_review_agent_provider_fence(
    (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000009'),
    (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000009')
  )::text;
commit;

-- Post-dispatch failure with a malformed model identifier must be rejected.
begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
do $$
begin
  begin
    perform public.fail_profile_review_agent_run_with_identity(
      (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000009'),
      (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000009'),
      (select value::uuid from phase3a_rehearsal.state where key = 'dispatch:a3a40000-0000-0000-0000-000000000009'),
      'provider_http_5xx',
      'Synthetic failure with a malformed returned model.',
      502,
      '{}'::jsonb,
      'bad model!',
      null, null, null, null, null, null
    );
    raise exception 'Malformed returned-model identifier was unexpectedly accepted';
  exception
    when sqlstate '22023' then null;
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
  where profile_revision_id = 'a3a40000-0000-0000-0000-000000000009';
  if run_row.status <> 'running' or run_row.actual_model is not null then
    raise exception 'Rejected malformed-model failure attempt mutated the run';
  end if;
end;
$$;

-- A valid post-dispatch failure must persist the actual model, provider
-- response identifier, and usage even though the run terminates as failed.
begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.fail_profile_review_agent_run_with_identity(
  (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000009'),
  (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000009'),
  (select value::uuid from phase3a_rehearsal.state where key = 'dispatch:a3a40000-0000-0000-0000-000000000009'),
  'output_schema_invalid',
  'Synthetic post-dispatch failure retaining provider identity.',
  200,
  '{"stage":"provider_response","code":"output_schema_invalid","retryable":false}'::jsonb,
  'gpt-5.6-terra',
  'resp_phase3a_failure_identity',
  120, 0, 40, 10, 170, 25
);
commit;

do $$
declare
  run_row public.profile_review_agent_runs%rowtype;
begin
  select * into run_row
  from public.profile_review_agent_runs
  where profile_revision_id = 'a3a40000-0000-0000-0000-000000000009';

  if run_row.status <> 'failed'
    or run_row.actual_model <> 'gpt-5.6-terra'
    or run_row.provider_response_id <> 'resp_phase3a_failure_identity'
    or run_row.input_tokens <> 120
    or run_row.output_tokens <> 40
    or run_row.total_tokens <> 170
    or run_row.failure_classification <> 'output_schema_invalid'
    or run_row.provider_http_status <> 200 then
    raise exception 'Valid post-dispatch failure did not persist the expected provider identity/usage';
  end if;

  if (
    select count(*) from public.profile_review_agent_failures
    where run_id = run_row.id and classification = 'output_schema_invalid'
  ) <> 1 then
    raise exception 'Valid post-dispatch failure did not record exactly one failure row';
  end if;
end;
$$;

select 'PHASE3A_ACTUAL_MODEL_FAILURE_OK' as result;
