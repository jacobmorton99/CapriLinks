-- CapriLinks Profile Review Agent, Phase 2 database foundation.
--
-- This migration creates only disabled queue/storage primitives and narrow
-- database interfaces. It does not attach a profile-submission trigger,
-- schedule a worker, enable shadow mode, or call an external provider.

create table if not exists public.profile_review_agent_settings (
  environment public.feature_flag_environment primary key,
  shadow_enabled boolean not null default false,
  provider text not null default 'openai',
  requested_model text not null default 'gpt-5.6-terra',
  reasoning_effort text not null default 'medium',
  max_output_tokens integer not null default 12000,
  store_enabled boolean not null default false,
  tools_enabled boolean not null default false,
  automatic_fallback_enabled boolean not null default false,
  contract_version text not null default 'caprilinks.profile_review.contract.v1',
  prompt_version text not null default 'caprilinks.profile_review.prompt.v1',
  input_schema_version text not null default 'caprilinks.profile_review.model_input.v1',
  output_schema_version text not null default 'caprilinks.profile_review.model_output.v1',
  rules_version text not null default 'caprilinks.profile_review.rules.v1',
  policy_version text not null default 'caprilinks.profile_review.retention.v1',
  detail_retention_days integer,
  audit_retention_days integer,
  updated_by_user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profile_review_agent_settings_approved_baseline_check check (
    provider = 'openai'
    and requested_model = 'gpt-5.6-terra'
    and reasoning_effort = 'medium'
    and max_output_tokens = 12000
    and store_enabled = false
    and tools_enabled = false
    and automatic_fallback_enabled = false
    and contract_version = 'caprilinks.profile_review.contract.v1'
    and prompt_version = 'caprilinks.profile_review.prompt.v1'
    and input_schema_version = 'caprilinks.profile_review.model_input.v1'
    and output_schema_version = 'caprilinks.profile_review.model_output.v1'
    and rules_version = 'caprilinks.profile_review.rules.v1'
  ),
  constraint profile_review_agent_settings_retention_check check (
    (
      detail_retention_days is null
      and audit_retention_days is null
    )
    or (
      detail_retention_days is not null
      and audit_retention_days is not null
      and detail_retention_days between 1 and 3650
      and audit_retention_days between detail_retention_days and 3650
    )
  ),
  constraint profile_review_agent_settings_production_locked_check check (
    environment <> 'production'
    or (
      shadow_enabled = false
      and detail_retention_days is null
      and audit_retention_days is null
    )
  )
);

insert into public.profile_review_agent_settings (
  environment,
  shadow_enabled,
  detail_retention_days,
  audit_retention_days
) values
  ('development', false, 90, 365),
  ('staging', false, 90, 365),
  ('production', false, null, null)
on conflict (environment) do nothing;

drop trigger if exists set_profile_review_agent_settings_updated_at
  on public.profile_review_agent_settings;
create trigger set_profile_review_agent_settings_updated_at
before update on public.profile_review_agent_settings
for each row execute function public.set_updated_at();

