-- Completes the system-prompt v2 -> v3 transition approved alongside
-- docs/architecture/profile-review-agent/system-prompt-v3.md (adds the
-- CATEGORY RULES section -- a compact, locked category-to-permitted-section
-- table -- found necessary during the Phase 6B-R4 finding_0_category_field_semantics
-- investigation) and the PROFILE_REVIEW_PROMPT_VERSION bump in contract.mjs.
--
-- Same shape as 202607310002_profile_review_agent_prompt_v2.sql, for the
-- same reason: 202607280004_profile_review_agent_foundation.sql (unchanged,
-- preserved as-is) both defaulted profile_review_agent_settings.prompt_version
-- to v1 and locked it there via
-- profile_review_agent_settings_approved_baseline_check, and
-- profile_review_agent_runs_configuration_check applied the identical
-- prompt_version lock to every run row, including historical ones. Bumping
-- the application-side constant alone would leave every future enqueue
-- copying the stale version from settings onto new runs, failing
-- assertClaim's contract check indefinitely.
--
-- Append-only: no historical migration is edited, including 202607310001 and
-- 202607310002, which is why both constraints are dropped and recreated
-- here from their current (post-202607310002) definitions rather than their
-- original ones -- the output_schema_version conditions below are carried
-- forward exactly as 202607310001 already left them; only the prompt_version
-- conditions change in this migration.
--
-- profile_review_agent_settings.prompt_version (default, existing rows, and
-- the baseline check constraint) moves strictly to v3, since settings
-- reflects only the single currently-approved configuration.
-- profile_review_agent_runs_configuration_check's prompt_version condition
-- widens to accept v1, v2, or v3, since it applies to every run row
-- including historical ones; row data itself is never touched here. Any
-- historical non-terminal v1 or v2 run is left for the existing, unmodified
-- assertClaim contract check to safely reject at claim time (Phase 6B-R1
-- persists that as a clean failed outcome, not a crash and not a stuck run).

alter table public.profile_review_agent_settings
  drop constraint if exists profile_review_agent_settings_approved_baseline_check;

update public.profile_review_agent_settings
set prompt_version = 'caprilinks.profile_review.prompt.v3'
where prompt_version = 'caprilinks.profile_review.prompt.v2';

alter table public.profile_review_agent_settings
  alter column prompt_version
  set default 'caprilinks.profile_review.prompt.v3';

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
    and prompt_version = 'caprilinks.profile_review.prompt.v3'
    and input_schema_version = 'caprilinks.profile_review.model_input.v1'
    and output_schema_version = 'caprilinks.profile_review.model_output.v2'
    and rules_version = 'caprilinks.profile_review.rules.v1'
  );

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
    and prompt_version in (
      'caprilinks.profile_review.prompt.v1',
      'caprilinks.profile_review.prompt.v2',
      'caprilinks.profile_review.prompt.v3'
    )
    and input_schema_version = 'caprilinks.profile_review.model_input.v1'
    and output_schema_version in (
      'caprilinks.profile_review.model_output.v1',
      'caprilinks.profile_review.model_output.v2'
    )
    and rules_version = 'caprilinks.profile_review.rules.v1'
  );
