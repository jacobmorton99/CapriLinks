-- Phase 6B-R3: run this BEFORE applying
-- 202607310001_profile_review_agent_output_schema_v2.sql against any
-- environment that may hold real history. Read-only -- makes no changes.
--
-- Reports:
--   1. Any profile_review_agent_settings row whose approved-baseline
--      fields don't match what this migration assumes (anything other
--      than the exact locked v1 combination). If this returns rows,
--      stop and investigate before migrating -- the migration's UPDATE
--      only targets output_schema_version = '...v1' rows specifically.
--   2. Any non-terminal (queued/running) run still recorded against the
--      v1 output schema. These are NOT converted by the migration and
--      are NOT supposed to be -- the existing, unmodified assertClaim
--      contract check will safely reject them at claim time (persisted
--      as a clean "failed" outcome per the Phase 6B-R1 fix), never
--      silently dispatched under the new v2 contract. This query exists
--      so an operator can see and account for that ahead of time rather
--      than being surprised by it later.

select
  'settings_not_at_expected_v1_baseline' as check_name,
  environment,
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
  rules_version
from public.profile_review_agent_settings
where not (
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
);

select
  'non_terminal_v1_runs' as check_name,
  id,
  status,
  environment,
  queued_at,
  started_at,
  lease_expires_at
from public.profile_review_agent_runs
where output_schema_version = 'caprilinks.profile_review.model_output.v1'
  and status in ('queued', 'running')
order by queued_at;
