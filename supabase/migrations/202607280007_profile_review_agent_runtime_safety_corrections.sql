-- Phase 3A corrective runtime hardening.
--
-- This migration is intentionally forward-only and data preserving. It does
-- not enable a shadow gate, create a run, schedule work, or contact a provider.

do $$
begin
  if exists (
    select 1
    from public.profile_review_agent_settings
    where shadow_enabled
  ) then
    raise exception using
      errcode = '55000',
      message =
        'Phase 3A requires every Profile Review Agent database gate to be closed';
  end if;

  if exists (
    select 1
    from public.profile_review_agent_runs
    where status in ('queued', 'running')
  ) then
    raise exception using
      errcode = '55000',
      message =
        'Phase 3A requires an empty Profile Review Agent durable queue';
  end if;
end;
$$;

alter table public.profile_review_agent_runs
  add column provider_dispatch_token uuid;

alter table public.profile_review_agent_runs
  add constraint profile_review_agent_runs_dispatch_fence_check check (
    provider_dispatch_token is null
    or provider_request_started_at is not null
  ) not valid;

alter table public.profile_review_agent_runs
  validate constraint profile_review_agent_runs_dispatch_fence_check;

create or replace function public.protect_profile_review_agent_run_history()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  old_fixed jsonb;
  new_fixed jsonb;
begin
  if tg_op = 'DELETE' then
    if current_setting(
      'caprilinks.profile_review_agent_audit_purge',
      true
    ) = 'on'
      and old.status in ('succeeded', 'failed', 'cancelled')
      and old.audit_expires_at is not null
      and old.audit_expires_at <= clock_timestamp() then
      return old;
    end if;
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent run history is immutable';
  end if;

  old_fixed := to_jsonb(old) - array[
    'status',
    'started_at',
    'lease_token',
    'lease_owner',
    'leased_at',
    'lease_expires_at',
    'attempt_count',
    'provider_request_started_at',
    'provider_dispatch_token',
    'completed_at',
    'detail_expires_at',
    'audit_expires_at',
    'details_purged_at',
    'recommended_result',
    'finding_limit_reached',
    'actual_model',
    'provider_response_id',
    'input_tokens',
    'cached_input_tokens',
    'output_tokens',
    'reasoning_tokens',
    'total_tokens',
    'duration_ms',
    'failure_classification',
    'provider_http_status',
    'updated_at'
  ];
  new_fixed := to_jsonb(new) - array[
    'status',
    'started_at',
    'lease_token',
    'lease_owner',
    'leased_at',
    'lease_expires_at',
    'attempt_count',
    'provider_request_started_at',
    'provider_dispatch_token',
    'completed_at',
    'detail_expires_at',
    'audit_expires_at',
    'details_purged_at',
    'recommended_result',
    'finding_limit_reached',
    'actual_model',
    'provider_response_id',
    'input_tokens',
    'cached_input_tokens',
    'output_tokens',
    'reasoning_tokens',
    'total_tokens',
    'duration_ms',
    'failure_classification',
    'provider_http_status',
    'updated_at'
  ];

  if old_fixed is distinct from new_fixed then
    raise exception using
      errcode = '55000',
      message =
        'Profile Review Agent run identity and configuration are immutable';
  end if;

  if old.provider_request_started_at is not null
    and new.provider_request_started_at
      is distinct from old.provider_request_started_at then
    raise exception using
      errcode = '55000',
      message = 'Provider request start evidence is immutable';
  end if;

  if old.provider_dispatch_token is not null
    and new.provider_dispatch_token
      is distinct from old.provider_dispatch_token then
    raise exception using
      errcode = '55000',
      message = 'Provider dispatch fence is immutable';
  end if;

  if new.attempt_count < old.attempt_count then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent attempt count cannot decrease';
  end if;

  if old.status in ('succeeded', 'failed', 'cancelled') then
    if old.details_purged_at is null
      and new.details_purged_at is not null
      and new.status = old.status
      and (
        to_jsonb(new) - array['details_purged_at', 'updated_at']
      ) = (
        to_jsonb(old) - array['details_purged_at', 'updated_at']
      ) then
      return new;
    end if;
    raise exception using
      errcode = '55000',
      message = 'Terminal Profile Review Agent runs are immutable';
  end if;

  if old.status = 'queued'
    and new.status not in ('running', 'failed', 'cancelled') then
    raise exception using
      errcode = '55000',
      message = 'Invalid Profile Review Agent run transition';
  end if;

  if old.status = 'running'
    and new.status not in ('running', 'succeeded', 'failed', 'cancelled') then
    raise exception using
      errcode = '55000',
      message = 'Invalid Profile Review Agent run transition';
  end if;

  return new;
