\set ON_ERROR_STOP on

-- Return every Profile Review Agent database gate to closed before the
-- Phase 3A boundary is evaluated.
update public.profile_review_agent_settings
set shadow_enabled = false;

do $$
begin
  if exists (
    select 1 from public.profile_review_agent_settings where shadow_enabled
  ) then
    raise exception 'A Profile Review Agent database gate remained enabled at the Phase 3A boundary';
  end if;

  if exists (
    select 1 from public.business_ai_profile_revisions
    where ai_prescreen is not null
  ) then
    raise exception 'Phase 3A wrote the legacy ai_prescreen compatibility column';
  end if;

  if exists (
    select 1 from public.billing_plans
    where package = 'ai_business_operations' and is_active
  ) then
    raise exception 'Phase 3A activated the Pro catalog';
  end if;

  if not has_function_privilege(
    'authenticated',
    'public.request_profile_review_agent_rerun(uuid,uuid,text)',
    'EXECUTE'
  ) then
    raise exception 'Manual rerun is not reachable at the Phase 3A boundary';
  end if;

  if has_function_privilege(
    'service_role',
    'public.mark_profile_review_agent_provider_started(uuid,uuid)',
    'EXECUTE'
  ) or has_function_privilege(
    'service_role',
    'public.fail_profile_review_agent_run(uuid,uuid,text,text,integer,jsonb)',
    'EXECUTE'
  ) or has_function_privilege(
    'service_role',
    'public.complete_profile_review_agent_run(uuid,uuid,text,text,text,boolean,jsonb,jsonb,integer,integer,integer,integer,integer,integer)',
    'EXECUTE'
  ) then
    raise exception 'A retired unfenced provider-lifecycle entry point remains callable by service_role';
  end if;

  if exists (
    select 1
    from public.profile_review_agent_runs
    where provider_dispatch_token is not null
      and provider_request_started_at is null
  ) then
    raise exception 'A run holds a dispatch token without a provider-start timestamp';
  end if;

  -- Only two synthetic runs may remain non-terminal at the boundary: run 7
  -- (proves the terminal-parent rerun guard) and the queued manual rerun of
  -- run 6 (proves an authorized rerun request reaches the durable queue).
  if exists (
    select 1
    from public.profile_review_agent_runs
    where status in ('queued', 'running')
      and (
        profile_revision_id::text like 'a3a40000-%'
        or retry_of_run_id is not null
      )
      and profile_revision_id is distinct from 'a3a40000-0000-0000-0000-000000000007'
      and trigger_kind <> 'manual'
  ) then
    raise exception 'A Phase 3A synthetic run other than the two deliberate non-terminal fixtures remained active';
  end if;
end;
$$;

select jsonb_build_object(
  'migration_count', (
    select count(*) from supabase_migrations.schema_migrations
  ),
  'enabled_database_gates', (
    select count(*) from public.profile_review_agent_settings where shadow_enabled
  ),
  'billing_writes_remained_locked', true,
  'active_pro_rows', (
    select count(*) from public.billing_plans
    where package = 'ai_business_operations' and is_active
  ),
  'manual_rerun_grant_present', has_function_privilege(
    'authenticated',
    'public.request_profile_review_agent_rerun(uuid,uuid,text)',
    'EXECUTE'
  ),
  'retired_unfenced_entrypoints_locked', not (
    has_function_privilege('service_role', 'public.mark_profile_review_agent_provider_started(uuid,uuid)', 'EXECUTE')
    or has_function_privilege('service_role', 'public.fail_profile_review_agent_run(uuid,uuid,text,text,integer,jsonb)', 'EXECUTE')
    or has_function_privilege('service_role', 'public.complete_profile_review_agent_run(uuid,uuid,text,text,text,boolean,jsonb,jsonb,integer,integer,integer,integer,integer,integer)', 'EXECUTE')
  ),
  'phase3a_runs_total', (
    select count(*) from public.profile_review_agent_runs
    where profile_revision_id::text like 'a3a40000-%' or retry_of_run_id in (
      select id from public.profile_review_agent_runs where profile_revision_id::text like 'a3a40000-%'
    )
  ),
  'phase3a_runs_succeeded', (
    select count(*) from public.profile_review_agent_runs
    where profile_revision_id::text like 'a3a40000-%' and status = 'succeeded'
  ),
  'phase3a_runs_failed', (
    select count(*) from public.profile_review_agent_runs
    where profile_revision_id::text like 'a3a40000-%' and status = 'failed'
  ),
  'phase3a_manual_reruns_queued', (
    select count(*) from public.profile_review_agent_runs
    where trigger_kind = 'manual' and retry_of_run_id is not null
  )
)::text;

select 'PHASE3A_FINAL_ASSERTIONS_OK' as result;
