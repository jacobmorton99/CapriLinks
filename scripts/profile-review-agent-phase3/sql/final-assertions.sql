\set ON_ERROR_STOP on

do $$
declare
  success_run public.profile_review_agent_runs%rowtype;
  failed_run public.profile_review_agent_runs%rowtype;
  recovered_run public.profile_review_agent_runs%rowtype;
  ambiguous_run public.profile_review_agent_runs%rowtype;
  gated_run public.profile_review_agent_runs%rowtype;
begin
  select *
    into success_run
  from public.profile_review_agent_runs
  where profile_revision_id =
    '93400000-0000-0000-0000-000000000001';
  select *
    into failed_run
  from public.profile_review_agent_runs
  where profile_revision_id =
    '93400000-0000-0000-0000-000000000003';
  select *
    into recovered_run
  from public.profile_review_agent_runs
  where profile_revision_id =
    '93400000-0000-0000-0000-000000000004';
  select *
    into ambiguous_run
  from public.profile_review_agent_runs
  where profile_revision_id =
    '93400000-0000-0000-0000-000000000005';
  select *
    into gated_run
  from public.profile_review_agent_runs
  where profile_revision_id =
    '93400000-0000-0000-0000-000000000006';

  if (
    select count(*)
    from public.profile_review_agent_runs
    where profile_revision_id::text like '93400000-%'
  ) <> 5 then
    raise exception 'Expected exactly five durable Phase 3 runs';
  end if;

  if exists (
    select 1
    from public.profile_review_agent_runs
    where profile_revision_id::text like '93400000-%'
      and (
        status not in ('succeeded', 'failed', 'cancelled')
        or lease_token is not null
        or lease_owner is not null
        or lease_expires_at is not null
      )
  ) then
    raise exception 'A synthetic Phase 3 run remained active or leased';
  end if;

  if success_run.status <> 'succeeded'
    or success_run.recommended_result <> 'human_review'
    or success_run.actual_model <> 'gpt-5.6-terra'
    or success_run.provider_response_id <> 'resp_phase3_mock_success'
    or success_run.failure_classification is not null then
    raise exception 'Synthetic successful run has an invalid terminal shape';
  end if;

  if (
    select count(*)
    from public.profile_review_agent_findings
    where run_id = success_run.id
      and source = 'deterministic'
      and severity = 'warning'
  ) <> 1 or (
    select count(*)
    from public.profile_review_agent_evidence
    where run_id = success_run.id
      and kind = 'quoted_text'
  ) <> 1 then
    raise exception 'Synthetic successful run did not persist one finding/evidence pair';
  end if;

  if failed_run.status <> 'failed'
    or failed_run.recommended_result <> 'unavailable'
    or failed_run.failure_classification <> 'provider_rate_limit'
    or failed_run.provider_http_status <> 429
    or failed_run.provider_request_started_at is null then
    raise exception 'Synthetic rate-limit run has an invalid failure shape';
  end if;

  if (
    select count(*)
    from public.profile_review_agent_failures
    where run_id = failed_run.id
      and classification = 'provider_rate_limit'
      and provider_http_status = 429
  ) <> 1 or exists (
    select 1
    from public.profile_review_agent_findings
    where run_id = failed_run.id
  ) then
    raise exception 'Synthetic rate-limit failure persisted partial findings or bad evidence';
  end if;

  if recovered_run.status <> 'cancelled'
    or recovered_run.recommended_result <> 'unavailable'
    or recovered_run.attempt_count <> 2
    or recovered_run.provider_request_started_at is not null
    or recovered_run.failure_classification is not null then
    raise exception 'Pre-provider lease recovery did not remain providerless and bounded';
  end if;

  if ambiguous_run.status <> 'failed'
    or ambiguous_run.recommended_result <> 'unavailable'
    or ambiguous_run.failure_classification <> 'ambiguous_provider_outcome'
    or ambiguous_run.provider_request_started_at is null then
    raise exception 'Post-provider lease expiration was not terminal and ambiguous';
  end if;

  if (
    select count(*)
    from public.profile_review_agent_failures
    where run_id = ambiguous_run.id
      and classification = 'ambiguous_provider_outcome'
  ) <> 1 then
    raise exception 'Ambiguous provider outcome did not create one failure record';
  end if;

  if gated_run.status <> 'cancelled'
    or gated_run.recommended_result <> 'unavailable'
    or gated_run.provider_request_started_at is not null
    or gated_run.failure_classification is not null then
    raise exception 'Database-gated run crossed the provider-start boundary';
  end if;

  if (
    select count(*)
    from public.profile_review_agent_events event_record
    join public.profile_review_agent_runs run
      on run.id = event_record.run_id
    where run.profile_revision_id::text like '93400000-%'
      and event_record.event_type = 'run.queued'
  ) <> 5 then
    raise exception 'Phase 3 lifecycle does not have five queue events';
  end if;

  if (
    select count(*)
    from public.profile_review_agent_events event_record
    join public.profile_review_agent_runs run
      on run.id = event_record.run_id
    where run.profile_revision_id::text like '93400000-%'
      and event_record.event_type = 'run.claimed'
  ) <> 6 then
    raise exception 'Phase 3 lifecycle does not have six claim events including recovery';
  end if;

  if (
    select count(*)
    from public.profile_review_agent_events event_record
    join public.profile_review_agent_runs run
      on run.id = event_record.run_id
    where run.profile_revision_id::text like '93400000-%'
      and event_record.event_type = 'run.started'
  ) <> 3 then
    raise exception 'Phase 3 lifecycle has an unexpected provider-start event count';
  end if;

  if (
    select count(*)
    from public.profile_review_agent_events event_record
    join public.profile_review_agent_runs run
      on run.id = event_record.run_id
    where run.profile_revision_id::text like '93400000-%'
      and event_record.event_type = 'run.succeeded'
  ) <> 1 or (
    select count(*)
    from public.profile_review_agent_events event_record
    join public.profile_review_agent_runs run
      on run.id = event_record.run_id
    where run.profile_revision_id::text like '93400000-%'
      and event_record.event_type = 'run.failed'
  ) <> 2 or (
    select count(*)
    from public.profile_review_agent_events event_record
    join public.profile_review_agent_runs run
      on run.id = event_record.run_id
    where run.profile_revision_id::text like '93400000-%'
      and event_record.event_type = 'run.cancelled'
  ) <> 2 then
    raise exception 'Phase 3 terminal event counts are invalid';
  end if;

  if (
    select count(*)
    from public.profile_review_agent_events
    where run_id = success_run.id
      and actor_user_id =
        '93000000-0000-0000-0000-000000000001'
      and actor_platform_role = 'platform_admin'
      and event_type in ('run.viewed', 'findings.viewed')
  ) <> 2 then
    raise exception 'Stale manager read did not append both access events';
  end if;

  if exists (
    select 1
    from public.profile_review_agent_settings
    where shadow_enabled
  ) then
    raise exception 'A Profile Review Agent database gate remained enabled';
  end if;

  if exists (
    select 1
    from public.business_ai_profile_revisions
    where ai_prescreen is not null
  ) then
    raise exception 'Phase 3 wrote the legacy ai_prescreen compatibility column';
  end if;

  if exists (
    select 1
    from public.billing_plans
    where package = 'ai_business_operations'
      and is_active
  ) then
    raise exception 'Phase 3 activated the Pro catalog';
  end if;

  if has_function_privilege(
    'authenticated',
    'public.request_profile_review_agent_rerun(uuid,uuid,text)',
    'EXECUTE'
  ) then
    raise exception 'Exact 72-migration baseline unexpectedly exposes manual rerun';
  end if;

  if exists (
    select 1
    from pg_trigger trigger_record
    where not trigger_record.tgisinternal
      and (
        pg_get_triggerdef(trigger_record.oid) ilike '%http%'
        or pg_get_triggerdef(trigger_record.oid) ilike '%net.%'
        or pg_get_triggerdef(trigger_record.oid) ilike '%openai%'
        or pg_get_triggerdef(trigger_record.oid) ilike '%anthropic%'
      )
      and trigger_record.tgname ilike '%profile%review%'
  ) then
    raise exception 'Phase 3 installed a Profile Review Agent network trigger';
  end if;
end;
$$;

select jsonb_build_object(
  'migration_count', (
    select count(*)
    from supabase_migrations.schema_migrations
  ),
  'synthetic_runs', (
    select count(*)
    from public.profile_review_agent_runs
    where profile_revision_id::text like '93400000-%'
  ),
  'succeeded', (
    select count(*)
    from public.profile_review_agent_runs
    where profile_revision_id::text like '93400000-%'
      and status = 'succeeded'
  ),
  'failed', (
    select count(*)
    from public.profile_review_agent_runs
    where profile_revision_id::text like '93400000-%'
      and status = 'failed'
  ),
  'cancelled', (
    select count(*)
    from public.profile_review_agent_runs
    where profile_revision_id::text like '93400000-%'
      and status = 'cancelled'
  ),
  'enabled_database_gates', (
    select count(*)
    from public.profile_review_agent_settings
    where shadow_enabled
  ),
  'provider_calls', 0,
  'active_pro_rows', (
    select count(*)
    from public.billing_plans
    where package = 'ai_business_operations'
      and is_active
  )
)::text;

select 'PHASE3_FINAL_ASSERTIONS_OK' as result;