end;
$$;

create or replace function public.profile_review_agent_input_material_jsonb(
  target_revision_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select public.profile_review_agent_normalize_jsonb(
    jsonb_build_object(
      'business_name',
        revision.business_information ->> 'business_name',
      'primary_goal', revision.primary_goal,
      'greeting', revision.greeting,
      'business_information', revision.business_information,
      'hours', revision.hours,
      'services', revision.services,
      'service_areas', revision.service_areas,
      'faqs', revision.faqs,
      'policies', revision.policies,
      'staff_directory', revision.staff_directory,
      'communication_rules', revision.communication_rules,
      'escalation_rules', revision.escalation_rules,
      'lead_qualification_rules', revision.lead_qualification_rules,
      'workflow_rules', revision.workflow_rules,
      'scheduling_rules', revision.scheduling_rules,
      'crm_rules', revision.crm_rules,
      'knowledge_sources', revision.knowledge_sources
    )
  )
  from public.business_ai_profile_revisions revision
  join public.business_ai_profiles profile
    on profile.id = revision.business_ai_profile_id
   and profile.organization_id = revision.organization_id
   and profile.location_id = revision.location_id
  where revision.id = target_revision_id;
$$;

revoke all on function public.profile_review_agent_input_material_jsonb(uuid)
  from public, anon, authenticated, service_role;

create or replace function public.profile_review_agent_enqueue_internal(
  target_revision_id uuid,
  target_environment public.feature_flag_environment
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth, extensions
as $$
declare
  setting public.profile_review_agent_settings%rowtype;
  revision_record record;
  canonical_input text;
  input_hash text;
  configuration_hash text;
  review_key text;
  automatic_key text;
  created_run_id uuid;
  inserted_run boolean := false;
begin
  select *
    into setting
  from public.profile_review_agent_settings candidate
  where candidate.environment = target_environment
  for share;

  if setting.environment is null or setting.shadow_enabled is not true then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent shadow gate is disabled';
  end if;

  select
    revision.id,
    revision.business_ai_profile_id,
    revision.organization_id,
    revision.location_id,
    revision.version_number,
    revision.status,
    revision.submitted_at
    into revision_record
  from public.business_ai_profile_revisions revision
  join public.business_ai_profiles profile
    on profile.id = revision.business_ai_profile_id
   and profile.organization_id = revision.organization_id
   and profile.location_id = revision.location_id
  where revision.id = target_revision_id
  for share of revision, profile;

  if revision_record.id is null then
    raise exception using
      errcode = 'P0002',
      message = 'Profile Review Agent resource unavailable';
  end if;

  if revision_record.status = 'draft'
    or revision_record.submitted_at is null then
    raise exception using
      errcode = '55000',
      message = 'Profile revision is not formally submitted';
  end if;

  canonical_input :=
    public.profile_review_agent_input_canonical_json(target_revision_id);
  if canonical_input is null then
    raise exception using
      errcode = '23503',
      message = 'Profile Review Agent tenant integrity check failed';
  end if;
  if octet_length(canonical_input) > 131072 then
    raise exception using
      errcode = '22001',
      message = 'Profile Review Agent input exceeds the approved limit';
  end if;

  input_hash := encode(
    extensions.digest(convert_to(canonical_input, 'UTF8'), 'sha256'),
    'hex'
  );
  configuration_hash :=
    public.compute_profile_review_agent_configuration_sha256(
      setting.provider,
      setting.requested_model,
      setting.reasoning_effort,
      setting.max_output_tokens,
      setting.store_enabled,
      setting.tools_enabled,
      setting.automatic_fallback_enabled,
      setting.prompt_version,
      setting.input_schema_version,
      setting.output_schema_version,
      setting.rules_version
    );
  review_key := public.compute_profile_review_agent_base_review_key(
    revision_record.id,
    input_hash,
    setting.prompt_version,
    setting.input_schema_version,
    setting.output_schema_version,
    setting.rules_version,
    configuration_hash
  );
  automatic_key := encode(
    extensions.digest(
      convert_to('automatic:' || review_key, 'UTF8'),
      'sha256'
    ),
    'hex'
  );

  insert into public.profile_review_agent_runs (
    environment,
    organization_id,
    location_id,
    business_ai_profile_id,
    profile_revision_id,
    revision_version,
    trigger_kind,
    status,
    input_snapshot_sha256,
    configuration_fingerprint,
    base_review_key,
    idempotency_key,
    provider,
    requested_model,
    reasoning_effort,
    max_output_tokens,
    store_enabled,
    tools_enabled,
    automatic_fallback_enabled,
    contract_version,
    prompt_version,
    input_schema_version,
    output_schema_version,
    rules_version,
    policy_version,
    detail_retention_days,
    audit_retention_days
  ) values (
    setting.environment,
    revision_record.organization_id,
    revision_record.location_id,
    revision_record.business_ai_profile_id,
    revision_record.id,
    revision_record.version_number,
    'automatic',
    'queued',
    input_hash,
    configuration_hash,
    review_key,
    automatic_key,
    setting.provider,
    setting.requested_model,
    setting.reasoning_effort,
    setting.max_output_tokens,
    setting.store_enabled,
    setting.tools_enabled,
    setting.automatic_fallback_enabled,
    setting.contract_version,
    setting.prompt_version,
    setting.input_schema_version,
    setting.output_schema_version,
    setting.rules_version,
    setting.policy_version,
    setting.detail_retention_days,
    setting.audit_retention_days
  )
  on conflict (idempotency_key) do nothing
  returning id into created_run_id;

  if created_run_id is not null then
    inserted_run := true;
  else
    select candidate.id
      into created_run_id
    from public.profile_review_agent_runs candidate
    where candidate.idempotency_key = automatic_key;
  end if;

  if created_run_id is null then
    raise exception using
      errcode = '40001',
      message =
        'Profile Review Agent enqueue could not resolve an idempotent run';
  end if;

  if inserted_run then
    insert into public.profile_review_agent_events (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id,
      event_type,
      actor_type,
      metadata
    ) values (
      created_run_id,
      revision_record.id,
      revision_record.business_ai_profile_id,
      revision_record.organization_id,
      revision_record.location_id,
      'run.queued',
      'worker',
      jsonb_build_object(
        'trigger', 'automatic',
        'environment', setting.environment::text
      )
    );
  end if;

  return created_run_id;
end;
$$;

revoke all on function public.profile_review_agent_enqueue_internal(
  uuid,
  public.feature_flag_environment
) from public, anon, authenticated, service_role;

create or replace function public.enqueue_profile_review_agent_run(
  target_revision_id uuid,
  target_environment public.feature_flag_environment default 'development'
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  perform public.profile_review_agent_require_service_role();
  return public.profile_review_agent_enqueue_internal(
    target_revision_id,
    target_environment
  );
end;
$$;

create or replace function public.submit_business_ai_profile_revision(
  revision_id uuid
)
returns public.business_ai_profile_revisions
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  submitted_revision public.business_ai_profile_revisions;
  score integer;
begin
  -- Lock every gate row so a gate cannot open between this decision and the
  -- standalone human-submission commit.
  perform setting.environment
  from public.profile_review_agent_settings setting
  order by setting.environment
  for share;

  if exists (
    select 1
    from public.profile_review_agent_settings setting
    where setting.shadow_enabled
  ) then
    raise exception using
      errcode = '55000',
      message =
        'Profile submission requires the atomic review queue boundary';
  end if;

  select *
    into submitted_revision
  from public.business_ai_profile_revisions revision
  where revision.id = revision_id
  for update;

  if submitted_revision.id is null then
    raise exception 'Profile revision not found';
  end if;
  if submitted_revision.status <> 'draft' then
    raise exception 'Only draft revisions can be submitted';
  end if;
  if not public.has_org_role(
      submitted_revision.organization_id,
      array['owner', 'admin', 'manager']::public.organization_role[]
    )
    or not public.can_access_location(submitted_revision.location_id) then
    raise exception 'Profile submission access required';
  end if;

  score := public.calculate_profile_completeness(submitted_revision);
  if score < 55 then
    raise exception 'Profile must be at least 55%% complete before review';
  end if;

  update public.business_ai_profile_revisions
  set
    status = 'in_review',
    submitted_by = auth.uid(),
    submitted_at = now(),
    rejection_reason = null
  where id = revision_id
  returning * into submitted_revision;

  update public.business_ai_profiles
  set
    working_revision_id = submitted_revision.id,
    status = 'in_review'
  where id = submitted_revision.business_ai_profile_id;

  insert into public.audit_logs (
    organization_id,
    location_id,
    actor_user_id,
    action,
    entity_type,
    entity_id
  ) values (
    submitted_revision.organization_id,
    submitted_revision.location_id,
    auth.uid(),
    'profile_revision.submitted',
    'business_ai_profile_revision',
    submitted_revision.id
  );

  return submitted_revision;
end;
$$;

create or replace function public.submit_business_ai_profile_revision_with_review_queue(
  target_revision_id uuid,
  target_environment public.feature_flag_environment,
  actor_user_id uuid,
  application_gate_confirmed boolean
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  setting public.profile_review_agent_settings%rowtype;
  submitted_revision public.business_ai_profile_revisions;
  actor_membership public.organization_memberships%rowtype;
  actor_is_platform_operator boolean := false;
  score integer;
  created_run_id uuid;
begin
  perform public.profile_review_agent_require_service_role();

  select *
    into setting
  from public.profile_review_agent_settings candidate
  where candidate.environment = target_environment
  for share;

  select *
    into submitted_revision
  from public.business_ai_profile_revisions revision
  where revision.id = target_revision_id
  for update;

  if submitted_revision.id is null then
    raise exception using
      errcode = 'P0002',
      message = 'Profile Review Agent resource unavailable';
  end if;
  if submitted_revision.status <> 'draft' then
    raise exception 'Only draft revisions can be submitted';
  end if;

  select exists (
    select 1
    from public.user_platform_roles platform_role
    where platform_role.user_id = actor_user_id
      and platform_role.role in ('platform_admin', 'operations')
  ) into actor_is_platform_operator;

  if not actor_is_platform_operator then
    select *
      into actor_membership
    from public.organization_memberships membership
    where membership.organization_id =
      submitted_revision.organization_id
      and membership.user_id = actor_user_id
      and membership.status = 'active'
      and membership.role in ('owner', 'admin', 'manager')
    for share;

    if actor_membership.user_id is null
      or (
        actor_membership.role = 'manager'
        and not exists (
          select 1
          from public.location_memberships location_membership
          where location_membership.location_id =
            submitted_revision.location_id
            and location_membership.user_id = actor_user_id
        )
      ) then
      raise exception using
        errcode = '42501',
        message = 'Profile Review Agent resource unavailable';
    end if;
  end if;

  score := public.calculate_profile_completeness(submitted_revision);
  if score < 55 then
    raise exception 'Profile must be at least 55%% complete before review';
  end if;

  update public.business_ai_profile_revisions
  set
    status = 'in_review',
    submitted_by = actor_user_id,
    submitted_at = now(),
    rejection_reason = null
  where id = target_revision_id
  returning * into submitted_revision;

  update public.business_ai_profiles
  set
    working_revision_id = submitted_revision.id,
    status = 'in_review'
  where id = submitted_revision.business_ai_profile_id;

  insert into public.audit_logs (
    organization_id,
    location_id,
    actor_user_id,
    action,
    entity_type,
    entity_id
  ) values (
    submitted_revision.organization_id,
    submitted_revision.location_id,
    actor_user_id,
    'profile_revision.submitted',
    'business_ai_profile_revision',
    submitted_revision.id
  );

  if application_gate_confirmed is true
    and setting.environment is not null
    and setting.shadow_enabled is true then
    created_run_id := public.profile_review_agent_enqueue_internal(
      submitted_revision.id,
      target_environment
    );
  end if;
  return created_run_id;
end;
$$;

revoke all on function public.submit_business_ai_profile_revision(uuid)
  from public, anon, service_role;
grant execute on function public.submit_business_ai_profile_revision(uuid)
  to authenticated;

revoke all on function public.submit_business_ai_profile_revision_with_review_queue(
  uuid,
  public.feature_flag_environment,
  uuid,
  boolean
) from public, anon, authenticated, service_role;
grant execute on function public.submit_business_ai_profile_revision_with_review_queue(
  uuid,
  public.feature_flag_environment,
  uuid,
  boolean
) to service_role;

create or replace function public.acquire_profile_review_agent_provider_fence(
  target_run_id uuid,
  target_lease_token uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  run_record public.profile_review_agent_runs%rowtype;
  setting public.profile_review_agent_settings%rowtype;
  configuration_hash text;
  current_input_hash text;
  started_value timestamptz;
  dispatch_token_value uuid;
begin
  perform public.profile_review_agent_require_service_role();

  select *
    into run_record
  from public.profile_review_agent_runs candidate
  where candidate.id = target_run_id
  for update;

  if run_record.id is null
    or run_record.status <> 'running'
    or run_record.lease_token is distinct from target_lease_token
    or run_record.lease_expires_at <= clock_timestamp() then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent lease unavailable';
  end if;

  if run_record.provider_request_started_at is not null then
    return null;
  end if;

  select *
    into setting
  from public.profile_review_agent_settings candidate
  where candidate.environment = run_record.environment
  for share;

  if setting.environment is null or setting.shadow_enabled is not true then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent shadow gate is disabled';
  end if;

  configuration_hash :=
    public.compute_profile_review_agent_configuration_sha256(
      setting.provider,
      setting.requested_model,
      setting.reasoning_effort,
      setting.max_output_tokens,
      setting.store_enabled,
      setting.tools_enabled,
      setting.automatic_fallback_enabled,
      setting.prompt_version,
      setting.input_schema_version,
      setting.output_schema_version,
      setting.rules_version
    );
  if configuration_hash is distinct from run_record.configuration_fingerprint then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent configuration changed';
  end if;

  current_input_hash := public.compute_profile_review_agent_input_sha256(
    run_record.profile_revision_id
  );
  if current_input_hash is distinct from run_record.input_snapshot_sha256 then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent input snapshot changed';
  end if;

  if not exists (
    select 1
    from public.profile_review_agent_run_details detail
    where detail.run_id = run_record.id
      and detail.normalized_snapshot is not null
      and detail.provider_projection is not null
  ) then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent validated input is required';
  end if;

  started_value := clock_timestamp();
  dispatch_token_value := extensions.gen_random_uuid();
  update public.profile_review_agent_runs
  set
    provider_request_started_at = started_value,
    provider_dispatch_token = dispatch_token_value,
    updated_at = started_value
  where id = run_record.id
    and provider_request_started_at is null;

  if not found then
    return null;
  end if;

  insert into public.profile_review_agent_events (
    run_id,
    profile_revision_id,
    business_ai_profile_id,
    organization_id,
    location_id,
    event_type,
    actor_type,
    metadata
  ) values (
    run_record.id,
    run_record.profile_revision_id,
    run_record.business_ai_profile_id,
    run_record.organization_id,
    run_record.location_id,
    'run.started',
    'worker',
    jsonb_build_object('attempt_number', run_record.attempt_count)
  );

  return dispatch_token_value;
end;
$$;

alter table public.profile_review_agent_runs
  drop constraint profile_review_agent_runs_actual_model_check;

alter table public.profile_review_agent_runs
  add constraint profile_review_agent_runs_actual_model_check check (
    (
      status = 'succeeded'
      and actual_model is not null
      and actual_model = requested_model
    )
    or (
      status in ('running', 'failed')
      and (
        actual_model is null
        or (
          length(actual_model) between 1 and 255
          and actual_model = trim(actual_model)
          and actual_model ~ '^[A-Za-z0-9._:-]+$'
        )
      )
    )
    or (
      status in ('queued', 'cancelled')
      and actual_model is null
    )
  ) not valid;

alter table public.profile_review_agent_runs
  validate constraint profile_review_agent_runs_actual_model_check;

create or replace function public.fail_profile_review_agent_run_with_identity(
  target_run_id uuid,
  target_lease_token uuid,
  target_dispatch_token uuid,
  failure_classification text,
  safe_summary text,
  provider_http_status integer default null,
  safe_detail jsonb default '{}'::jsonb,
  returned_model text default null,
  returned_provider_response_id text default null,
  input_tokens integer default null,
  cached_input_tokens integer default null,
  output_tokens integer default null,
  reasoning_tokens integer default null,
  total_tokens integer default null,
  duration_ms integer default null
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  run_record public.profile_review_agent_runs%rowtype;
begin
  perform public.profile_review_agent_require_service_role();

  select *
    into run_record
  from public.profile_review_agent_runs candidate
  where candidate.id = target_run_id
  for update;

  if run_record.id is null
    or run_record.status <> 'running'
    or run_record.lease_token is distinct from target_lease_token
    or run_record.lease_expires_at <= clock_timestamp() then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent lease unavailable';
  end if;

  if target_dispatch_token is null then
    if run_record.provider_request_started_at is not null
      or run_record.provider_dispatch_token is not null then
      raise exception using
        errcode = '55000',
        message = 'Profile Review Agent provider dispatch fence is unavailable';
    end if;
    if returned_model is not null
      or returned_provider_response_id is not null
      or input_tokens is not null
      or cached_input_tokens is not null
      or output_tokens is not null
      or reasoning_tokens is not null
      or total_tokens is not null
      or duration_ms is not null then
      raise exception using
        errcode = '22023',
        message =
          'Profile Review Agent provider identity is required for provider metadata';
    end if;
  elsif run_record.provider_request_started_at is null
    or run_record.provider_dispatch_token
      is distinct from target_dispatch_token then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent provider dispatch fence is unavailable';
  end if;

  if returned_model is not null
    and (
      length(returned_model) not between 1 and 255
      or returned_model <> trim(returned_model)
      or returned_model !~ '^[A-Za-z0-9._:-]+$'
    ) then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent actual model is invalid';
  end if;

  if returned_provider_response_id is not null
    and returned_provider_response_id !~ '^[A-Za-z0-9_-]{1,255}$' then
    raise exception using
      errcode = '22023',
      message =
        'Profile Review Agent provider response identifier is invalid';
  end if;

  if (input_tokens is not null and input_tokens < 0)
    or (cached_input_tokens is not null and cached_input_tokens < 0)
    or (output_tokens is not null and output_tokens < 0)
    or (reasoning_tokens is not null and reasoning_tokens < 0)
    or (total_tokens is not null and total_tokens < 0)
    or (duration_ms is not null and duration_ms < 0) then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent usage values cannot be negative';
  end if;

  update public.profile_review_agent_runs
  set
    actual_model = returned_model,
    provider_response_id = returned_provider_response_id,
    input_tokens = fail_profile_review_agent_run_with_identity.input_tokens,
    cached_input_tokens =
      fail_profile_review_agent_run_with_identity.cached_input_tokens,
    output_tokens = fail_profile_review_agent_run_with_identity.output_tokens,
    reasoning_tokens =
      fail_profile_review_agent_run_with_identity.reasoning_tokens,
    total_tokens = fail_profile_review_agent_run_with_identity.total_tokens,
    duration_ms = fail_profile_review_agent_run_with_identity.duration_ms,
    updated_at = clock_timestamp()
  where id = run_record.id;

  return public.fail_profile_review_agent_run(
    target_run_id,
    target_lease_token,
    failure_classification,
    safe_summary,
    provider_http_status,
    safe_detail
  );
end;
$$;

create or replace function public.complete_profile_review_agent_run_guarded(
  target_run_id uuid,
  target_lease_token uuid,
  target_dispatch_token uuid,
  returned_model text,
  provider_response_id text,
  assessment_summary text,
  finding_limit_reached boolean,
  submitted_findings jsonb,
  valid_model_output jsonb,
  input_tokens integer default null,
  cached_input_tokens integer default null,
  output_tokens integer default null,
  reasoning_tokens integer default null,
  total_tokens integer default null,
  duration_ms integer default null
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  run_record public.profile_review_agent_runs%rowtype;
  setting public.profile_review_agent_settings%rowtype;
  configuration_hash text;
begin
  perform public.profile_review_agent_require_service_role();

  select *
    into run_record
  from public.profile_review_agent_runs candidate
  where candidate.id = target_run_id
  for update;

  if run_record.id is null
    or run_record.status <> 'running'
    or run_record.lease_token is distinct from target_lease_token
    or run_record.lease_expires_at <= clock_timestamp()
    or run_record.provider_request_started_at is null
    or run_record.provider_dispatch_token
      is distinct from target_dispatch_token then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent lease unavailable';
  end if;

  -- This row lock is held until the delegated completion returns and the
  -- transaction commits. A gate-closing update therefore linearizes either
  -- before this check (completion aborts) or after all result writes commit.
  select *
    into setting
  from public.profile_review_agent_settings candidate
  where candidate.environment = run_record.environment
  for share;

  if setting.environment is null or setting.shadow_enabled is not true then
    raise exception using
      errcode = '55000',
      message =
        'Profile Review Agent persistence shadow gate is disabled';
  end if;

  configuration_hash :=
    public.compute_profile_review_agent_configuration_sha256(
      setting.provider,
      setting.requested_model,
      setting.reasoning_effort,
      setting.max_output_tokens,
      setting.store_enabled,
      setting.tools_enabled,
      setting.automatic_fallback_enabled,
      setting.prompt_version,
      setting.input_schema_version,
      setting.output_schema_version,
      setting.rules_version
    );
  if configuration_hash is distinct from run_record.configuration_fingerprint then
    raise exception using
      errcode = '55000',
      message =
        'Profile Review Agent persistence configuration changed';
  end if;

  return public.complete_profile_review_agent_run(
    target_run_id,
    target_lease_token,
    returned_model,
    provider_response_id,
    assessment_summary,
    finding_limit_reached,
    submitted_findings,
    valid_model_output,
    input_tokens,
    cached_input_tokens,
    output_tokens,
    reasoning_tokens,
    total_tokens,
    duration_ms
  );
end;
$$;

create or replace function public.require_terminal_profile_review_rerun_parent()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  parent_status text;
begin
  if new.trigger_kind <> 'manual' then
    return new;
  end if;

  select candidate.status
    into parent_status
  from public.profile_review_agent_runs candidate
  where candidate.id = new.retry_of_run_id
  for share;

  if parent_status is null
    or parent_status not in ('succeeded', 'failed', 'cancelled') then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent rerun parent is not terminal';
  end if;

  return new;
end;
$$;

drop trigger if exists require_terminal_profile_review_rerun_parent
  on public.profile_review_agent_runs;
create trigger require_terminal_profile_review_rerun_parent
before insert on public.profile_review_agent_runs
for each row execute function
  public.require_terminal_profile_review_rerun_parent();

revoke all on function public.require_terminal_profile_review_rerun_parent()
  from public, anon, authenticated, service_role;

revoke all on function public.mark_profile_review_agent_provider_started(
  uuid,
  uuid
) from public, anon, authenticated, service_role;
revoke all on function public.fail_profile_review_agent_run(
  uuid,
  uuid,
  text,
  text,
  integer,
  jsonb
) from public, anon, authenticated, service_role;
revoke all on function public.complete_profile_review_agent_run(
  uuid,
  uuid,
  text,
  text,
  text,
  boolean,
  jsonb,
  jsonb,
  integer,
  integer,
  integer,
  integer,
  integer,
  integer
) from public, anon, authenticated, service_role;

revoke all on function public.acquire_profile_review_agent_provider_fence(
  uuid,
  uuid
) from public, anon, authenticated, service_role;
grant execute on function public.acquire_profile_review_agent_provider_fence(
  uuid,
  uuid
) to service_role;

revoke all on function public.fail_profile_review_agent_run_with_identity(
  uuid,
  uuid,
  uuid,
  text,
  text,
  integer,
  jsonb,
  text,
  text,
  integer,
  integer,
  integer,
  integer,
  integer,
  integer
) from public, anon, authenticated, service_role;
grant execute on function public.fail_profile_review_agent_run_with_identity(
  uuid,
  uuid,
  uuid,
  text,
  text,
  integer,
  jsonb,
  text,
  text,
  integer,
  integer,
  integer,
  integer,
  integer,
  integer
) to service_role;

revoke all on function public.complete_profile_review_agent_run_guarded(
  uuid,
  uuid,
  uuid,
  text,
  text,
  text,
  boolean,
  jsonb,
  jsonb,
  integer,
  integer,
  integer,
  integer,
  integer,
  integer
) from public, anon, authenticated, service_role;
grant execute on function public.complete_profile_review_agent_run_guarded(
  uuid,
  uuid,
  uuid,
  text,
  text,
  text,
  boolean,
  jsonb,
  jsonb,
  integer,
  integer,
  integer,
  integer,
  integer,
  integer
) to service_role;

revoke all on function public.request_profile_review_agent_rerun(
  uuid,
  uuid,
  text
) from public, anon, authenticated, service_role;
grant execute on function public.request_profile_review_agent_rerun(
  uuid,
  uuid,
  text
) to authenticated;

comment on function public.submit_business_ai_profile_revision_with_review_queue(
  uuid,
  public.feature_flag_environment,
  uuid,
  boolean
) is
  'Service-only customer submission. Automatic enqueue occurs in the same transaction only when both application and database shadow gates are confirmed.';
comment on function public.acquire_profile_review_agent_provider_fence(
  uuid,
  uuid
) is
  'Service-only one-shot provider dispatch fence. A UUID permits exactly one dispatch; NULL is a duplicate delivery.';
comment on function public.fail_profile_review_agent_run_with_identity(
  uuid,
  uuid,
  uuid,
  text,
  text,
  integer,
  jsonb,
  text,
  text,
  integer,
  integer,
  integer,
  integer,
  integer,
  integer
) is
  'Service-only terminal failure writer that retains bounded provider/model response identity when available.';
comment on function public.complete_profile_review_agent_run_guarded(
  uuid,
  uuid,
  uuid,
  text,
  text,
  text,
  boolean,
  jsonb,
  jsonb,
  integer,
  integer,
  integer,
  integer,
  integer,
  integer
) is
  'Service-only result writer that holds the database shadow-gate row lock through completion.';