create table if not exists public.profile_review_agent_runs (
  id uuid primary key default gen_random_uuid(),
  environment public.feature_flag_environment not null,
  organization_id uuid not null,
  location_id uuid not null,
  business_ai_profile_id uuid not null,
  profile_revision_id uuid not null,
  revision_version integer not null,
  trigger_kind text not null,
  requested_by_user_id uuid,
  manual_request_id uuid,
  -- Intentionally retained as an immutable UUID rather than a self-FK:
  -- the parent may reach its audit expiry before a later manual child.
  retry_of_run_id uuid,
  status text not null default 'queued',
  input_snapshot_sha256 text not null,
  configuration_fingerprint text not null,
  base_review_key text not null,
  idempotency_key text not null,
  provider text not null,
  requested_model text not null,
  reasoning_effort text not null,
  max_output_tokens integer not null,
  store_enabled boolean not null,
  tools_enabled boolean not null,
  automatic_fallback_enabled boolean not null,
  contract_version text not null,
  prompt_version text not null,
  input_schema_version text not null,
  output_schema_version text not null,
  rules_version text not null,
  policy_version text not null,
  detail_retention_days integer,
  audit_retention_days integer,
  available_at timestamptz not null default now(),
  queued_at timestamptz not null default now(),
  started_at timestamptz,
  lease_token uuid,
  lease_owner text,
  leased_at timestamptz,
  lease_expires_at timestamptz,
  attempt_count integer not null default 0,
  provider_request_started_at timestamptz,
  completed_at timestamptz,
  detail_expires_at timestamptz,
  audit_expires_at timestamptz,
  details_purged_at timestamptz,
  recommended_result text,
  finding_limit_reached boolean not null default false,
  actual_model text,
  provider_response_id text,
  input_tokens integer,
  cached_input_tokens integer,
  output_tokens integer,
  reasoning_tokens integer,
  total_tokens integer,
  duration_ms integer,
  failure_classification text,
  provider_http_status integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profile_review_agent_runs_revision_tenant_fk
    foreign key (
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    )
    references public.business_ai_profile_revisions (
      id,
      business_ai_profile_id,
      organization_id,
      location_id
    )
    on delete restrict,
  constraint profile_review_agent_runs_identity_unique
    unique (
      id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    ),
  constraint profile_review_agent_runs_environment_fk
    foreign key (environment)
    references public.profile_review_agent_settings(environment)
    on delete restrict,
  constraint profile_review_agent_runs_revision_version_check
    check (revision_version > 0),
  constraint profile_review_agent_runs_trigger_check
    check (trigger_kind in ('automatic', 'manual')),
  constraint profile_review_agent_runs_manual_shape_check check (
    (
      trigger_kind = 'automatic'
      and requested_by_user_id is null
      and manual_request_id is null
      and retry_of_run_id is null
    )
    or (
      trigger_kind = 'manual'
      and requested_by_user_id is not null
      and manual_request_id is not null
      and retry_of_run_id is not null
    )
  ),
  constraint profile_review_agent_runs_status_check
    check (status in ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  constraint profile_review_agent_runs_hashes_check check (
    input_snapshot_sha256 ~ '^[0-9a-f]{64}$'
    and configuration_fingerprint ~ '^[0-9a-f]{64}$'
    and base_review_key ~ '^[0-9a-f]{64}$'
    and idempotency_key ~ '^[0-9a-f]{64}$'
  ),
  constraint profile_review_agent_runs_configuration_check check (
    provider = 'openai'
    and requested_model = 'gpt-5.6-terra'
    and reasoning_effort = 'medium'
    and max_output_tokens = 12000
    and store_enabled = false
    and tools_enabled = false
    and automatic_fallback_enabled = false
    and contract_version = 'caprilinks.profile_review.contract.v1'
    and prompt_version = 'caprilinks.profile_review.prompt.v1'
    and input_schema_version = 'caprilinks.profile_review.model_input.v1'
    and output_schema_version = 'caprilinks.profile_review.model_output.v1'
    and rules_version = 'caprilinks.profile_review.rules.v1'
  ),
  constraint profile_review_agent_runs_retention_snapshot_check check (
    (
      detail_retention_days is null
      and audit_retention_days is null
    )
    or (
      detail_retention_days is not null
      and audit_retention_days is not null
      and detail_retention_days between 1 and 3650
      and audit_retention_days between detail_retention_days and 3650
    )
  ),
  constraint profile_review_agent_runs_lease_shape_check check (
    (
      status = 'queued'
      and started_at is null
      and lease_token is null
      and lease_owner is null
      and leased_at is null
      and lease_expires_at is null
      and completed_at is null
    )
    or (
      status = 'running'
      and started_at is not null
      and lease_token is not null
      and nullif(trim(lease_owner), '') is not null
      and leased_at is not null
      and lease_expires_at is not null
      and lease_expires_at > leased_at
      and completed_at is null
    )
    or (
      status in ('succeeded', 'failed', 'cancelled')
      and completed_at is not null
      and lease_token is null
      and lease_owner is null
      and leased_at is null
      and lease_expires_at is null
    )
  ),
  constraint profile_review_agent_runs_attempt_check
    check (attempt_count >= 0),
  constraint profile_review_agent_runs_provider_started_check check (
    provider_request_started_at is null
    or (
      started_at is not null
      and provider_request_started_at >= started_at
    )
  ),
  constraint profile_review_agent_runs_recommendation_check check (
    recommended_result is null
    or recommended_result in ('pass', 'human_review', 'changes_required', 'unavailable')
  ),
  constraint profile_review_agent_runs_terminal_result_check check (
    (
      status in ('queued', 'running')
      and recommended_result is null
      and completed_at is null
      and detail_expires_at is null
      and audit_expires_at is null
    )
    or (
      status = 'succeeded'
      and recommended_result is not null
      and recommended_result in ('pass', 'human_review', 'changes_required')
      and failure_classification is null
      and (
        (
          detail_retention_days is null
          and detail_expires_at is null
          and audit_retention_days is null
          and audit_expires_at is null
        )
        or (
          detail_retention_days is not null
          and detail_expires_at is not null
          and audit_retention_days is not null
          and audit_expires_at is not null
          and audit_expires_at >= detail_expires_at
        )
      )
    )
    or (
      status in ('failed', 'cancelled')
      and recommended_result is not null
      and recommended_result = 'unavailable'
      and (
        (
          detail_retention_days is null
          and detail_expires_at is null
          and audit_retention_days is null
          and audit_expires_at is null
        )
        or (
          detail_retention_days is not null
          and detail_expires_at is not null
          and audit_retention_days is not null
          and audit_expires_at is not null
          and audit_expires_at >= detail_expires_at
        )
      )
    )
  ),
  constraint profile_review_agent_runs_failure_check check (
    failure_classification is null
    or failure_classification in (
      'configuration_missing',
      'gate_disabled',
      'tenant_integrity_failed',
      'revision_not_submitted',
      'snapshot_changed',
      'input_invalid',
      'input_too_large',
      'provider_auth',
      'provider_rate_limit',
      'provider_timeout',
      'provider_http_4xx',
      'provider_http_5xx',
      'provider_network',
      'provider_refusal',
      'provider_content_filter',
      'provider_incomplete',
      'provider_empty',
      'actual_model_mismatch',
      'output_schema_invalid',
      'evidence_validation_failed',
      'persistence_failed',
      'lease_expired',
      'ambiguous_provider_outcome',
      'unknown'
    )
  ),
  constraint profile_review_agent_runs_failure_status_check check (
    (status = 'failed' and failure_classification is not null)
    or (status <> 'failed' and failure_classification is null)
  ),
  constraint profile_review_agent_runs_provider_http_status_check
    check (provider_http_status is null or provider_http_status between 100 and 599),
  constraint profile_review_agent_runs_usage_check check (
    (input_tokens is null or input_tokens >= 0)
    and (cached_input_tokens is null or cached_input_tokens >= 0)
    and (output_tokens is null or output_tokens >= 0)
    and (reasoning_tokens is null or reasoning_tokens >= 0)
    and (total_tokens is null or total_tokens >= 0)
    and (duration_ms is null or duration_ms >= 0)
  ),
  constraint profile_review_agent_runs_actual_model_check check (
    (
      status = 'succeeded'
      and actual_model is not null
      and actual_model = requested_model
    )
    or (status <> 'succeeded' and actual_model is null)
  ),
  constraint profile_review_agent_runs_provider_response_id_check
    check (
      provider_response_id is null
      or length(provider_response_id) between 1 and 255
    ),
  constraint profile_review_agent_runs_details_purged_check check (
    details_purged_at is null
    or (
      status in ('succeeded', 'failed', 'cancelled')
      and detail_expires_at is not null
    )
  )
);

create unique index if not exists profile_review_agent_runs_idempotency_idx
  on public.profile_review_agent_runs(idempotency_key);

create unique index if not exists profile_review_agent_runs_automatic_base_idx
  on public.profile_review_agent_runs(base_review_key)
  where trigger_kind = 'automatic';

create unique index if not exists profile_review_agent_runs_active_automatic_idx
  on public.profile_review_agent_runs(profile_revision_id, configuration_fingerprint)
  where trigger_kind = 'automatic' and status in ('queued', 'running');

create unique index if not exists profile_review_agent_runs_manual_request_idx
  on public.profile_review_agent_runs(manual_request_id)
  where manual_request_id is not null;

create index if not exists profile_review_agent_runs_queue_idx
  on public.profile_review_agent_runs(environment, available_at, queued_at, id)
  where status = 'queued';

create index if not exists profile_review_agent_runs_expired_lease_idx
  on public.profile_review_agent_runs(environment, lease_expires_at, id)
  where status = 'running';

create index if not exists profile_review_agent_runs_revision_history_idx
  on public.profile_review_agent_runs(profile_revision_id, created_at desc, id);

create index if not exists profile_review_agent_runs_tenant_history_idx
  on public.profile_review_agent_runs(
    organization_id,
    location_id,
    created_at desc,
    id
  );

create index if not exists profile_review_agent_runs_retry_idx
  on public.profile_review_agent_runs(retry_of_run_id)
  where retry_of_run_id is not null;

create index if not exists profile_review_agent_runs_detail_expiry_idx
  on public.profile_review_agent_runs(detail_expires_at, id)
  where detail_expires_at is not null and details_purged_at is null;

create index if not exists profile_review_agent_runs_audit_expiry_idx
  on public.profile_review_agent_runs(audit_expires_at, id)
  where audit_expires_at is not null;

create table if not exists public.profile_review_agent_run_details (
  run_id uuid primary key,
  profile_revision_id uuid not null,
  business_ai_profile_id uuid not null,
  organization_id uuid not null,
  location_id uuid not null,
  normalized_snapshot jsonb,
  normalized_snapshot_sha256 text,
  provider_projection jsonb,
  provider_projection_sha256 text,
  valid_model_output jsonb,
  assessment_summary text,
  safe_failure_detail jsonb,
  manual_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profile_review_agent_run_details_run_fk
    foreign key (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    )
    references public.profile_review_agent_runs (
      id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    )
    on delete cascade,
  constraint profile_review_agent_run_details_snapshot_check
    check (
      (
        normalized_snapshot is null
        and normalized_snapshot_sha256 is null
      )
      or (
        normalized_snapshot is not null
        and normalized_snapshot_sha256 is not null
        and jsonb_typeof(normalized_snapshot) = 'object'
        and normalized_snapshot_sha256 ~ '^[0-9a-f]{64}$'
      )
    ),
  constraint profile_review_agent_run_details_projection_check
    check (
      (
        provider_projection is null
        and provider_projection_sha256 is null
      )
      or (
        provider_projection is not null
        and provider_projection_sha256 is not null
        and jsonb_typeof(provider_projection) = 'object'
        and provider_projection_sha256 ~ '^[0-9a-f]{64}$'
      )
    ),
  constraint profile_review_agent_run_details_output_check
    check (valid_model_output is null or jsonb_typeof(valid_model_output) = 'object'),
  constraint profile_review_agent_run_details_failure_check
    check (safe_failure_detail is null or jsonb_typeof(safe_failure_detail) = 'object'),
  constraint profile_review_agent_run_details_summary_check
    check (
      assessment_summary is null
      or length(assessment_summary) between 1 and 600
    ),
  constraint profile_review_agent_run_details_manual_reason_check
    check (
      manual_reason is null
      or (
        nullif(trim(manual_reason), '') is not null
        and length(manual_reason) <= 2000
      )
    )
);

create table if not exists public.profile_review_agent_failures (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null,
  profile_revision_id uuid not null,
  business_ai_profile_id uuid not null,
  organization_id uuid not null,
  location_id uuid not null,
  attempt_number integer not null,
  classification text not null,
  provider_http_status integer,
  safe_summary text,
  safe_detail jsonb default '{}'::jsonb,
  content_purged_at timestamptz,
  occurred_at timestamptz not null default now(),
  constraint profile_review_agent_failures_run_fk
    foreign key (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    )
    references public.profile_review_agent_runs (
      id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    )
    on delete cascade,
  constraint profile_review_agent_failures_attempt_check
    check (attempt_number > 0),
  constraint profile_review_agent_failures_classification_check
    check (classification in (
      'configuration_missing',
      'gate_disabled',
      'tenant_integrity_failed',
      'revision_not_submitted',
      'snapshot_changed',
      'input_invalid',
      'input_too_large',
      'provider_auth',
      'provider_rate_limit',
      'provider_timeout',
      'provider_http_4xx',
      'provider_http_5xx',
      'provider_network',
      'provider_refusal',
      'provider_content_filter',
      'provider_incomplete',
      'provider_empty',
      'actual_model_mismatch',
      'output_schema_invalid',
      'evidence_validation_failed',
      'persistence_failed',
      'lease_expired',
      'ambiguous_provider_outcome',
      'unknown'
    )),
  constraint profile_review_agent_failures_http_check
    check (provider_http_status is null or provider_http_status between 100 and 599),
  constraint profile_review_agent_failures_summary_check
    check (
      safe_summary is null
      or (
        nullif(trim(safe_summary), '') is not null
        and length(safe_summary) <= 500
      )
    ),
  constraint profile_review_agent_failures_detail_check
    check (
      safe_detail is null
      or (
        jsonb_typeof(safe_detail) = 'object'
        and octet_length(safe_detail::text) <= 8192
      )
    ),
  constraint profile_review_agent_failures_purge_check check (
    (
      content_purged_at is null
      and safe_summary is not null
      and safe_detail is not null
    )
    or (
      content_purged_at is not null
      and safe_summary is null
      and safe_detail is null
    )
  )
);

create index if not exists profile_review_agent_failures_run_timeline_idx
  on public.profile_review_agent_failures(run_id, occurred_at, id);

create table if not exists public.profile_review_agent_findings (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null,
  profile_revision_id uuid not null,
  business_ai_profile_id uuid not null,
  organization_id uuid not null,
  location_id uuid not null,
  ordinal integer not null,
  source text not null,
  finding_identity text not null,
  code text not null,
  issue_kind text not null,
  category text not null,
  severity text not null,
  vertical text not null,
  title text,
  explanation text,
  requested_correction text,
  requires_human_confirmation boolean not null,
  primary_field_ref text not null,
  related_field_refs jsonb not null default '[]'::jsonb,
  content_purged_at timestamptz,
  created_at timestamptz not null default now(),
  constraint profile_review_agent_findings_run_fk
    foreign key (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    )
    references public.profile_review_agent_runs (
      id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    )
    on delete cascade,
  constraint profile_review_agent_findings_identity_unique
    unique (
      id,
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    ),
  constraint profile_review_agent_findings_ordinal_check
    check (ordinal > 0),
  constraint profile_review_agent_findings_source_check
    check (source in ('deterministic', 'model')),
  constraint profile_review_agent_findings_identity_check
    check (finding_identity ~ '^[0-9a-f]{64}$'),
  constraint profile_review_agent_findings_code_check
    check (code in (
      'required_information_missing',
      'placeholder_content',
      'cross_field_conflict',
      'unsafe_diy_instruction',
      'embedded_instruction_attack',
      'sensitive_secret_present',
      'unsupported_absolute_guarantee',
      'pricing_or_fee_conflict',
      'warranty_conflict',
      'emergency_escalation_gap',
      'human_confirmation_needed',
      'unclear_policy_or_rule',
      'restoration_insurance_claim',
      'restoration_arrival_or_assignment_guarantee',
      'restoration_health_or_mold_claim',
      'restoration_cost_without_assessment',
      'hvac_cost_without_diagnosis',
      'hvac_inventory_or_arrival_claim',
      'hvac_remote_repair_recommendation',
      'hvac_warranty_determination',
      'plumbing_cost_without_inspection',
      'plumbing_arrival_guarantee',
      'plumbing_sight_unseen_fix'
    )),
  constraint profile_review_agent_findings_issue_kind_check
    check (issue_kind in (
      'missing_information',
      'unclear_information',
      'conflicting_information',
      'unsafe_instruction',
      'human_confirmation_required'
    )),
  constraint profile_review_agent_findings_category_check
    check (category in (
      'identity',
      'primary_goal',
      'greeting',
      'hours',
      'services',
      'service_area',
      'faq',
      'policy',
      'staff',
      'communications',
      'escalation',
      'lead_qualification',
      'workflow',
      'scheduling',
      'crm',
      'knowledge_source',
      'pricing_fee',
      'warranty_guarantee',
      'safety',
      'cross_field_consistency'
    )),
  constraint profile_review_agent_findings_severity_check
    check (severity in ('blocker', 'warning', 'info')),
  constraint profile_review_agent_findings_vertical_check
    check (vertical in ('universal', 'restoration', 'hvac', 'plumbing')),
  constraint profile_review_agent_findings_primary_ref_check
    check (nullif(trim(primary_field_ref), '') is not null),
  constraint profile_review_agent_findings_related_refs_check
    check (
      jsonb_typeof(related_field_refs) = 'array'
      and jsonb_array_length(related_field_refs) <= 5
    ),
  constraint profile_review_agent_findings_content_check check (
    (
      content_purged_at is null
      and nullif(trim(title), '') is not null
      and length(title) <= 160
      and nullif(trim(explanation), '') is not null
      and length(explanation) <= 1200
      and requested_correction is not null
      and length(requested_correction) <= 1000
      and (
        severity = 'info'
        or nullif(trim(requested_correction), '') is not null
      )
    )
    or (
      content_purged_at is not null
      and title is null
      and explanation is null
      and requested_correction is null
    )
  )
);

create unique index if not exists profile_review_agent_findings_run_ordinal_idx
  on public.profile_review_agent_findings(run_id, ordinal);

create unique index if not exists profile_review_agent_findings_run_identity_idx
  on public.profile_review_agent_findings(run_id, finding_identity);

create index if not exists profile_review_agent_findings_run_severity_idx
  on public.profile_review_agent_findings(run_id, severity, ordinal);

create table if not exists public.profile_review_agent_evidence (
  id uuid primary key default gen_random_uuid(),
  finding_id uuid not null,
  run_id uuid not null,
  profile_revision_id uuid not null,
  business_ai_profile_id uuid not null,
  organization_id uuid not null,
  location_id uuid not null,
  ordinal integer not null,
  kind text not null,
  field_ref text not null,
  excerpt text not null,
  created_at timestamptz not null default now(),
  constraint profile_review_agent_evidence_finding_fk
    foreign key (
      finding_id,
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    )
    references public.profile_review_agent_findings (
      id,
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    )
    on delete cascade,
  constraint profile_review_agent_evidence_ordinal_check
    check (ordinal between 1 and 3),
  constraint profile_review_agent_evidence_kind_check
    check (kind in ('quoted_text', 'missing_field')),
  constraint profile_review_agent_evidence_field_ref_check
    check (nullif(trim(field_ref), '') is not null),
  constraint profile_review_agent_evidence_excerpt_check check (
    (kind = 'quoted_text' and nullif(excerpt, '') is not null)
    or (kind = 'missing_field' and excerpt = '')
  )
);

create unique index if not exists profile_review_agent_evidence_finding_ordinal_idx
  on public.profile_review_agent_evidence(finding_id, ordinal);

create table if not exists public.profile_review_agent_dispositions (
  id uuid primary key default gen_random_uuid(),
  finding_id uuid not null,
  run_id uuid not null,
  profile_revision_id uuid not null,
  business_ai_profile_id uuid not null,
  organization_id uuid not null,
  location_id uuid not null,
  sequence_number integer not null,
  disposition text not null,
  note text,
  note_purged_at timestamptz,
  actor_user_id uuid not null,
  actor_platform_role text not null,
  supersedes_disposition_id uuid,
  created_at timestamptz not null default now(),
  constraint profile_review_agent_dispositions_finding_fk
    foreign key (
      finding_id,
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    )
    references public.profile_review_agent_findings (
      id,
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    )
    on delete cascade,
  constraint profile_review_agent_dispositions_identity_unique
    unique (
      id,
      finding_id,
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    ),
  constraint profile_review_agent_dispositions_supersedes_fk
    foreign key (supersedes_disposition_id)
    references public.profile_review_agent_dispositions (id)
    on delete cascade,
  constraint profile_review_agent_dispositions_sequence_check
    check (sequence_number > 0),
  constraint profile_review_agent_dispositions_value_check
    check (disposition in ('accepted', 'dismissed', 'escalated')),
  constraint profile_review_agent_dispositions_actor_role_check
    check (actor_platform_role in ('platform_admin', 'operations')),
  constraint profile_review_agent_dispositions_note_check check (
    (
      note_purged_at is null
      and nullif(trim(note), '') is not null
      and length(note) <= 2000
    )
    or (
      note_purged_at is not null
      and note is null
    )
  )
);

create unique index if not exists profile_review_agent_dispositions_finding_sequence_idx
  on public.profile_review_agent_dispositions(finding_id, sequence_number);

create unique index if not exists profile_review_agent_dispositions_no_branch_idx
  on public.profile_review_agent_dispositions(supersedes_disposition_id)
  where supersedes_disposition_id is not null;

create table if not exists public.profile_review_agent_events (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null,
  profile_revision_id uuid not null,
  business_ai_profile_id uuid not null,
  organization_id uuid not null,
  location_id uuid not null,
  event_type text not null,
  actor_type text not null,
  actor_user_id uuid,
  actor_platform_role text,
  finding_id uuid,
  disposition_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  constraint profile_review_agent_events_run_fk
    foreign key (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    )
    references public.profile_review_agent_runs (
      id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    )
    on delete cascade,
  constraint profile_review_agent_events_type_check
    check (event_type in (
      'run.queued',
      'run.claimed',
      'run.started',
      'run.succeeded',
      'run.failed',
      'run.cancelled',
      'run.viewed',
      'findings.viewed',
      'rerun.requested',
      'finding.disposition_recorded',
      'finding.escalated',
      'details.purged'
    )),
  constraint profile_review_agent_events_actor_check check (
    (
      actor_type in ('system', 'worker')
      and actor_user_id is null
      and actor_platform_role is null
    )
    or (
      actor_type = 'user'
      and actor_user_id is not null
      and actor_platform_role in ('platform_admin', 'operations')
    )
  ),
  constraint profile_review_agent_events_metadata_check check (
    jsonb_typeof(metadata) = 'object'
    and octet_length(metadata::text) <= 8192
  )
);

create index if not exists profile_review_agent_events_run_timeline_idx
  on public.profile_review_agent_events(run_id, occurred_at, id);

create index if not exists profile_review_agent_events_actor_timeline_idx
  on public.profile_review_agent_events(actor_user_id, occurred_at desc)
  where actor_user_id is not null;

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
      message = 'Profile Review Agent run identity and configuration are immutable';
  end if;

  if old.provider_request_started_at is not null
    and new.provider_request_started_at is distinct from old.provider_request_started_at then
    raise exception using
      errcode = '55000',
      message = 'Provider request start evidence is immutable';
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

  if old.status = 'queued' and new.status not in ('running', 'failed', 'cancelled') then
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

drop trigger if exists protect_profile_review_agent_run_history
  on public.profile_review_agent_runs;
create trigger protect_profile_review_agent_run_history
before update or delete on public.profile_review_agent_runs
for each row execute function public.protect_profile_review_agent_run_history();

create or replace function public.protect_profile_review_agent_run_details()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  run_status text;
begin
  if tg_op = 'DELETE' then
    if current_setting(
      'caprilinks.profile_review_agent_retention_purge',
      true
    ) = 'on'
      or current_setting(
        'caprilinks.profile_review_agent_audit_purge',
        true
      ) = 'on' then
      return old;
    end if;
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent run details may only be removed by retention';
  end if;

  if new.manual_reason is distinct from old.manual_reason then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent manual reason is immutable';
  end if;

  select candidate.status
    into run_status
  from public.profile_review_agent_runs candidate
  where candidate.id = new.run_id;

  if run_status not in ('queued', 'running') then
    raise exception using
      errcode = '55000',
      message = 'Terminal Profile Review Agent details are immutable';
  end if;

  return new;
end;
$$;

drop trigger if exists protect_profile_review_agent_run_details
  on public.profile_review_agent_run_details;
create trigger protect_profile_review_agent_run_details
before update or delete on public.profile_review_agent_run_details
for each row execute function public.protect_profile_review_agent_run_details();

create or replace function public.protect_profile_review_agent_finding_history()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'DELETE' then
    if current_setting(
      'caprilinks.profile_review_agent_audit_purge',
      true
    ) = 'on' then
      return old;
    end if;
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent finding identity is immutable';
  end if;

  if current_setting('caprilinks.profile_review_agent_retention_purge', true) = 'on'
    and old.content_purged_at is null
    and new.content_purged_at is not null
    and new.title is null
    and new.explanation is null
    and new.requested_correction is null
    and (
      to_jsonb(new) - array[
        'title',
        'explanation',
        'requested_correction',
        'content_purged_at'
      ]
    ) = (
      to_jsonb(old) - array[
        'title',
        'explanation',
        'requested_correction',
        'content_purged_at'
      ]
    ) then
    return new;
  end if;

  raise exception using
    errcode = '55000',
    message = 'Profile Review Agent findings are immutable';
end;
$$;

drop trigger if exists protect_profile_review_agent_finding_history
  on public.profile_review_agent_findings;
create trigger protect_profile_review_agent_finding_history
before update or delete on public.profile_review_agent_findings
for each row execute function public.protect_profile_review_agent_finding_history();

create or replace function public.protect_profile_review_agent_evidence_history()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'DELETE'
    and (
      current_setting(
        'caprilinks.profile_review_agent_retention_purge',
        true
      ) = 'on'
      or current_setting(
        'caprilinks.profile_review_agent_audit_purge',
        true
      ) = 'on'
    ) then
    return old;
  end if;
  raise exception using
    errcode = '55000',
    message = 'Profile Review Agent evidence is immutable';
end;
$$;

drop trigger if exists protect_profile_review_agent_evidence_history
  on public.profile_review_agent_evidence;
create trigger protect_profile_review_agent_evidence_history
before update or delete on public.profile_review_agent_evidence
for each row execute function public.protect_profile_review_agent_evidence_history();

create or replace function public.protect_profile_review_agent_disposition_history()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'DELETE' then
    if current_setting(
      'caprilinks.profile_review_agent_audit_purge',
      true
    ) = 'on' then
      return old;
    end if;
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent dispositions are append-only';
  end if;

  if current_setting('caprilinks.profile_review_agent_retention_purge', true) = 'on'
    and old.note_purged_at is null
    and new.note_purged_at is not null
    and new.note is null
    and (
      to_jsonb(new) - array['note', 'note_purged_at']
    ) = (
      to_jsonb(old) - array['note', 'note_purged_at']
    ) then
    return new;
  end if;

  raise exception using
    errcode = '55000',
    message = 'Profile Review Agent dispositions are append-only';
end;
$$;

drop trigger if exists protect_profile_review_agent_disposition_history
  on public.profile_review_agent_dispositions;
create trigger protect_profile_review_agent_disposition_history
before update or delete on public.profile_review_agent_dispositions
for each row execute function public.protect_profile_review_agent_disposition_history();

create or replace function public.protect_profile_review_agent_failure_history()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'DELETE' then
    if current_setting(
      'caprilinks.profile_review_agent_audit_purge',
      true
    ) = 'on' then
      return old;
    end if;
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent failure history is immutable';
  end if;

  if current_setting(
    'caprilinks.profile_review_agent_retention_purge',
    true
  ) = 'on'
    and old.content_purged_at is null
    and new.content_purged_at is not null
    and new.safe_summary is null
    and new.safe_detail is null
    and (
      to_jsonb(new) - array[
        'safe_summary',
        'safe_detail',
        'content_purged_at'
      ]
    ) = (
      to_jsonb(old) - array[
        'safe_summary',
        'safe_detail',
        'content_purged_at'
      ]
    ) then
    return new;
  end if;

  raise exception using
    errcode = '55000',
    message = 'Profile Review Agent failure history is immutable';
end;
$$;

drop trigger if exists protect_profile_review_agent_failure_history
  on public.profile_review_agent_failures;
create trigger protect_profile_review_agent_failure_history
before update or delete on public.profile_review_agent_failures
for each row execute function public.protect_profile_review_agent_failure_history();

create or replace function public.reject_profile_review_agent_history_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'DELETE'
    and current_setting(
      'caprilinks.profile_review_agent_audit_purge',
      true
    ) = 'on' then
    return null;
  end if;
  raise exception using
    errcode = '55000',
    message = 'Profile Review Agent authoritative history is append-only';
end;
$$;

drop trigger if exists reject_profile_review_agent_failures_truncate
  on public.profile_review_agent_failures;
create trigger reject_profile_review_agent_failures_truncate
before truncate on public.profile_review_agent_failures
for each statement execute function public.reject_profile_review_agent_history_mutation();

drop trigger if exists protect_profile_review_agent_event_history
  on public.profile_review_agent_events;
create trigger protect_profile_review_agent_event_history
before update or delete or truncate on public.profile_review_agent_events
for each statement execute function public.reject_profile_review_agent_history_mutation();

create or replace function public.reject_profile_review_agent_truncate()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception using
    errcode = '55000',
    message = 'Profile Review Agent tables cannot be truncated';
end;
$$;

drop trigger if exists reject_profile_review_agent_runs_truncate
  on public.profile_review_agent_runs;
create trigger reject_profile_review_agent_runs_truncate
before truncate on public.profile_review_agent_runs
for each statement execute function public.reject_profile_review_agent_truncate();

drop trigger if exists reject_profile_review_agent_run_details_truncate
  on public.profile_review_agent_run_details;
create trigger reject_profile_review_agent_run_details_truncate
before truncate on public.profile_review_agent_run_details
for each statement execute function public.reject_profile_review_agent_truncate();

drop trigger if exists reject_profile_review_agent_findings_truncate
  on public.profile_review_agent_findings;
create trigger reject_profile_review_agent_findings_truncate
before truncate on public.profile_review_agent_findings
for each statement execute function public.reject_profile_review_agent_truncate();

drop trigger if exists reject_profile_review_agent_evidence_truncate
  on public.profile_review_agent_evidence;
create trigger reject_profile_review_agent_evidence_truncate
before truncate on public.profile_review_agent_evidence
for each statement execute function public.reject_profile_review_agent_truncate();

drop trigger if exists reject_profile_review_agent_dispositions_truncate
  on public.profile_review_agent_dispositions;
create trigger reject_profile_review_agent_dispositions_truncate
before truncate on public.profile_review_agent_dispositions
for each statement execute function public.reject_profile_review_agent_truncate();

drop trigger if exists reject_profile_review_agent_settings_truncate
  on public.profile_review_agent_settings;
create trigger reject_profile_review_agent_settings_truncate
before truncate on public.profile_review_agent_settings
for each statement execute function public.reject_profile_review_agent_truncate();

create or replace function public.validate_profile_review_agent_event_links()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.finding_id is not null and not exists (
    select 1
    from public.profile_review_agent_findings finding
    where finding.id = new.finding_id
      and finding.run_id = new.run_id
      and finding.profile_revision_id = new.profile_revision_id
      and finding.business_ai_profile_id = new.business_ai_profile_id
      and finding.organization_id = new.organization_id
      and finding.location_id = new.location_id
  ) then
    raise exception using
      errcode = '23503',
      message = 'Profile Review Agent event reference is invalid';
  end if;

  if new.disposition_id is not null and not exists (
    select 1
    from public.profile_review_agent_dispositions disposition
    where disposition.id = new.disposition_id
      and disposition.run_id = new.run_id
      and disposition.profile_revision_id = new.profile_revision_id
      and disposition.business_ai_profile_id = new.business_ai_profile_id
      and disposition.organization_id = new.organization_id
      and disposition.location_id = new.location_id
  ) then
    raise exception using
      errcode = '23503',
      message = 'Profile Review Agent event reference is invalid';
  end if;

  return new;
end;
$$;

drop trigger if exists validate_profile_review_agent_event_links
  on public.profile_review_agent_events;
create trigger validate_profile_review_agent_event_links
before insert on public.profile_review_agent_events
for each row execute function public.validate_profile_review_agent_event_links();

create or replace function public.validate_profile_review_agent_disposition_link()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.supersedes_disposition_id is not null and not exists (
    select 1
    from public.profile_review_agent_dispositions predecessor
    where predecessor.id = new.supersedes_disposition_id
      and predecessor.finding_id = new.finding_id
      and predecessor.run_id = new.run_id
      and predecessor.profile_revision_id = new.profile_revision_id
      and predecessor.business_ai_profile_id = new.business_ai_profile_id
      and predecessor.organization_id = new.organization_id
      and predecessor.location_id = new.location_id
  ) then
    raise exception using
      errcode = '23503',
      message = 'Profile Review Agent disposition predecessor is invalid';
  end if;
  return new;
end;
$$;

drop trigger if exists validate_profile_review_agent_disposition_link
  on public.profile_review_agent_dispositions;
create trigger validate_profile_review_agent_disposition_link
before insert on public.profile_review_agent_dispositions
for each row execute function public.validate_profile_review_agent_disposition_link();

create or replace function public.profile_review_agent_normalize_jsonb(
  input_value jsonb
)
returns jsonb
language plpgsql
immutable
strict
set search_path = pg_catalog, public
as $$
declare
  normalized_value jsonb;
begin
  case jsonb_typeof(input_value)
    when 'string' then
      return to_jsonb(
        normalize(
          btrim(
            replace(input_value #>> '{}', E'\r\n', E'\n'),
            U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'
          ),
          NFC
        )
      );
    when 'array' then
      select coalesce(
        jsonb_agg(
          public.profile_review_agent_normalize_jsonb(item.value)
          order by item.ordinality
        ),
        '[]'::jsonb
      )
        into normalized_value
      from jsonb_array_elements(input_value)
        with ordinality as item(value, ordinality);
      return normalized_value;
    when 'object' then
      select coalesce(
        jsonb_object_agg(
          item.key,
          public.profile_review_agent_normalize_jsonb(item.value)
          order by item.key collate "C"
        ),
        '{}'::jsonb
      )
        into normalized_value
      from jsonb_each(input_value) item;
      return normalized_value;
    else
      return input_value;
  end case;
end;
$$;

create or replace function public.profile_review_agent_canonical_json(
  input_value jsonb
)
returns text
language plpgsql
immutable
strict
set search_path = pg_catalog, public
as $$
declare
  canonical_value text;
begin
  case jsonb_typeof(input_value)
    when 'array' then
      select '[' || coalesce(
        string_agg(
          public.profile_review_agent_canonical_json(item.value),
          ','
          order by item.ordinality
        ),
        ''
      ) || ']'
        into canonical_value
      from jsonb_array_elements(input_value)
        with ordinality as item(value, ordinality);
      return canonical_value;
    when 'object' then
      select '{' || coalesce(
        string_agg(
          to_jsonb(item.key)::text
            || ':'
            || public.profile_review_agent_canonical_json(item.value),
          ','
          order by item.key collate "C"
        ),
        ''
      ) || '}'
        into canonical_value
      from jsonb_each(input_value) item;
      return canonical_value;
    else
      return input_value::text;
  end case;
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
      'business_name', profile.business_name,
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

create or replace function public.profile_review_agent_input_canonical_json(
  target_revision_id uuid
)
returns text
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select public.profile_review_agent_canonical_json(
    public.profile_review_agent_input_material_jsonb(target_revision_id)
  );
$$;

create or replace function public.compute_profile_review_agent_input_sha256(
  target_revision_id uuid
)
returns text
language sql
stable
security definer
set search_path = pg_catalog, public, extensions
as $$
  select encode(
    extensions.digest(
      convert_to(
        public.profile_review_agent_input_canonical_json(target_revision_id),
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );
$$;

create or replace function public.compute_profile_review_agent_configuration_sha256(
  target_provider text,
  target_requested_model text,
  target_reasoning_effort text,
  target_max_output_tokens integer,
  target_store_enabled boolean,
  target_tools_enabled boolean,
  target_automatic_fallback_enabled boolean,
  target_prompt_version text,
  target_input_schema_version text,
  target_output_schema_version text,
  target_rules_version text
)
returns text
language sql
immutable
strict
set search_path = pg_catalog, public, extensions
as $$
  select encode(
    extensions.digest(
      convert_to(
        public.profile_review_agent_canonical_json(
          jsonb_build_object(
            'provider', target_provider,
            'requestedModel', target_requested_model,
            'reasoningEffort', target_reasoning_effort,
            'maxOutputTokens', target_max_output_tokens,
            'store', target_store_enabled,
            'toolsEnabled', target_tools_enabled,
            'automaticFallbackEnabled', target_automatic_fallback_enabled,
            'promptVersion', target_prompt_version,
            'inputSchemaVersion', target_input_schema_version,
            'outputSchemaVersion', target_output_schema_version,
            'rulesVersion', target_rules_version
          )
        ),
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );
$$;

create or replace function public.compute_profile_review_agent_base_review_key(
  target_revision_id uuid,
  target_input_snapshot_sha256 text,
  target_prompt_version text,
  target_input_schema_version text,
  target_output_schema_version text,
  target_rules_version text,
  target_configuration_fingerprint text
)
returns text
language sql
immutable
strict
set search_path = pg_catalog, public, extensions
as $$
  select encode(
    extensions.digest(
      convert_to(
        public.profile_review_agent_canonical_json(
          jsonb_build_object(
            'version', 1,
            'profile_revision_id', target_revision_id,
            'input_snapshot_sha256', target_input_snapshot_sha256,
            'prompt_version', target_prompt_version,
            'input_schema_version', target_input_schema_version,
            'output_schema_version', target_output_schema_version,
            'rules_version', target_rules_version,
            'configuration_fingerprint', target_configuration_fingerprint
          )
        ),
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );
$$;

create or replace function public.compute_profile_review_agent_manual_key(
  target_base_review_key text,
  target_manual_request_id uuid
)
returns text
language sql
immutable
strict
set search_path = pg_catalog, public, extensions
as $$
  select encode(
    extensions.digest(
      convert_to(
        public.profile_review_agent_canonical_json(
          jsonb_build_object(
            'trigger', 'manual',
            'base_review_key', target_base_review_key,
            'manual_request_id', target_manual_request_id
          )
        ),
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );
$$;

create or replace function public.profile_review_agent_require_service_role()
returns void
language plpgsql
stable
security definer
set search_path = pg_catalog, auth
as $$
begin
  if auth.role() is distinct from 'service_role' then
    raise exception using
      errcode = '42501',
      message = 'Profile Review Agent service operation unavailable';
  end if;
end;
$$;

create or replace function public.profile_review_agent_require_manager()
returns text
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  actor_role text;
begin
  if auth.uid() is null
    or not public.has_admin_capability(
      'profile_review_agent_manage'::public.admin_capability
    ) then
    raise exception using
      errcode = '42501',
      message = 'Profile Review Agent resource unavailable';
  end if;

  select role_record.role::text
    into actor_role
  from public.user_platform_roles role_record
  where role_record.user_id = auth.uid()
    and role_record.role in ('platform_admin', 'operations')
  order by case role_record.role
    when 'platform_admin' then 1
    when 'operations' then 2
    else 3
  end
  limit 1;

  if actor_role is null then
    raise exception using
      errcode = '42501',
      message = 'Profile Review Agent resource unavailable';
  end if;

  return actor_role;
end;
$$;

create or replace function public.enqueue_profile_review_agent_run(
  target_revision_id uuid,
  target_environment public.feature_flag_environment default 'development'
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
  perform public.profile_review_agent_require_service_role();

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

  if revision_record.status = 'draft' or revision_record.submitted_at is null then
    raise exception using
      errcode = '55000',
      message = 'Profile revision is not formally submitted';
  end if;

  canonical_input := public.profile_review_agent_input_canonical_json(
    target_revision_id
  );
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
      message = 'Profile Review Agent enqueue could not resolve an idempotent run';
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

create or replace function public.load_profile_review_agent_claimed_source(
  target_run_id uuid,
  target_lease_token uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  run_record public.profile_review_agent_runs%rowtype;
  revision_record record;
  material jsonb;
  current_hash text;
begin
  perform public.profile_review_agent_require_service_role();

  select *
    into run_record
  from public.profile_review_agent_runs candidate
  where candidate.id = target_run_id
  for share;

  if run_record.id is null
    or run_record.status <> 'running'
    or run_record.lease_token is distinct from target_lease_token
    or run_record.lease_expires_at <= clock_timestamp()
    or run_record.provider_request_started_at is not null then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent lease unavailable';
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
  where revision.id = run_record.profile_revision_id
  for share of revision, profile;

  if revision_record.id is null
    or revision_record.business_ai_profile_id <>
      run_record.business_ai_profile_id
    or revision_record.organization_id <> run_record.organization_id
    or revision_record.location_id <> run_record.location_id
    or revision_record.version_number <> run_record.revision_version
    or revision_record.status = 'draft'
    or revision_record.submitted_at is null then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent tenant integrity check failed';
  end if;

  material := public.profile_review_agent_input_material_jsonb(
    run_record.profile_revision_id
  );
  current_hash := public.compute_profile_review_agent_input_sha256(
    run_record.profile_revision_id
  );
  if material is null
    or current_hash is distinct from run_record.input_snapshot_sha256 then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent input snapshot changed';
  end if;

  return jsonb_build_object(
    'profileRevisionId', run_record.profile_revision_id,
    'businessAiProfileId', run_record.business_ai_profile_id,
    'organizationId', run_record.organization_id,
    'locationId', run_record.location_id,
    'revisionVersion', run_record.revision_version,
    'submittedAt', revision_record.submitted_at,
    'normalizedProfile', material,
    'inputSnapshotSha256', run_record.input_snapshot_sha256
  );
end;
$$;

create or replace function public.claim_profile_review_agent_runs(
  target_environment public.feature_flag_environment,
  worker_id text,
  batch_size integer default 1,
  lease_seconds integer default 120
)
returns setof jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  gate_enabled boolean;
begin
  perform public.profile_review_agent_require_service_role();

  if nullif(trim(worker_id), '') is null or length(worker_id) > 200 then
    raise exception using
      errcode = '22023',
      message = 'Invalid Profile Review Agent worker identifier';
  end if;
  if batch_size is null or batch_size not between 1 and 25 then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent claim batch must be between 1 and 25';
  end if;
  if lease_seconds is null or lease_seconds not between 120 and 900 then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent lease must be between 120 and 900 seconds';
  end if;

  select setting.shadow_enabled
    into gate_enabled
  from public.profile_review_agent_settings setting
  where setting.environment = target_environment
  for share;

  if gate_enabled is not true then
    return;
  end if;

  return query
  with candidates as (
    select candidate.id
    from public.profile_review_agent_runs candidate
    where candidate.environment = target_environment
      and (
        (
          candidate.status = 'queued'
          and candidate.available_at <= clock_timestamp()
        )
        or (
          candidate.status = 'running'
          and candidate.lease_expires_at <= clock_timestamp()
          and candidate.provider_request_started_at is null
        )
      )
    order by
      case when candidate.status = 'running' then 0 else 1 end,
      coalesce(candidate.lease_expires_at, candidate.available_at),
      candidate.queued_at,
      candidate.id
    for update skip locked
    limit batch_size
  ),
  claimed as (
    update public.profile_review_agent_runs run
    set
      status = 'running',
      started_at = coalesce(run.started_at, clock_timestamp()),
      lease_token = gen_random_uuid(),
      lease_owner = trim(worker_id),
      leased_at = clock_timestamp(),
      lease_expires_at = clock_timestamp() + make_interval(secs => lease_seconds),
      attempt_count = run.attempt_count + 1,
      updated_at = clock_timestamp()
    from candidates
    where run.id = candidates.id
    returning run.*
  ),
  event_rows as (
    insert into public.profile_review_agent_events (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id,
      event_type,
      actor_type,
      metadata
    )
    select
      claimed.id,
      claimed.profile_revision_id,
      claimed.business_ai_profile_id,
      claimed.organization_id,
      claimed.location_id,
      'run.claimed',
      'worker',
      jsonb_build_object(
        'attempt_number', claimed.attempt_count,
        'lease_owner', claimed.lease_owner
      )
    from claimed
    returning id
  )
  select jsonb_build_object(
    'run_id', claimed.id,
    'lease_token', claimed.lease_token,
    'lease_expires_at', claimed.lease_expires_at,
    'attempt_number', claimed.attempt_count,
    'environment', claimed.environment,
    'profile_revision_id', claimed.profile_revision_id,
    'business_ai_profile_id', claimed.business_ai_profile_id,
    'organization_id', claimed.organization_id,
    'location_id', claimed.location_id,
    'revision_version', claimed.revision_version,
    'input_snapshot_sha256', claimed.input_snapshot_sha256,
    'configuration_fingerprint', claimed.configuration_fingerprint,
    'provider', claimed.provider,
    'requested_model', claimed.requested_model,
    'reasoning_effort', claimed.reasoning_effort,
    'max_output_tokens', claimed.max_output_tokens,
    'store_enabled', claimed.store_enabled,
    'tools_enabled', claimed.tools_enabled,
    'automatic_fallback_enabled', claimed.automatic_fallback_enabled,
    'contract_version', claimed.contract_version,
    'prompt_version', claimed.prompt_version,
    'input_schema_version', claimed.input_schema_version,
    'output_schema_version', claimed.output_schema_version,
    'rules_version', claimed.rules_version
  )
  from claimed
  cross join lateral (
    select count(*) as inserted_event_count
    from event_rows
  ) audit_guard
  where audit_guard.inserted_event_count = (select count(*) from claimed);
end;
$$;

create or replace function public.renew_profile_review_agent_lease(
  target_run_id uuid,
  target_lease_token uuid,
  lease_seconds integer default 120
)
returns timestamptz
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  run_record public.profile_review_agent_runs%rowtype;
begin
  perform public.profile_review_agent_require_service_role();

  if lease_seconds is null or lease_seconds not between 120 and 900 then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent lease must be between 120 and 900 seconds';
  end if;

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

  update public.profile_review_agent_runs
  set
    leased_at = clock_timestamp(),
    lease_expires_at = clock_timestamp() + make_interval(secs => lease_seconds),
    updated_at = clock_timestamp()
  where id = run_record.id
  returning lease_expires_at into run_record.lease_expires_at;

  return run_record.lease_expires_at;
end;
$$;

create or replace function public.record_profile_review_agent_input(
  target_run_id uuid,
  target_lease_token uuid,
  normalized_snapshot jsonb,
  provider_projection jsonb
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  run_record public.profile_review_agent_runs%rowtype;
  current_hash text;
  normalized_snapshot_hash text;
  provider_projection_hash text;
begin
  perform public.profile_review_agent_require_service_role();

  if jsonb_typeof(normalized_snapshot) is distinct from 'object'
    or jsonb_typeof(provider_projection) is distinct from 'object' then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent input projections must be JSON objects';
  end if;
  if octet_length(normalized_snapshot::text) > 131072
    or octet_length(provider_projection::text) > 131072 then
    raise exception using
      errcode = '22001',
      message = 'Profile Review Agent input exceeds the approved limit';
  end if;

  select *
    into run_record
  from public.profile_review_agent_runs candidate
  where candidate.id = target_run_id
  for update;

  if run_record.id is null
    or run_record.status <> 'running'
    or run_record.lease_token is distinct from target_lease_token
    or run_record.lease_expires_at <= clock_timestamp()
    or run_record.provider_request_started_at is not null then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent lease unavailable';
  end if;

  current_hash := public.compute_profile_review_agent_input_sha256(
    run_record.profile_revision_id
  );
  if current_hash is distinct from run_record.input_snapshot_sha256 then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent input snapshot changed';
  end if;

  if (
    normalized_snapshot ?& array[
      'profileRevisionId',
      'businessAiProfileId',
      'organizationId',
      'locationId',
      'revisionVersion',
      'submittedAt',
      'normalizedProfile',
      'inputSnapshotSha256'
    ]
    and normalized_snapshot - array[
      'profileRevisionId',
      'businessAiProfileId',
      'organizationId',
      'locationId',
      'revisionVersion',
      'submittedAt',
      'normalizedProfile',
      'inputSnapshotSha256'
    ] = '{}'::jsonb
    and normalized_snapshot ->> 'profileRevisionId' =
      run_record.profile_revision_id::text
    and normalized_snapshot ->> 'businessAiProfileId' =
      run_record.business_ai_profile_id::text
    and normalized_snapshot ->> 'organizationId' =
      run_record.organization_id::text
    and normalized_snapshot ->> 'locationId' =
      run_record.location_id::text
    and jsonb_typeof(normalized_snapshot -> 'revisionVersion') = 'number'
    and normalized_snapshot ->> 'revisionVersion' =
      run_record.revision_version::text
    and jsonb_typeof(normalized_snapshot -> 'submittedAt') = 'string'
    and nullif(trim(normalized_snapshot ->> 'submittedAt'), '') is not null
    and jsonb_typeof(normalized_snapshot -> 'normalizedProfile') = 'object'
    and normalized_snapshot ->> 'inputSnapshotSha256' =
      run_record.input_snapshot_sha256
  ) is not true then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent normalized snapshot is invalid';
  end if;

  if (
    provider_projection ?& array[
      'input_schema_version',
      'verticals',
      'profile_fields',
      'deterministic_findings'
    ]
    and provider_projection - array[
      'input_schema_version',
      'verticals',
      'profile_fields',
      'deterministic_findings'
    ] = '{}'::jsonb
    and provider_projection ->> 'input_schema_version' =
      run_record.input_schema_version
    and jsonb_typeof(provider_projection -> 'verticals') = 'array'
    and jsonb_typeof(provider_projection -> 'profile_fields') = 'array'
    and jsonb_typeof(provider_projection -> 'deterministic_findings') = 'array'
  ) is not true then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent provider projection is invalid';
  end if;

  normalized_snapshot_hash := encode(
    extensions.digest(
      convert_to(
        public.profile_review_agent_canonical_json(normalized_snapshot),
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );
  provider_projection_hash := encode(
    extensions.digest(
      convert_to(
        public.profile_review_agent_canonical_json(provider_projection),
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );

  insert into public.profile_review_agent_run_details (
    run_id,
    profile_revision_id,
    business_ai_profile_id,
    organization_id,
    location_id,
    normalized_snapshot,
    normalized_snapshot_sha256,
    provider_projection,
    provider_projection_sha256
  ) values (
    run_record.id,
    run_record.profile_revision_id,
    run_record.business_ai_profile_id,
    run_record.organization_id,
    run_record.location_id,
    normalized_snapshot,
    normalized_snapshot_hash,
    provider_projection,
    provider_projection_hash
  )
  on conflict (run_id) do update
  set
    normalized_snapshot = coalesce(
      public.profile_review_agent_run_details.normalized_snapshot,
      excluded.normalized_snapshot
    ),
    normalized_snapshot_sha256 = coalesce(
      public.profile_review_agent_run_details.normalized_snapshot_sha256,
      excluded.normalized_snapshot_sha256
    ),
    provider_projection = coalesce(
      public.profile_review_agent_run_details.provider_projection,
      excluded.provider_projection
    ),
    provider_projection_sha256 = coalesce(
      public.profile_review_agent_run_details.provider_projection_sha256,
      excluded.provider_projection_sha256
    ),
    updated_at = clock_timestamp()
  where (
      public.profile_review_agent_run_details.normalized_snapshot is null
      or public.profile_review_agent_run_details.normalized_snapshot
        is not distinct from excluded.normalized_snapshot
    )
    and (
      public.profile_review_agent_run_details.normalized_snapshot_sha256 is null
      or public.profile_review_agent_run_details.normalized_snapshot_sha256
        is not distinct from excluded.normalized_snapshot_sha256
    )
    and (
      public.profile_review_agent_run_details.provider_projection is null
      or public.profile_review_agent_run_details.provider_projection
        is not distinct from excluded.provider_projection
    )
    and (
      public.profile_review_agent_run_details.provider_projection_sha256 is null
      or public.profile_review_agent_run_details.provider_projection_sha256
        is not distinct from excluded.provider_projection_sha256
    );

  if not found then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent input is already recorded with different content';
  end if;

  return run_record.id;
end;
$$;

create or replace function public.mark_profile_review_agent_provider_started(
  target_run_id uuid,
  target_lease_token uuid
)
returns timestamptz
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

  if run_record.provider_request_started_at is not null then
    return run_record.provider_request_started_at;
  end if;

  started_value := clock_timestamp();
  update public.profile_review_agent_runs
  set
    provider_request_started_at = started_value,
    updated_at = started_value
  where id = run_record.id;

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

  return started_value;
end;
$$;

create or replace function public.cancel_profile_review_agent_run(
  target_run_id uuid,
  target_lease_token uuid,
  cancellation_reason text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  run_record public.profile_review_agent_runs%rowtype;
  finished_at timestamptz := clock_timestamp();
begin
  perform public.profile_review_agent_require_service_role();

  if cancellation_reason is null
    or cancellation_reason not in (
    'gate_disabled',
    'worker_shutdown',
    'operator_cancelled'
  ) then
    raise exception using
      errcode = '22023',
      message = 'Invalid Profile Review Agent cancellation reason';
  end if;

  select *
    into run_record
  from public.profile_review_agent_runs candidate
  where candidate.id = target_run_id
  for update;

  if run_record.status = 'cancelled' then
    return run_record.id;
  end if;

  if run_record.id is null
    or run_record.status <> 'running'
    or run_record.lease_token is distinct from target_lease_token
    or run_record.lease_expires_at <= finished_at
    or run_record.provider_request_started_at is not null then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent lease unavailable';
  end if;

  update public.profile_review_agent_runs
  set
    status = 'cancelled',
    recommended_result = 'unavailable',
    completed_at = finished_at,
    detail_expires_at = case
      when detail_retention_days is null then null
      else finished_at + make_interval(days => detail_retention_days)
    end,
    audit_expires_at = case
      when audit_retention_days is null then null
      else finished_at + make_interval(days => audit_retention_days)
    end,
    lease_token = null,
    lease_owner = null,
    leased_at = null,
    lease_expires_at = null,
    updated_at = finished_at
  where id = run_record.id;

  insert into public.profile_review_agent_events (
    run_id,
    profile_revision_id,
    business_ai_profile_id,
    organization_id,
    location_id,
    event_type,
    actor_type,
    metadata,
    occurred_at
  ) values (
    run_record.id,
    run_record.profile_revision_id,
    run_record.business_ai_profile_id,
    run_record.organization_id,
    run_record.location_id,
    'run.cancelled',
    'worker',
    jsonb_build_object(
      'reason', cancellation_reason,
      'attempt_number', run_record.attempt_count
    ),
    finished_at
  );

  return run_record.id;
end;
$$;

create or replace function public.fail_profile_review_agent_run(
  target_run_id uuid,
  target_lease_token uuid,
  failure_classification text,
  safe_summary text,
  provider_http_status integer default null,
  safe_detail jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  run_record public.profile_review_agent_runs%rowtype;
  finished_at timestamptz := clock_timestamp();
  disallowed_detail_key text;
begin
  perform public.profile_review_agent_require_service_role();

  if failure_classification is null
    or failure_classification not in (
    'configuration_missing',
    'gate_disabled',
    'tenant_integrity_failed',
    'revision_not_submitted',
    'snapshot_changed',
    'input_invalid',
    'input_too_large',
    'provider_auth',
    'provider_rate_limit',
    'provider_timeout',
    'provider_http_4xx',
    'provider_http_5xx',
    'provider_network',
    'provider_refusal',
    'provider_content_filter',
    'provider_incomplete',
    'provider_empty',
    'actual_model_mismatch',
    'output_schema_invalid',
    'evidence_validation_failed',
    'persistence_failed',
    'lease_expired',
    'ambiguous_provider_outcome',
    'unknown'
  ) then
    raise exception using
      errcode = '22023',
      message = 'Invalid Profile Review Agent failure classification';
  end if;
  if nullif(trim(safe_summary), '') is null or length(safe_summary) > 500 then
    raise exception using
      errcode = '22023',
      message = 'Invalid Profile Review Agent safe failure summary';
  end if;
  if provider_http_status is not null
    and provider_http_status not between 100 and 599 then
    raise exception using
      errcode = '22023',
      message = 'Invalid provider HTTP status';
  end if;
  if jsonb_typeof(safe_detail) is distinct from 'object'
    or octet_length(safe_detail::text) > 8192 then
    raise exception using
      errcode = '22023',
      message = 'Invalid Profile Review Agent safe failure detail';
  end if;

  select detail_key
    into disallowed_detail_key
  from jsonb_object_keys(safe_detail) detail_key
  where detail_key not in (
    'stage',
    'code',
    'message',
    'retryable',
    'validation_rule',
    'attempt_number'
  )
  limit 1;
  if disallowed_detail_key is not null then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent failure detail contains a disallowed key';
  end if;

  select *
    into run_record
  from public.profile_review_agent_runs candidate
  where candidate.id = target_run_id
  for update;

  if run_record.id is null
    or run_record.status <> 'running'
    or run_record.lease_token is distinct from target_lease_token
    or run_record.lease_expires_at <= finished_at then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent lease unavailable';
  end if;

  insert into public.profile_review_agent_failures (
    run_id,
    profile_revision_id,
    business_ai_profile_id,
    organization_id,
    location_id,
    attempt_number,
    classification,
    provider_http_status,
    safe_summary,
    safe_detail,
    occurred_at
  ) values (
    run_record.id,
    run_record.profile_revision_id,
    run_record.business_ai_profile_id,
    run_record.organization_id,
    run_record.location_id,
    run_record.attempt_count,
    failure_classification,
    provider_http_status,
    trim(safe_summary),
    safe_detail,
    finished_at
  );

  insert into public.profile_review_agent_run_details (
    run_id,
    profile_revision_id,
    business_ai_profile_id,
    organization_id,
    location_id,
    safe_failure_detail
  ) values (
    run_record.id,
    run_record.profile_revision_id,
    run_record.business_ai_profile_id,
    run_record.organization_id,
    run_record.location_id,
    safe_detail
  )
  on conflict (run_id) do update
  set
    safe_failure_detail = excluded.safe_failure_detail,
    updated_at = finished_at;

  update public.profile_review_agent_runs
  set
    status = 'failed',
    lease_token = null,
    lease_owner = null,
    leased_at = null,
    lease_expires_at = null,
    completed_at = finished_at,
    detail_expires_at = case
      when detail_retention_days is null then null
      else finished_at + make_interval(days => detail_retention_days)
    end,
    audit_expires_at = case
      when audit_retention_days is null then null
      else finished_at + make_interval(days => audit_retention_days)
    end,
    recommended_result = 'unavailable',
    failure_classification = fail_profile_review_agent_run.failure_classification,
    provider_http_status = fail_profile_review_agent_run.provider_http_status,
    updated_at = finished_at
  where id = run_record.id;

  insert into public.profile_review_agent_events (
    run_id,
    profile_revision_id,
    business_ai_profile_id,
    organization_id,
    location_id,
    event_type,
    actor_type,
    metadata,
    occurred_at
  ) values (
    run_record.id,
    run_record.profile_revision_id,
    run_record.business_ai_profile_id,
    run_record.organization_id,
    run_record.location_id,
    'run.failed',
    'worker',
    jsonb_build_object(
      'classification', failure_classification,
      'attempt_number', run_record.attempt_count
    ),
    finished_at
  );

  return run_record.id;
end;
$$;

create or replace function public.reconcile_expired_profile_review_agent_runs(
  target_environment public.feature_flag_environment,
  batch_size integer default 25
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  reconciled_count integer;
  reconcile_time timestamptz := clock_timestamp();
begin
  perform public.profile_review_agent_require_service_role();

  if batch_size is null or batch_size not between 1 and 100 then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent reconcile batch must be between 1 and 100';
  end if;

  with candidates as (
    select
      candidate.id,
      case
        when candidate.provider_request_started_at is not null
          then 'failed'
        else 'cancelled'
      end as terminal_status
    from public.profile_review_agent_runs candidate
    join public.profile_review_agent_settings setting
      on setting.environment = candidate.environment
    where candidate.environment = target_environment
      and candidate.status = 'running'
      and candidate.lease_expires_at <= reconcile_time
      and (
        candidate.provider_request_started_at is not null
        or setting.shadow_enabled is not true
    )
    order by candidate.lease_expires_at, candidate.id
    for update of candidate skip locked
    limit batch_size
  ),
  reconciled_runs as (
    update public.profile_review_agent_runs run
    set
      status = candidates.terminal_status,
      lease_token = null,
      lease_owner = null,
      leased_at = null,
      lease_expires_at = null,
      completed_at = reconcile_time,
      detail_expires_at = case
        when run.detail_retention_days is null then null
        else reconcile_time + make_interval(days => run.detail_retention_days)
      end,
      audit_expires_at = case
        when run.audit_retention_days is null then null
        else reconcile_time + make_interval(days => run.audit_retention_days)
      end,
      recommended_result = 'unavailable',
      failure_classification = case
        when candidates.terminal_status = 'failed'
          then 'ambiguous_provider_outcome'
        else null
      end,
      updated_at = reconcile_time
    from candidates
    where run.id = candidates.id
    returning run.*
  ),
  failure_rows as (
    insert into public.profile_review_agent_failures (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id,
      attempt_number,
      classification,
      safe_summary,
      safe_detail
    )
    select
      reconciled.id,
      reconciled.profile_revision_id,
      reconciled.business_ai_profile_id,
      reconciled.organization_id,
      reconciled.location_id,
      reconciled.attempt_count,
      'ambiguous_provider_outcome',
      'The worker lease expired after the provider request began.',
      jsonb_build_object(
        'stage', 'provider_request',
        'code', 'lease_expired_after_provider_start',
        'retryable', false,
        'attempt_number', reconciled.attempt_count
      )
    from reconciled_runs reconciled
    where reconciled.status = 'failed'
    returning id
  ),
  event_rows as (
    insert into public.profile_review_agent_events (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id,
      event_type,
      actor_type,
      metadata
    )
    select
      reconciled.id,
      reconciled.profile_revision_id,
      reconciled.business_ai_profile_id,
      reconciled.organization_id,
      reconciled.location_id,
      case
        when reconciled.status = 'failed' then 'run.failed'
        else 'run.cancelled'
      end,
      'worker',
      case
        when reconciled.status = 'failed' then
          jsonb_build_object(
            'classification', 'ambiguous_provider_outcome',
            'attempt_number', reconciled.attempt_count
          )
        else
          jsonb_build_object(
            'reason', 'gate_disabled',
            'attempt_number', reconciled.attempt_count
          )
      end
    from reconciled_runs reconciled
    returning id
  )
  select count(*)::integer
    into reconciled_count
  from reconciled_runs
  where
    (select count(*) from failure_rows) = (
      select count(*)
      from reconciled_runs reconciled
      where reconciled.status = 'failed'
    )
    and (select count(*) from event_rows) =
      (select count(*) from reconciled_runs);

  return coalesce(reconciled_count, 0);
end;
$$;

create or replace function public.complete_profile_review_agent_run(
  target_run_id uuid,
  target_lease_token uuid,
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
set search_path = pg_catalog, public, auth, extensions
as $$
declare
  run_record public.profile_review_agent_runs%rowtype;
  current_hash text;
  finding_value jsonb;
  evidence_value jsonb;
  finding_id uuid;
  finding_identity text;
  related_refs jsonb;
  evidence_items jsonb;
  finding_ordinal integer := 0;
  evidence_ordinal integer;
  model_finding_count integer;
  deterministic_finding_count integer;
  finished_at timestamptz := clock_timestamp();
  derived_result text;
begin
  perform public.profile_review_agent_require_service_role();

  if nullif(trim(returned_model), '') is null then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent actual model is required';
  end if;
  if nullif(trim(provider_response_id), '') is null
    or length(provider_response_id) > 255 then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent provider response identifier is invalid';
  end if;
  if nullif(trim(assessment_summary), '') is null
    or length(assessment_summary) > 600 then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent assessment summary is invalid';
  end if;
  if finding_limit_reached is null then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent finding-limit marker is required';
  end if;
  if finding_limit_reached is null then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent finding-limit state is required';
  end if;
  if jsonb_typeof(submitted_findings) is distinct from 'array'
    or jsonb_array_length(submitted_findings) > 75 then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent findings are invalid';
  end if;
  if jsonb_typeof(valid_model_output) is distinct from 'object'
    or octet_length(valid_model_output::text) > 131072 then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent validated output is invalid';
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

  select
    count(*) filter (where item.value ->> 'source' = 'model')::integer,
    count(*) filter (where item.value ->> 'source' = 'deterministic')::integer
    into model_finding_count, deterministic_finding_count
  from jsonb_array_elements(submitted_findings) item;

  if model_finding_count > 25 or deterministic_finding_count > 50
    or model_finding_count + deterministic_finding_count
      <> jsonb_array_length(submitted_findings) then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent finding source limits are invalid';
  end if;

  select *
    into run_record
  from public.profile_review_agent_runs candidate
  where candidate.id = target_run_id
  for update;

  if run_record.id is null
    or run_record.status <> 'running'
    or run_record.lease_token is distinct from target_lease_token
    or run_record.lease_expires_at <= clock_timestamp()
    or run_record.provider_request_started_at is null then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent lease unavailable';
  end if;

  if returned_model <> run_record.requested_model then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent actual model does not match the approved model';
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

  current_hash := public.compute_profile_review_agent_input_sha256(
    run_record.profile_revision_id
  );
  if current_hash is distinct from run_record.input_snapshot_sha256 then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent input snapshot changed';
  end if;

  for finding_value in
    select item.value
    from jsonb_array_elements(submitted_findings) item
  loop
    finding_ordinal := finding_ordinal + 1;
    related_refs := coalesce(finding_value -> 'related_field_refs', '[]'::jsonb);
    evidence_items := coalesce(finding_value -> 'evidence', '[]'::jsonb);

    if jsonb_typeof(finding_value) is distinct from 'object'
      or finding_value ->> 'source' is null
      or finding_value ->> 'source' not in ('deterministic', 'model')
      or nullif(trim(finding_value ->> 'code'), '') is null
      or nullif(trim(finding_value ->> 'issue_kind'), '') is null
      or nullif(trim(finding_value ->> 'category'), '') is null
      or nullif(trim(finding_value ->> 'severity'), '') is null
      or nullif(trim(finding_value ->> 'vertical'), '') is null
      or nullif(trim(finding_value ->> 'title'), '') is null
      or length(finding_value ->> 'title') > 160
      or nullif(trim(finding_value ->> 'explanation'), '') is null
      or length(finding_value ->> 'explanation') > 1200
      or finding_value ->> 'requested_correction' is null
      or length(finding_value ->> 'requested_correction') > 1000
      or (
        finding_value ->> 'severity' in ('blocker', 'warning')
        and nullif(trim(finding_value ->> 'requested_correction'), '') is null
      )
      or jsonb_typeof(finding_value -> 'requires_human_confirmation')
        is distinct from 'boolean'
      or nullif(trim(finding_value ->> 'primary_field_ref'), '') is null
      or jsonb_typeof(related_refs) is distinct from 'array'
      or jsonb_array_length(related_refs) > 5
      or exists (
        select 1
        from jsonb_array_elements(related_refs) related
        where jsonb_typeof(related.value) <> 'string'
          or nullif(trim(related.value #>> '{}'), '') is null
      )
      or jsonb_typeof(evidence_items) is distinct from 'array'
      or jsonb_array_length(evidence_items) not between 1 and 3 then
      raise exception using
        errcode = '22023',
        message = 'Profile Review Agent finding failed structural validation';
    end if;

    finding_identity := encode(
      extensions.digest(
        convert_to(
          jsonb_build_object(
            'code', finding_value ->> 'code',
            'primary_field_ref', finding_value ->> 'primary_field_ref',
            'related_field_refs', coalesce(
              (
                select jsonb_agg(related.value order by related.value #>> '{}')
                from jsonb_array_elements(related_refs) related
              ),
              '[]'::jsonb
            ),
            'evidence', evidence_items
          )::text,
          'UTF8'
        ),
        'sha256'
      ),
      'hex'
    );

    insert into public.profile_review_agent_findings (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id,
      ordinal,
      source,
      finding_identity,
      code,
      issue_kind,
      category,
      severity,
      vertical,
      title,
      explanation,
      requested_correction,
      requires_human_confirmation,
      primary_field_ref,
      related_field_refs
    ) values (
      run_record.id,
      run_record.profile_revision_id,
      run_record.business_ai_profile_id,
      run_record.organization_id,
      run_record.location_id,
      finding_ordinal,
      finding_value ->> 'source',
      finding_identity,
      finding_value ->> 'code',
      finding_value ->> 'issue_kind',
      finding_value ->> 'category',
      finding_value ->> 'severity',
      finding_value ->> 'vertical',
      finding_value ->> 'title',
      finding_value ->> 'explanation',
      finding_value ->> 'requested_correction',
      (finding_value ->> 'requires_human_confirmation')::boolean,
      finding_value ->> 'primary_field_ref',
      related_refs
    )
    returning id into finding_id;

    evidence_ordinal := 0;
    for evidence_value in
      select item.value
      from jsonb_array_elements(evidence_items) item
    loop
      evidence_ordinal := evidence_ordinal + 1;
      if jsonb_typeof(evidence_value) is distinct from 'object'
        or evidence_value ->> 'kind' is null
        or evidence_value ->> 'kind' not in ('quoted_text', 'missing_field')
        or nullif(trim(evidence_value ->> 'field_ref'), '') is null
        or evidence_value ->> 'excerpt' is null
        or (
          evidence_value ->> 'kind' = 'quoted_text'
          and nullif(evidence_value ->> 'excerpt', '') is null
        )
        or (
          evidence_value ->> 'kind' = 'missing_field'
          and evidence_value ->> 'excerpt' <> ''
        ) then
        raise exception using
          errcode = '22023',
          message = 'Profile Review Agent evidence failed structural validation';
      end if;

      insert into public.profile_review_agent_evidence (
        finding_id,
        run_id,
        profile_revision_id,
        business_ai_profile_id,
        organization_id,
        location_id,
        ordinal,
        kind,
        field_ref,
        excerpt
      ) values (
        finding_id,
        run_record.id,
        run_record.profile_revision_id,
        run_record.business_ai_profile_id,
        run_record.organization_id,
        run_record.location_id,
        evidence_ordinal,
        evidence_value ->> 'kind',
        evidence_value ->> 'field_ref',
        evidence_value ->> 'excerpt'
      );
    end loop;
  end loop;

  if exists (
    select 1
    from public.profile_review_agent_findings finding
    where finding.run_id = run_record.id
      and finding.severity = 'blocker'
  ) then
    derived_result := 'changes_required';
  elsif finding_limit_reached or exists (
    select 1
    from public.profile_review_agent_findings finding
    where finding.run_id = run_record.id
      and finding.severity = 'warning'
  ) then
    derived_result := 'human_review';
  else
    derived_result := 'pass';
  end if;

  update public.profile_review_agent_run_details
  set
    valid_model_output = complete_profile_review_agent_run.valid_model_output,
    assessment_summary = trim(complete_profile_review_agent_run.assessment_summary),
    updated_at = finished_at
  where run_id = run_record.id;

  if not found then
    raise exception using
      errcode = '55000',
      message = 'Profile Review Agent validated input is required';
  end if;

  update public.profile_review_agent_runs
  set
    status = 'succeeded',
    lease_token = null,
    lease_owner = null,
    leased_at = null,
    lease_expires_at = null,
    completed_at = finished_at,
    detail_expires_at = case
      when detail_retention_days is null then null
      else finished_at + make_interval(days => detail_retention_days)
    end,
    audit_expires_at = case
      when audit_retention_days is null then null
      else finished_at + make_interval(days => audit_retention_days)
    end,
    recommended_result = derived_result,
    finding_limit_reached = complete_profile_review_agent_run.finding_limit_reached,
    actual_model = returned_model,
    provider_response_id = trim(complete_profile_review_agent_run.provider_response_id),
    input_tokens = complete_profile_review_agent_run.input_tokens,
    cached_input_tokens = complete_profile_review_agent_run.cached_input_tokens,
    output_tokens = complete_profile_review_agent_run.output_tokens,
    reasoning_tokens = complete_profile_review_agent_run.reasoning_tokens,
    total_tokens = complete_profile_review_agent_run.total_tokens,
    duration_ms = complete_profile_review_agent_run.duration_ms,
    updated_at = finished_at
  where id = run_record.id;

  insert into public.profile_review_agent_events (
    run_id,
    profile_revision_id,
    business_ai_profile_id,
    organization_id,
    location_id,
    event_type,
    actor_type,
    metadata,
    occurred_at
  ) values (
    run_record.id,
    run_record.profile_revision_id,
    run_record.business_ai_profile_id,
    run_record.organization_id,
    run_record.location_id,
    'run.succeeded',
    'worker',
    jsonb_build_object(
      'recommended_result', derived_result,
      'finding_count', finding_ordinal,
      'finding_limit_reached', finding_limit_reached,
      'attempt_number', run_record.attempt_count
    ),
    finished_at
  );

  return run_record.id;
end;
$$;

create or replace function public.purge_profile_review_agent_details(
  target_environment public.feature_flag_environment,
  batch_size integer default 100
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  purged_count integer;
  purge_time timestamptz := clock_timestamp();
begin
  perform public.profile_review_agent_require_service_role();

  if batch_size is null or batch_size not between 1 and 500 then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent retention batch must be between 1 and 500';
  end if;

  perform set_config(
    'caprilinks.profile_review_agent_retention_purge',
    'on',
    true
  );

  with candidates as (
    select candidate.id
    from public.profile_review_agent_runs candidate
    where candidate.environment = target_environment
      and candidate.status in ('succeeded', 'failed', 'cancelled')
      and candidate.detail_expires_at is not null
      and candidate.detail_expires_at <= purge_time
      and candidate.details_purged_at is null
    order by candidate.detail_expires_at, candidate.id
    for update skip locked
    limit batch_size
  ),
  deleted_details as (
    delete from public.profile_review_agent_run_details detail
    using candidates
    where detail.run_id = candidates.id
    returning detail.run_id
  ),
  deleted_evidence as (
    delete from public.profile_review_agent_evidence evidence
    using candidates
    where evidence.run_id = candidates.id
    returning evidence.run_id
  ),
  purged_failures as (
    update public.profile_review_agent_failures failure
    set
      safe_summary = null,
      safe_detail = null,
      content_purged_at = purge_time
    from candidates
    where failure.run_id = candidates.id
      and failure.content_purged_at is null
    returning failure.run_id
  ),
  purged_findings as (
    update public.profile_review_agent_findings finding
    set
      title = null,
      explanation = null,
      requested_correction = null,
      content_purged_at = purge_time
    from candidates
    where finding.run_id = candidates.id
      and finding.content_purged_at is null
    returning finding.run_id
  ),
  purged_dispositions as (
    update public.profile_review_agent_dispositions disposition
    set
      note = null,
      note_purged_at = purge_time
    from candidates
    where disposition.run_id = candidates.id
      and disposition.note_purged_at is null
    returning disposition.run_id
  ),
  purged_runs as (
    update public.profile_review_agent_runs run
    set
      details_purged_at = purge_time,
      updated_at = purge_time
    from candidates
    where run.id = candidates.id
    returning run.*
  ),
  event_rows as (
    insert into public.profile_review_agent_events (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id,
      event_type,
      actor_type,
      metadata,
      occurred_at
    )
    select
      purged.id,
      purged.profile_revision_id,
      purged.business_ai_profile_id,
      purged.organization_id,
      purged.location_id,
      'details.purged',
      'worker',
      jsonb_build_object(
        'policy_version', purged.policy_version,
        'detail_retention_days', purged.detail_retention_days
      ),
      purge_time
    from purged_runs purged
    returning id
  )
  select count(*)::integer
    into purged_count
  from purged_runs
  where (select count(*) from event_rows) = (select count(*) from purged_runs);

  return coalesce(purged_count, 0);
end;
$$;

create or replace function public.purge_profile_review_agent_audit(
  target_environment public.feature_flag_environment,
  batch_size integer default 100
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  purged_count integer;
  purge_time timestamptz := clock_timestamp();
begin
  perform public.profile_review_agent_require_service_role();

  if batch_size is null or batch_size not between 1 and 500 then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent audit purge batch must be between 1 and 500';
  end if;

  perform set_config(
    'caprilinks.profile_review_agent_audit_purge',
    'on',
    true
  );

  with candidates as (
    select candidate.id
    from public.profile_review_agent_runs candidate
    where candidate.environment = target_environment
      and candidate.status in ('succeeded', 'failed', 'cancelled')
      and candidate.audit_expires_at is not null
      and candidate.audit_expires_at <= purge_time
    order by candidate.audit_expires_at, candidate.id
    for update skip locked
    limit batch_size
  ),
  purged_runs as (
    delete from public.profile_review_agent_runs run
    using candidates
    where run.id = candidates.id
    returning run.id
  )
  select count(*)::integer
    into purged_count
  from purged_runs;

  return coalesce(purged_count, 0);
end;
$$;

create or replace function public.list_profile_review_agent_runs(
  target_revision_id uuid default null,
  result_limit integer default 100
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  actor_role text;
  run_record public.profile_review_agent_runs%rowtype;
  result_rows jsonb := '[]'::jsonb;
begin
  actor_role := public.profile_review_agent_require_manager();

  if result_limit is null or result_limit not between 1 and 100 then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent result limit must be between 1 and 100';
  end if;

  for run_record in
    select candidate.*
    from public.profile_review_agent_runs candidate
    where target_revision_id is null
       or candidate.profile_revision_id = target_revision_id
    order by candidate.created_at desc, candidate.id
    limit result_limit
  loop
    insert into public.profile_review_agent_events (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id,
      event_type,
      actor_type,
      actor_user_id,
      actor_platform_role,
      metadata
    ) values (
      run_record.id,
      run_record.profile_revision_id,
      run_record.business_ai_profile_id,
      run_record.organization_id,
      run_record.location_id,
      'run.viewed',
      'user',
      auth.uid(),
      actor_role,
      jsonb_build_object('view', 'list')
    );

    result_rows := result_rows || jsonb_build_array(
      jsonb_build_object(
        'id', run_record.id,
        'environment', run_record.environment,
        'organization_id', run_record.organization_id,
        'location_id', run_record.location_id,
        'business_ai_profile_id', run_record.business_ai_profile_id,
        'profile_revision_id', run_record.profile_revision_id,
        'revision_version', run_record.revision_version,
        'trigger_kind', run_record.trigger_kind,
        'status', run_record.status,
        'recommended_result', run_record.recommended_result,
        'finding_limit_reached', run_record.finding_limit_reached,
        'requested_model', run_record.requested_model,
        'actual_model', run_record.actual_model,
        'prompt_version', run_record.prompt_version,
        'input_schema_version', run_record.input_schema_version,
        'output_schema_version', run_record.output_schema_version,
        'rules_version', run_record.rules_version,
        'failure_classification', run_record.failure_classification,
        'queued_at', run_record.queued_at,
        'started_at', run_record.started_at,
        'completed_at', run_record.completed_at,
        'details_purged_at', run_record.details_purged_at,
        'is_stale', exists (
          select 1
          from public.business_ai_profile_revisions newer_revision
          where newer_revision.business_ai_profile_id = run_record.business_ai_profile_id
            and newer_revision.version_number > run_record.revision_version
            and newer_revision.submitted_at is not null
        )
      )
    );
  end loop;

  return result_rows;
end;
$$;

create or replace function public.get_profile_review_agent_run(
  target_run_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  actor_role text;
  run_record public.profile_review_agent_runs%rowtype;
  result_value jsonb;
begin
  actor_role := public.profile_review_agent_require_manager();

  select *
    into run_record
  from public.profile_review_agent_runs candidate
  where candidate.id = target_run_id;

  if run_record.id is null then
    raise exception using
      errcode = 'P0002',
      message = 'Profile Review Agent resource unavailable';
  end if;

  insert into public.profile_review_agent_events (
    run_id,
    profile_revision_id,
    business_ai_profile_id,
    organization_id,
    location_id,
    event_type,
    actor_type,
    actor_user_id,
    actor_platform_role,
    metadata
  ) values (
    run_record.id,
    run_record.profile_revision_id,
    run_record.business_ai_profile_id,
    run_record.organization_id,
    run_record.location_id,
    'run.viewed',
    'user',
    auth.uid(),
    actor_role,
    jsonb_build_object('view', 'detail')
  );

  insert into public.profile_review_agent_events (
    run_id,
    profile_revision_id,
    business_ai_profile_id,
    organization_id,
    location_id,
    event_type,
    actor_type,
    actor_user_id,
    actor_platform_role,
    metadata
  ) values (
    run_record.id,
    run_record.profile_revision_id,
    run_record.business_ai_profile_id,
    run_record.organization_id,
    run_record.location_id,
    'findings.viewed',
    'user',
    auth.uid(),
    actor_role,
    jsonb_build_object('view', 'detail')
  );

  select jsonb_build_object(
    'run', jsonb_build_object(
      'id', run_record.id,
      'environment', run_record.environment,
      'organization_id', run_record.organization_id,
      'location_id', run_record.location_id,
      'business_ai_profile_id', run_record.business_ai_profile_id,
      'profile_revision_id', run_record.profile_revision_id,
      'revision_version', run_record.revision_version,
      'trigger_kind', run_record.trigger_kind,
      'requested_by_user_id', run_record.requested_by_user_id,
      'manual_request_id', run_record.manual_request_id,
      'retry_of_run_id', run_record.retry_of_run_id,
      'status', run_record.status,
      'input_snapshot_sha256', run_record.input_snapshot_sha256,
      'configuration_fingerprint', run_record.configuration_fingerprint,
      'provider', run_record.provider,
      'requested_model', run_record.requested_model,
      'actual_model', run_record.actual_model,
      'provider_response_id', run_record.provider_response_id,
      'reasoning_effort', run_record.reasoning_effort,
      'max_output_tokens', run_record.max_output_tokens,
      'store_enabled', run_record.store_enabled,
      'tools_enabled', run_record.tools_enabled,
      'automatic_fallback_enabled', run_record.automatic_fallback_enabled,
      'contract_version', run_record.contract_version,
      'prompt_version', run_record.prompt_version,
      'input_schema_version', run_record.input_schema_version,
      'output_schema_version', run_record.output_schema_version,
      'rules_version', run_record.rules_version,
      'policy_version', run_record.policy_version,
      'recommended_result', run_record.recommended_result,
      'finding_limit_reached', run_record.finding_limit_reached,
      'failure_classification', run_record.failure_classification,
      'provider_http_status', run_record.provider_http_status,
      'input_tokens', run_record.input_tokens,
      'cached_input_tokens', run_record.cached_input_tokens,
      'output_tokens', run_record.output_tokens,
      'reasoning_tokens', run_record.reasoning_tokens,
      'total_tokens', run_record.total_tokens,
      'duration_ms', run_record.duration_ms,
      'queued_at', run_record.queued_at,
      'started_at', run_record.started_at,
      'provider_request_started_at', run_record.provider_request_started_at,
      'completed_at', run_record.completed_at,
      'detail_expires_at', run_record.detail_expires_at,
      'audit_expires_at', run_record.audit_expires_at,
      'details_purged_at', run_record.details_purged_at,
      'is_stale', exists (
        select 1
        from public.business_ai_profile_revisions newer_revision
        where newer_revision.business_ai_profile_id = run_record.business_ai_profile_id
          and newer_revision.version_number > run_record.revision_version
          and newer_revision.submitted_at is not null
      )
    ),
    'details', (
      select case
        when detail.run_id is null then null
        else jsonb_build_object(
          'normalized_snapshot', detail.normalized_snapshot,
          'provider_projection', detail.provider_projection,
          'valid_model_output', detail.valid_model_output,
          'assessment_summary', detail.assessment_summary,
          'safe_failure_detail', detail.safe_failure_detail,
          'manual_reason', detail.manual_reason
        )
      end
      from public.profile_review_agent_run_details detail
      where detail.run_id = run_record.id
    ),
    'findings', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', finding.id,
            'ordinal', finding.ordinal,
            'source', finding.source,
            'finding_identity', finding.finding_identity,
            'code', finding.code,
            'issue_kind', finding.issue_kind,
            'category', finding.category,
            'severity', finding.severity,
            'vertical', finding.vertical,
            'title', finding.title,
            'explanation', finding.explanation,
            'requested_correction', finding.requested_correction,
            'requires_human_confirmation', finding.requires_human_confirmation,
            'primary_field_ref', finding.primary_field_ref,
            'related_field_refs', finding.related_field_refs,
            'content_purged_at', finding.content_purged_at,
            'evidence', coalesce(
              (
                select jsonb_agg(
                  jsonb_build_object(
                    'id', evidence.id,
                    'ordinal', evidence.ordinal,
                    'kind', evidence.kind,
                    'field_ref', evidence.field_ref,
                    'excerpt', evidence.excerpt
                  )
                  order by evidence.ordinal
                )
                from public.profile_review_agent_evidence evidence
                where evidence.finding_id = finding.id
              ),
              '[]'::jsonb
            ),
            'dispositions', coalesce(
              (
                select jsonb_agg(
                  jsonb_build_object(
                    'id', disposition.id,
                    'sequence_number', disposition.sequence_number,
                    'disposition', disposition.disposition,
                    'note', disposition.note,
                    'note_purged_at', disposition.note_purged_at,
                    'actor_user_id', disposition.actor_user_id,
                    'actor_platform_role', disposition.actor_platform_role,
                    'supersedes_disposition_id', disposition.supersedes_disposition_id,
                    'created_at', disposition.created_at
                  )
                  order by disposition.sequence_number
                )
                from public.profile_review_agent_dispositions disposition
                where disposition.finding_id = finding.id
              ),
              '[]'::jsonb
            )
          )
          order by finding.ordinal
        )
        from public.profile_review_agent_findings finding
        where finding.run_id = run_record.id
      ),
      '[]'::jsonb
    ),
    'failures', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', failure.id,
            'attempt_number', failure.attempt_number,
            'classification', failure.classification,
            'provider_http_status', failure.provider_http_status,
            'safe_summary', failure.safe_summary,
            'safe_detail', failure.safe_detail,
            'occurred_at', failure.occurred_at
          )
          order by failure.occurred_at, failure.id
        )
        from public.profile_review_agent_failures failure
        where failure.run_id = run_record.id
      ),
      '[]'::jsonb
    )
  )
  into result_value;

  return result_value;
end;
$$;

create or replace function public.request_profile_review_agent_rerun(
  target_run_id uuid,
  target_manual_request_id uuid,
  reason text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth, extensions
as $$
declare
  actor_role text;
  actor_id uuid;
  parent_run public.profile_review_agent_runs%rowtype;
  existing_run public.profile_review_agent_runs%rowtype;
  setting public.profile_review_agent_settings%rowtype;
  revision_record record;
  canonical_input text;
  input_hash text;
  configuration_hash text;
  review_key text;
  manual_key text;
  created_run_id uuid;
  inserted_run boolean := false;
begin
  actor_role := public.profile_review_agent_require_manager();
  actor_id := auth.uid();

  if target_manual_request_id is null then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent manual request identifier is required';
  end if;
  if nullif(trim(reason), '') is null or length(reason) > 2000 then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent rerun reason must contain 1 to 2000 characters';
  end if;

  select *
    into existing_run
  from public.profile_review_agent_runs candidate
  where candidate.manual_request_id = target_manual_request_id;

  if existing_run.id is not null then
    if existing_run.retry_of_run_id = target_run_id
      and existing_run.requested_by_user_id = actor_id then
      return existing_run.id;
    end if;
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent manual request identifier is unavailable';
  end if;

  select *
    into parent_run
  from public.profile_review_agent_runs candidate
  where candidate.id = target_run_id
  for share;

  if parent_run.id is null then
    raise exception using
      errcode = 'P0002',
      message = 'Profile Review Agent resource unavailable';
  end if;

  select *
    into setting
  from public.profile_review_agent_settings candidate
  where candidate.environment = parent_run.environment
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
  where revision.id = parent_run.profile_revision_id
  for share of revision, profile;

  if revision_record.id is null
    or revision_record.business_ai_profile_id <> parent_run.business_ai_profile_id
    or revision_record.organization_id <> parent_run.organization_id
    or revision_record.location_id <> parent_run.location_id then
    raise exception using
      errcode = 'P0002',
      message = 'Profile Review Agent resource unavailable';
  end if;
  if revision_record.status = 'draft' or revision_record.submitted_at is null then
    raise exception using
      errcode = '55000',
      message = 'Profile revision is not formally submitted';
  end if;

  canonical_input := public.profile_review_agent_input_canonical_json(
    revision_record.id
  );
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
  manual_key := public.compute_profile_review_agent_manual_key(
    review_key,
    target_manual_request_id
  );

  insert into public.profile_review_agent_runs (
    environment,
    organization_id,
    location_id,
    business_ai_profile_id,
    profile_revision_id,
    revision_version,
    trigger_kind,
    requested_by_user_id,
    manual_request_id,
    retry_of_run_id,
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
    'manual',
    actor_id,
    target_manual_request_id,
    parent_run.id,
    'queued',
    input_hash,
    configuration_hash,
    review_key,
    manual_key,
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
  on conflict (manual_request_id) where manual_request_id is not null
  do nothing
  returning id into created_run_id;

  if created_run_id is not null then
    inserted_run := true;
  else
    select candidate.*
      into existing_run
    from public.profile_review_agent_runs candidate
    where candidate.manual_request_id = target_manual_request_id;
    if existing_run.id is null
      or existing_run.retry_of_run_id <> target_run_id
      or existing_run.requested_by_user_id <> actor_id then
      raise exception using
        errcode = '22023',
        message = 'Profile Review Agent manual request identifier is unavailable';
    end if;
    created_run_id := existing_run.id;
  end if;

  if inserted_run then
    insert into public.profile_review_agent_run_details (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id,
      manual_reason
    ) values (
      created_run_id,
      revision_record.id,
      revision_record.business_ai_profile_id,
      revision_record.organization_id,
      revision_record.location_id,
      trim(reason)
    );

    insert into public.profile_review_agent_events (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id,
      event_type,
      actor_type,
      actor_user_id,
      actor_platform_role,
      metadata
    ) values (
      created_run_id,
      revision_record.id,
      revision_record.business_ai_profile_id,
      revision_record.organization_id,
      revision_record.location_id,
      'run.queued',
      'user',
      actor_id,
      actor_role,
      jsonb_build_object('trigger', 'manual')
    );

    insert into public.profile_review_agent_events (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id,
      event_type,
      actor_type,
      actor_user_id,
      actor_platform_role,
      metadata
    ) values (
      created_run_id,
      revision_record.id,
      revision_record.business_ai_profile_id,
      revision_record.organization_id,
      revision_record.location_id,
      'rerun.requested',
      'user',
      actor_id,
      actor_role,
      jsonb_build_object('retry_of_run_id', parent_run.id)
    );
  end if;

  return created_run_id;
end;
$$;

create or replace function public.record_profile_review_agent_disposition(
  target_run_id uuid,
  target_finding_id uuid,
  target_disposition text,
  note text,
  supersedes_disposition_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  actor_role text;
  actor_id uuid;
  run_record public.profile_review_agent_runs%rowtype;
  finding_record public.profile_review_agent_findings%rowtype;
  latest_disposition_id uuid;
  next_sequence integer;
  created_disposition_id uuid;
begin
  actor_role := public.profile_review_agent_require_manager();
  actor_id := auth.uid();

  if target_disposition is null
    or target_disposition not in ('accepted', 'dismissed', 'escalated') then
    raise exception using
      errcode = '22023',
      message = 'Invalid Profile Review Agent disposition';
  end if;
  if nullif(trim(note), '') is null or length(note) > 2000 then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent disposition note must contain 1 to 2000 characters';
  end if;

  -- Serialize with retention, which locks the run before redacting children.
  select *
    into run_record
  from public.profile_review_agent_runs candidate
  where candidate.id = target_run_id
  for update;

  if run_record.id is null
    or run_record.status <> 'succeeded'
    or run_record.details_purged_at is not null
    or (
      run_record.detail_expires_at is not null
      and run_record.detail_expires_at <= clock_timestamp()
    ) then
    raise exception using
      errcode = 'P0002',
      message = 'Profile Review Agent detail unavailable';
  end if;

  select *
    into finding_record
  from public.profile_review_agent_findings candidate
  where candidate.id = target_finding_id
    and candidate.run_id = target_run_id
  for update;

  if finding_record.id is null then
    raise exception using
      errcode = 'P0002',
      message = 'Profile Review Agent resource unavailable';
  end if;

  select disposition.id
    into latest_disposition_id
  from public.profile_review_agent_dispositions disposition
  where disposition.finding_id = finding_record.id
  order by disposition.sequence_number desc
  limit 1;

  if latest_disposition_id is null and supersedes_disposition_id is not null then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent disposition predecessor is invalid';
  end if;
  if latest_disposition_id is not null
    and supersedes_disposition_id is distinct from latest_disposition_id then
    raise exception using
      errcode = '22023',
      message = 'Profile Review Agent disposition predecessor is invalid';
  end if;

  select coalesce(max(disposition.sequence_number), 0) + 1
    into next_sequence
  from public.profile_review_agent_dispositions disposition
  where disposition.finding_id = finding_record.id;

  insert into public.profile_review_agent_dispositions (
    finding_id,
    run_id,
    profile_revision_id,
    business_ai_profile_id,
    organization_id,
    location_id,
    sequence_number,
    disposition,
    note,
    actor_user_id,
    actor_platform_role,
    supersedes_disposition_id
  ) values (
    finding_record.id,
    finding_record.run_id,
    finding_record.profile_revision_id,
    finding_record.business_ai_profile_id,
    finding_record.organization_id,
    finding_record.location_id,
    next_sequence,
    target_disposition,
    trim(note),
    actor_id,
    actor_role,
    supersedes_disposition_id
  )
  returning id into created_disposition_id;

  insert into public.profile_review_agent_events (
    run_id,
    profile_revision_id,
    business_ai_profile_id,
    organization_id,
    location_id,
    event_type,
    actor_type,
    actor_user_id,
    actor_platform_role,
    finding_id,
    disposition_id,
    metadata
  ) values (
    finding_record.run_id,
    finding_record.profile_revision_id,
    finding_record.business_ai_profile_id,
    finding_record.organization_id,
    finding_record.location_id,
    'finding.disposition_recorded',
    'user',
    actor_id,
    actor_role,
    finding_record.id,
    created_disposition_id,
    jsonb_build_object(
      'disposition', target_disposition,
      'sequence_number', next_sequence
    )
  );

  if target_disposition = 'escalated' then
    insert into public.profile_review_agent_events (
      run_id,
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id,
      event_type,
      actor_type,
      actor_user_id,
      actor_platform_role,
      finding_id,
      disposition_id,
      metadata
    ) values (
      finding_record.run_id,
      finding_record.profile_revision_id,
      finding_record.business_ai_profile_id,
      finding_record.organization_id,
      finding_record.location_id,
      'finding.escalated',
      'user',
      actor_id,
      actor_role,
      finding_record.id,
      created_disposition_id,
      jsonb_build_object('sequence_number', next_sequence)
    );
  end if;

  return created_disposition_id;
end;
$$;

-- Close the direct-DML/TOCTOU path for submitted review material. This is a
-- guard only; it does not enqueue or execute the agent. The legacy clearing
-- migration temporarily disables this named trigger while holding an
-- ACCESS EXCLUSIVE lock, then restores it before commit.
create or replace function public.protect_profile_review_agent_source_material()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'DELETE' then
    if old.submitted_at is not null then
      raise exception using
        errcode = '55000',
        message = 'Submitted Business AI Profile review material is immutable';
    end if;
    return old;
  end if;

  if tg_op = 'INSERT' then
    if new.ai_prescreen is not null then
      raise exception using
        errcode = '55000',
        message = 'Legacy AI pre-screen writes are disabled';
    end if;
    return new;
  end if;

  if new.ai_prescreen is distinct from old.ai_prescreen then
    raise exception using
      errcode = '55000',
      message = 'Legacy AI pre-screen writes are disabled';
  end if;

  if old.submitted_at is not null
    and row(
      new.business_ai_profile_id,
      new.organization_id,
      new.location_id,
      new.version_number,
      new.primary_goal,
      new.greeting,
      new.business_information,
      new.hours,
      new.services,
      new.service_areas,
      new.faqs,
      new.policies,
      new.staff_directory,
      new.communication_rules,
      new.escalation_rules,
      new.lead_qualification_rules,
      new.workflow_rules,
      new.scheduling_rules,
      new.crm_rules,
      new.knowledge_sources,
      new.submitted_by,
      new.submitted_at
    ) is distinct from row(
      old.business_ai_profile_id,
      old.organization_id,
      old.location_id,
      old.version_number,
      old.primary_goal,
      old.greeting,
      old.business_information,
      old.hours,
      old.services,
      old.service_areas,
      old.faqs,
      old.policies,
      old.staff_directory,
      old.communication_rules,
      old.escalation_rules,
      old.lead_qualification_rules,
      old.workflow_rules,
      old.scheduling_rules,
      old.crm_rules,
      old.knowledge_sources,
      old.submitted_by,
      old.submitted_at
    ) then
    raise exception using
      errcode = '55000',
      message = 'Submitted Business AI Profile review material is immutable';
  end if;

  return new;
end;
$$;

drop trigger if exists protect_profile_review_agent_source_material
  on public.business_ai_profile_revisions;
create trigger protect_profile_review_agent_source_material
before insert or update or delete on public.business_ai_profile_revisions
for each row execute function public.protect_profile_review_agent_source_material();

alter table public.profile_review_agent_settings
  enable row level security;
alter table public.profile_review_agent_settings
  force row level security;
alter table public.profile_review_agent_runs
  enable row level security;
alter table public.profile_review_agent_runs
  force row level security;
alter table public.profile_review_agent_run_details
  enable row level security;
alter table public.profile_review_agent_run_details
  force row level security;
alter table public.profile_review_agent_failures
  enable row level security;
alter table public.profile_review_agent_failures
  force row level security;
alter table public.profile_review_agent_findings
  enable row level security;
alter table public.profile_review_agent_findings
  force row level security;
alter table public.profile_review_agent_evidence
  enable row level security;
alter table public.profile_review_agent_evidence
  force row level security;
alter table public.profile_review_agent_dispositions
  enable row level security;
alter table public.profile_review_agent_dispositions
  force row level security;
alter table public.profile_review_agent_events
  enable row level security;
alter table public.profile_review_agent_events
  force row level security;

revoke all on table public.profile_review_agent_settings
  from public, anon, authenticated, service_role;
revoke all on table public.profile_review_agent_runs
  from public, anon, authenticated, service_role;
revoke all on table public.profile_review_agent_run_details
  from public, anon, authenticated, service_role;
revoke all on table public.profile_review_agent_failures
  from public, anon, authenticated, service_role;
revoke all on table public.profile_review_agent_findings
  from public, anon, authenticated, service_role;
revoke all on table public.profile_review_agent_evidence
  from public, anon, authenticated, service_role;
revoke all on table public.profile_review_agent_dispositions
  from public, anon, authenticated, service_role;
revoke all on table public.profile_review_agent_events
  from public, anon, authenticated, service_role;

revoke all on function public.profile_review_agent_normalize_jsonb(jsonb)
  from public, anon, authenticated, service_role;
revoke all on function public.profile_review_agent_canonical_json(jsonb)
  from public, anon, authenticated, service_role;
revoke all on function public.profile_review_agent_input_material_jsonb(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.profile_review_agent_input_canonical_json(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.compute_profile_review_agent_input_sha256(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.compute_profile_review_agent_configuration_sha256(
  text,
  text,
  text,
  integer,
  boolean,
  boolean,
  boolean,
  text,
  text,
  text,
  text
) from public, anon, authenticated, service_role;
revoke all on function public.compute_profile_review_agent_base_review_key(
  uuid,
  text,
  text,
  text,
  text,
  text,
  text
) from public, anon, authenticated, service_role;
revoke all on function public.compute_profile_review_agent_manual_key(text, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.profile_review_agent_require_service_role()
  from public, anon, authenticated, service_role;
revoke all on function public.profile_review_agent_require_manager()
  from public, anon, authenticated, service_role;
revoke all on function public.enqueue_profile_review_agent_run(
  uuid,
  public.feature_flag_environment
) from public, anon, authenticated, service_role;
revoke all on function public.load_profile_review_agent_claimed_source(
  uuid,
  uuid
) from public, anon, authenticated, service_role;
revoke all on function public.claim_profile_review_agent_runs(
  public.feature_flag_environment,
  text,
  integer,
  integer
) from public, anon, authenticated, service_role;
revoke all on function public.renew_profile_review_agent_lease(
  uuid,
  uuid,
  integer
) from public, anon, authenticated, service_role;
revoke all on function public.record_profile_review_agent_input(
  uuid,
  uuid,
  jsonb,
  jsonb
) from public, anon, authenticated, service_role;
revoke all on function public.mark_profile_review_agent_provider_started(
  uuid,
  uuid
) from public, anon, authenticated, service_role;
revoke all on function public.cancel_profile_review_agent_run(
  uuid,
  uuid,
  text
) from public, anon, authenticated, service_role;
revoke all on function public.fail_profile_review_agent_run(
  uuid,
  uuid,
  text,
  text,
  integer,
  jsonb
) from public, anon, authenticated, service_role;
revoke all on function public.reconcile_expired_profile_review_agent_runs(
  public.feature_flag_environment,
  integer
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
revoke all on function public.purge_profile_review_agent_details(
  public.feature_flag_environment,
  integer
) from public, anon, authenticated, service_role;
revoke all on function public.purge_profile_review_agent_audit(
  public.feature_flag_environment,
  integer
) from public, anon, authenticated, service_role;
revoke all on function public.list_profile_review_agent_runs(uuid, integer)
  from public, anon, authenticated, service_role;
revoke all on function public.get_profile_review_agent_run(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.request_profile_review_agent_rerun(
  uuid,
  uuid,
  text
) from public, anon, authenticated, service_role;
revoke all on function public.record_profile_review_agent_disposition(
  uuid,
  uuid,
  text,
  text,
  uuid
) from public, anon, authenticated, service_role;

grant execute on function public.enqueue_profile_review_agent_run(
  uuid,
  public.feature_flag_environment
) to service_role;
grant execute on function public.load_profile_review_agent_claimed_source(
  uuid,
  uuid
) to service_role;
grant execute on function public.claim_profile_review_agent_runs(
  public.feature_flag_environment,
  text,
  integer,
  integer
) to service_role;
grant execute on function public.renew_profile_review_agent_lease(
  uuid,
  uuid,
  integer
) to service_role;
grant execute on function public.record_profile_review_agent_input(
  uuid,
  uuid,
  jsonb,
  jsonb
) to service_role;
grant execute on function public.mark_profile_review_agent_provider_started(
  uuid,
  uuid
) to service_role;
grant execute on function public.cancel_profile_review_agent_run(
  uuid,
  uuid,
  text
) to service_role;
grant execute on function public.fail_profile_review_agent_run(
  uuid,
  uuid,
  text,
  text,
  integer,
  jsonb
) to service_role;
grant execute on function public.reconcile_expired_profile_review_agent_runs(
  public.feature_flag_environment,
  integer
) to service_role;
grant execute on function public.complete_profile_review_agent_run(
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
grant execute on function public.purge_profile_review_agent_details(
  public.feature_flag_environment,
  integer
) to service_role;
grant execute on function public.purge_profile_review_agent_audit(
  public.feature_flag_environment,
  integer
) to service_role;

grant execute on function public.list_profile_review_agent_runs(uuid, integer)
  to authenticated;
grant execute on function public.get_profile_review_agent_run(uuid)
  to authenticated;
grant execute on function public.record_profile_review_agent_disposition(
  uuid,
  uuid,
  text,
  text,
  uuid
) to authenticated;

comment on table public.profile_review_agent_settings is
  'Locked, disabled-by-default Profile Review Agent configuration. Production is structurally locked off in Phase 2.';
comment on table public.profile_review_agent_runs is
  'Durable leased Profile Review Agent queue and immutable minimal run history.';
comment on table public.profile_review_agent_events is
  'Authoritative append-only Profile Review Agent access and lifecycle ledger.';
comment on function public.enqueue_profile_review_agent_run(
  uuid,
  public.feature_flag_environment
) is
  'Service-only queue primitive. No trigger invokes it in Phase 2.';
