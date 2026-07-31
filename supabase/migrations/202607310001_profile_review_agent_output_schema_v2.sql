-- Phase 6B-R3: completes the model-output schema v1 -> v2 transition
-- approved alongside docs/architecture/profile-review-agent/model-output-v2.schema.json
-- and the PROFILE_REVIEW_OUTPUT_SCHEMA_VERSION bump in contract.mjs.
--
-- 202607280004_profile_review_agent_foundation.sql (unchanged, preserved
-- as-is) both defaulted profile_review_agent_settings.output_schema_version
-- to v1 and locked it there via profile_review_agent_settings_approved_baseline_check.
-- Bumping the application-side constant alone was not sufficient: every
-- future enqueue would keep copying v1 from this table onto new runs,
-- so every future claim would keep failing assertClaim's contract check
-- indefinitely -- not only historical pre-fix runs. This migration is the
-- required, narrow completion of that already-approved version bump.
--
-- Append-only: no historical migration is edited.
-- profile_review_agent_settings.output_schema_version (default, existing
-- rows, and the baseline check constraint) moves strictly to v2, since
-- settings reflects only the single currently-approved configuration.
--
-- profile_review_agent_runs is a different case: profile_review_agent_runs_configuration_check
-- applies to every row, including historical ones. Row data itself is
-- never touched here -- historical v1 terminal runs remain exactly as
-- recorded -- but if that check were tightened to require v2 only, adding
-- it back would fail immediately against any existing v1 row. Its
-- output_schema_version condition is widened to accept either v1 or v2
-- (every other condition in it stays exactly as narrow as before); any
-- historical non-terminal v1 run is left for the existing, unmodified
-- assertClaim contract check to safely reject at claim time (Phase 6B-R1
-- persists that as a clean failed outcome, not a crash and not a stuck run).

-- Drop the old constraint first so the row update below is not blocked by
-- the v1-only lock it currently enforces.
alter table public.profile_review_agent_settings
  drop constraint if exists profile_review_agent_settings_approved_baseline_check;

update public.profile_review_agent_settings
set output_schema_version = 'caprilinks.profile_review.model_output.v2'
where output_schema_version = 'caprilinks.profile_review.model_output.v1';

alter table public.profile_review_agent_settings
  alter column output_schema_version
  set default 'caprilinks.profile_review.model_output.v2';

alter table public.profile_review_agent_settings
  add constraint profile_review_agent_settings_approved_baseline_check check (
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
    and output_schema_version = 'caprilinks.profile_review.model_output.v2'
    and rules_version = 'caprilinks.profile_review.rules.v1'
  );

-- profile_review_agent_runs_configuration_check applies to every row ever
-- inserted, including historical v1 runs this migration must not disturb.
-- Only its output_schema_version condition widens (v1 or v2, both
-- historically valid); every other condition is unchanged and still
-- exactly as narrow as before.
alter table public.profile_review_agent_runs
  drop constraint if exists profile_review_agent_runs_configuration_check;

alter table public.profile_review_agent_runs
  add constraint profile_review_agent_runs_configuration_check check (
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
    and output_schema_version in (
      'caprilinks.profile_review.model_output.v1',
      'caprilinks.profile_review.model_output.v2'
    )
    and rules_version = 'caprilinks.profile_review.rules.v1'
  );
