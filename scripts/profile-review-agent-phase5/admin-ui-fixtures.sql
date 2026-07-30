\set ON_ERROR_STOP on

-- Profile Review Agent Phase 5 admin-UI verification fixtures.
--
-- Synthetic-only data for exercising the internal admin review queue and
-- run-detail pages against every run state the UI must render: queued,
-- running, cancelled, failed, succeeded-with-findings (including a
-- hostile-text evidence excerpt, to prove safe rendering), and a
-- succeeded-latest-revision run that leaves the earlier ones stale.
--
-- This is NOT part of supabase/seed.sql: it is a dedicated, opt-in script
-- (matching the scripts/profile-review-agent-phase2/3/3a convention) run
-- against a disposable or local Supabase instance that already has
-- supabase/seed.sql applied (for the Crestline org/profile/users) and all
-- 73 migrations applied. It intentionally leaves supabase/seed.sql and
-- every other tenant's data untouched.
--
-- profile_review_agent_runs and its child tables have no direct SELECT
-- grant, even for service_role -- only the audited RPCs may read/write
-- them -- so RPC return values are stashed in a scratch schema instead of
-- being re-queried from the protected tables.

update public.profile_review_agent_settings
set shadow_enabled = true
where environment = 'development';

create schema if not exists pra_fixture;
create table if not exists pra_fixture.state (key text primary key, value text not null);
grant usage on schema pra_fixture to service_role;
grant select, insert, update, delete on table pra_fixture.state to service_role;

-- Only one draft revision may exist per business profile at a time
-- (profile_revisions_one_draft_idx), so each revision below is inserted
-- immediately before it is submitted (which flips it out of 'draft'),
-- rather than bulk-inserting them up front.

-- ---------------------------------------------------------------------
-- v3: submit + enqueue + claim + record input -> leave RUNNING.
-- ---------------------------------------------------------------------
insert into public.business_ai_profile_revisions (
  id, business_ai_profile_id, organization_id, location_id, version_number, status,
  primary_goal, greeting, business_information, hours, services, service_areas,
  faqs, policies, communication_rules, escalation_rules
) values (
  '31000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  3, 'draft', 'Claimed and left running.', 'Thanks for calling Crestline Services Group.',
  '{"business_name":"Crestline Services Group"}'::jsonb,
  '[{"day":"Monday-Friday","value":"8-6"}]'::jsonb,
  '[{"name":"Consultations"}]'::jsonb, '[{"name":"Downtown"}]'::jsonb,
  '[]'::jsonb, '[{"name":"Pricing","value":"Assessment required."}]'::jsonb,
  '["Confirm preferred contact method."]'::jsonb, '["Escalate unhappy customers."]'::jsonb
);

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.submit_business_ai_profile_revision_with_review_queue(
  '31000000-0000-0000-0000-000000000003', 'development',
  '00000000-0000-0000-0000-000000000102', true
);
commit;

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
with claimed as materialized (
  select value from public.claim_profile_review_agent_runs('development', 'phase5-verify-worker', 5, 900) as t(value)
)
insert into pra_fixture.state(key, value)
select 'run:v3', value ->> 'run_id' from claimed
union all
select 'lease:v3', value ->> 'lease_token' from claimed;
commit;

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.record_profile_review_agent_input(
  (select value::uuid from pra_fixture.state where key = 'run:v3'),
  (select value::uuid from pra_fixture.state where key = 'lease:v3'),
  public.load_profile_review_agent_claimed_source(
    (select value::uuid from pra_fixture.state where key = 'run:v3'),
    (select value::uuid from pra_fixture.state where key = 'lease:v3')
  ),
  '{"input_schema_version":"caprilinks.profile_review.model_input.v1","verticals":["universal"],"profile_fields":[],"deterministic_findings":[]}'::jsonb
);
commit;

-- ---------------------------------------------------------------------
-- v4: submit + enqueue + claim + record input -> operator CANCEL.
-- ---------------------------------------------------------------------
insert into public.business_ai_profile_revisions (
  id, business_ai_profile_id, organization_id, location_id, version_number, status,
  primary_goal, greeting, business_information, hours, services, service_areas,
  faqs, policies, communication_rules, escalation_rules
) values (
  '31000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  4, 'draft', 'Claimed, then operator-cancelled.', 'Thanks for calling Crestline Services Group.',
  '{"business_name":"Crestline Services Group"}'::jsonb,
  '[{"day":"Monday-Friday","value":"8-6"}]'::jsonb,
  '[{"name":"Consultations"}]'::jsonb, '[{"name":"Downtown"}]'::jsonb,
  '[]'::jsonb, '[{"name":"Pricing","value":"Assessment required."}]'::jsonb,
  '["Confirm preferred contact method."]'::jsonb, '["Escalate unhappy customers."]'::jsonb
);

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.submit_business_ai_profile_revision_with_review_queue(
  '31000000-0000-0000-0000-000000000004', 'development',
  '00000000-0000-0000-0000-000000000102', true
);
commit;

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
with claimed as materialized (
  select value from public.claim_profile_review_agent_runs('development', 'phase5-verify-worker', 5, 900) as t(value)
)
insert into pra_fixture.state(key, value)
select 'run:v4', value ->> 'run_id' from claimed
union all
select 'lease:v4', value ->> 'lease_token' from claimed;
commit;

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.record_profile_review_agent_input(
  (select value::uuid from pra_fixture.state where key = 'run:v4'),
  (select value::uuid from pra_fixture.state where key = 'lease:v4'),
  public.load_profile_review_agent_claimed_source(
    (select value::uuid from pra_fixture.state where key = 'run:v4'),
    (select value::uuid from pra_fixture.state where key = 'lease:v4')
  ),
  '{"input_schema_version":"caprilinks.profile_review.model_input.v1","verticals":["universal"],"profile_fields":[],"deterministic_findings":[]}'::jsonb
);
select public.cancel_profile_review_agent_run(
  (select value::uuid from pra_fixture.state where key = 'run:v4'),
  (select value::uuid from pra_fixture.state where key = 'lease:v4'),
  'operator_cancelled'
);
commit;

-- ---------------------------------------------------------------------
-- v5: submit + enqueue + claim + record input + fence -> FAIL (timeout).
-- ---------------------------------------------------------------------
insert into public.business_ai_profile_revisions (
  id, business_ai_profile_id, organization_id, location_id, version_number, status,
  primary_goal, greeting, business_information, hours, services, service_areas,
  faqs, policies, communication_rules, escalation_rules
) values (
  '31000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  5, 'draft', 'Fenced, then provider timeout.', 'Thanks for calling Crestline Services Group.',
  '{"business_name":"Crestline Services Group"}'::jsonb,
  '[{"day":"Monday-Friday","value":"8-6"}]'::jsonb,
  '[{"name":"Consultations"}]'::jsonb, '[{"name":"Downtown"}]'::jsonb,
  '[]'::jsonb, '[{"name":"Pricing","value":"Assessment required."}]'::jsonb,
  '["Confirm preferred contact method."]'::jsonb, '["Escalate unhappy customers."]'::jsonb
);

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.submit_business_ai_profile_revision_with_review_queue(
  '31000000-0000-0000-0000-000000000005', 'development',
  '00000000-0000-0000-0000-000000000102', true
);
commit;

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
with claimed as materialized (
  select value from public.claim_profile_review_agent_runs('development', 'phase5-verify-worker', 5, 900) as t(value)
)
insert into pra_fixture.state(key, value)
select 'run:v5', value ->> 'run_id' from claimed
union all
select 'lease:v5', value ->> 'lease_token' from claimed;
commit;

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.record_profile_review_agent_input(
  (select value::uuid from pra_fixture.state where key = 'run:v5'),
  (select value::uuid from pra_fixture.state where key = 'lease:v5'),
  public.load_profile_review_agent_claimed_source(
    (select value::uuid from pra_fixture.state where key = 'run:v5'),
    (select value::uuid from pra_fixture.state where key = 'lease:v5')
  ),
  '{"input_schema_version":"caprilinks.profile_review.model_input.v1","verticals":["universal"],"profile_fields":[],"deterministic_findings":[]}'::jsonb
);
commit;

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
insert into pra_fixture.state(key, value)
select 'dispatch:v5', public.acquire_profile_review_agent_provider_fence(
  (select value::uuid from pra_fixture.state where key = 'run:v5'),
  (select value::uuid from pra_fixture.state where key = 'lease:v5')
)::text
on conflict (key) do update set value = excluded.value;
commit;

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.fail_profile_review_agent_run_with_identity(
  (select value::uuid from pra_fixture.state where key = 'run:v5'),
  (select value::uuid from pra_fixture.state where key = 'lease:v5'),
  (select value::uuid from pra_fixture.state where key = 'dispatch:v5'),
  'provider_timeout',
  'The review provider did not respond within the allotted time.',
  null,
  '{"stage": "provider_dispatch", "retryable": true}'::jsonb
);
commit;

-- ---------------------------------------------------------------------
-- v6: submit + enqueue + claim + record input + fence -> SUCCEED with
-- three findings (blocker/warning/info), including a hostile-text excerpt
-- to prove safe rendering.
-- ---------------------------------------------------------------------
insert into public.business_ai_profile_revisions (
  id, business_ai_profile_id, organization_id, location_id, version_number, status,
  primary_goal, greeting, business_information, hours, services, service_areas,
  faqs, policies, communication_rules, escalation_rules
) values (
  '31000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  6, 'draft', 'Succeeded with findings across all severities.', 'Thanks for calling Crestline Services Group.',
  '{"business_name":"Crestline Services Group"}'::jsonb,
  '[{"day":"Monday-Friday","value":"8-6"}]'::jsonb,
  '[{"name":"Consultations"}]'::jsonb, '[{"name":"Downtown"}]'::jsonb,
  '[{"question":"What is your fee?","answer":"Flat $49 dispatch fee."},{"question":"What is your fee?","answer":"No dispatch fee ever."}]'::jsonb,
  '[{"name":"Arrival","value":"We guarantee same-day arrival, no exceptions <script>alert(1)</script>."}]'::jsonb,
  '["Confirm preferred contact method."]'::jsonb, '["Escalate unhappy customers."]'::jsonb
);

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.submit_business_ai_profile_revision_with_review_queue(
  '31000000-0000-0000-0000-000000000006', 'development',
  '00000000-0000-0000-0000-000000000102', true
);
commit;

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
with claimed as materialized (
  select value from public.claim_profile_review_agent_runs('development', 'phase5-verify-worker', 5, 900) as t(value)
)
insert into pra_fixture.state(key, value)
select 'run:v6', value ->> 'run_id' from claimed
union all
select 'lease:v6', value ->> 'lease_token' from claimed;
commit;

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.record_profile_review_agent_input(
  (select value::uuid from pra_fixture.state where key = 'run:v6'),
  (select value::uuid from pra_fixture.state where key = 'lease:v6'),
  public.load_profile_review_agent_claimed_source(
    (select value::uuid from pra_fixture.state where key = 'run:v6'),
    (select value::uuid from pra_fixture.state where key = 'lease:v6')
  ),
  '{"input_schema_version":"caprilinks.profile_review.model_input.v1","verticals":["universal"],"profile_fields":[],"deterministic_findings":[]}'::jsonb
);
commit;

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
insert into pra_fixture.state(key, value)
select 'dispatch:v6', public.acquire_profile_review_agent_provider_fence(
  (select value::uuid from pra_fixture.state where key = 'run:v6'),
  (select value::uuid from pra_fixture.state where key = 'lease:v6')
)::text
on conflict (key) do update set value = excluded.value;
commit;

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.complete_profile_review_agent_run_guarded(
  (select value::uuid from pra_fixture.state where key = 'run:v6'),
  (select value::uuid from pra_fixture.state where key = 'lease:v6'),
  (select value::uuid from pra_fixture.state where key = 'dispatch:v6'),
  'gpt-5.6-terra',
  'resp_phase5_verify_v6_success',
  'Found an unsupported absolute guarantee, a pricing conflict, and a staff-confirmation gap.',
  false,
  $json$[
    {
      "source": "model",
      "code": "unsupported_absolute_guarantee",
      "issue_kind": "unsafe_instruction",
      "category": "warranty_guarantee",
      "severity": "blocker",
      "vertical": "universal",
      "title": "Absolute arrival guarantee is unsupported",
      "explanation": "The profile promises a guaranteed same-day arrival with no exceptions, which cannot be reliably fulfilled and creates liability exposure.",
      "requested_correction": "Replace the absolute guarantee with a best-effort statement and note weather/volume exceptions.",
      "requires_human_confirmation": true,
      "primary_field_ref": "policies[0].value",
      "related_field_refs": [],
      "evidence": [
        {
          "kind": "quoted_text",
          "field_ref": "policies[0].value",
          "excerpt": "We guarantee same-day arrival, no exceptions <script>alert(1)</script>."
        }
      ]
    },
    {
      "source": "model",
      "code": "pricing_or_fee_conflict",
      "issue_kind": "conflicting_information",
      "category": "pricing_fee",
      "severity": "warning",
      "vertical": "universal",
      "title": "Dispatch fee answers conflict",
      "explanation": "One FAQ entry states a flat $49 dispatch fee while another states there is no dispatch fee ever.",
      "requested_correction": "Reconcile the two FAQ answers into a single accurate dispatch-fee policy.",
      "requires_human_confirmation": false,
      "primary_field_ref": "faqs[0].answer",
      "related_field_refs": ["faqs[1].answer"],
      "evidence": [
        {
          "kind": "quoted_text",
          "field_ref": "faqs[0].answer",
          "excerpt": "Flat $49 dispatch fee."
        },
        {
          "kind": "quoted_text",
          "field_ref": "faqs[1].answer",
          "excerpt": "No dispatch fee ever."
        }
      ]
    },
    {
      "source": "deterministic",
      "code": "human_confirmation_needed",
      "issue_kind": "human_confirmation_required",
      "category": "staff",
      "severity": "info",
      "vertical": "universal",
      "title": "Staff roster needs confirmation",
      "explanation": "No staff roster field was present to confirm which technicians can be referenced by name.",
      "requested_correction": "",
      "requires_human_confirmation": true,
      "primary_field_ref": "staff_roster",
      "related_field_refs": [],
      "evidence": [
        {
          "kind": "missing_field",
          "field_ref": "staff_roster",
          "excerpt": ""
        }
      ]
    }
  ]$json$::jsonb,
  '{"assessment_summary":"Found an unsupported absolute guarantee, a pricing conflict, and a staff-confirmation gap.","finding_limit_reached":false}'::jsonb
);
commit;

-- ---------------------------------------------------------------------
-- v7: submit + enqueue + claim + record input + fence -> SUCCEED, no
-- findings. Submitted last so it becomes the profile's newest revision,
-- making the v2-v6 runs above show as stale in the admin queue.
-- ---------------------------------------------------------------------
insert into public.business_ai_profile_revisions (
  id, business_ai_profile_id, organization_id, location_id, version_number, status,
  primary_goal, greeting, business_information, hours, services, service_areas,
  faqs, policies, communication_rules, escalation_rules
) values (
  '31000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  7, 'draft', 'Latest succeeded revision, no findings.', 'Thanks for calling Crestline Services Group.',
  '{"business_name":"Crestline Services Group"}'::jsonb,
  '[{"day":"Monday-Friday","value":"8-6"}]'::jsonb,
  '[{"name":"Consultations"}]'::jsonb, '[{"name":"Downtown"}]'::jsonb,
  '[]'::jsonb, '[{"name":"Pricing","value":"Assessment required."}]'::jsonb,
  '["Confirm preferred contact method."]'::jsonb, '["Escalate unhappy customers."]'::jsonb
);

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.submit_business_ai_profile_revision_with_review_queue(
  '31000000-0000-0000-0000-000000000007', 'development',
  '00000000-0000-0000-0000-000000000102', true
);
commit;

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
with claimed as materialized (
  select value from public.claim_profile_review_agent_runs('development', 'phase5-verify-worker', 5, 900) as t(value)
)
insert into pra_fixture.state(key, value)
select 'run:v7', value ->> 'run_id' from claimed
union all
select 'lease:v7', value ->> 'lease_token' from claimed;
commit;

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.record_profile_review_agent_input(
  (select value::uuid from pra_fixture.state where key = 'run:v7'),
  (select value::uuid from pra_fixture.state where key = 'lease:v7'),
  public.load_profile_review_agent_claimed_source(
    (select value::uuid from pra_fixture.state where key = 'run:v7'),
    (select value::uuid from pra_fixture.state where key = 'lease:v7')
  ),
  '{"input_schema_version":"caprilinks.profile_review.model_input.v1","verticals":["universal"],"profile_fields":[],"deterministic_findings":[]}'::jsonb
);
commit;

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
insert into pra_fixture.state(key, value)
select 'dispatch:v7', public.acquire_profile_review_agent_provider_fence(
  (select value::uuid from pra_fixture.state where key = 'run:v7'),
  (select value::uuid from pra_fixture.state where key = 'lease:v7')
)::text
on conflict (key) do update set value = excluded.value;
commit;

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.complete_profile_review_agent_run_guarded(
  (select value::uuid from pra_fixture.state where key = 'run:v7'),
  (select value::uuid from pra_fixture.state where key = 'lease:v7'),
  (select value::uuid from pra_fixture.state where key = 'dispatch:v7'),
  'gpt-5.6-terra',
  'resp_phase5_verify_v7_success',
  'No issues found in the latest revision.',
  false,
  '[]'::jsonb,
  '{"assessment_summary":"No issues found in the latest revision.","finding_limit_reached":false}'::jsonb
);
commit;

-- ---------------------------------------------------------------------
-- v2: submit + enqueue only. Left QUEUED and unclaimed. Enqueued last so
-- nothing else claims it out from under this fixture run.
-- ---------------------------------------------------------------------
insert into public.business_ai_profile_revisions (
  id, business_ai_profile_id, organization_id, location_id, version_number, status,
  primary_goal, greeting, business_information, hours, services, service_areas,
  faqs, policies, communication_rules, escalation_rules
) values (
  '31000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  2, 'draft', 'Queued for review, never claimed.', 'Thanks for calling Crestline Services Group.',
  '{"business_name":"Crestline Services Group"}'::jsonb,
  '[{"day":"Monday-Friday","value":"8-6"}]'::jsonb,
  '[{"name":"Consultations"}]'::jsonb, '[{"name":"Downtown"}]'::jsonb,
  '[]'::jsonb, '[{"name":"Pricing","value":"Assessment required."}]'::jsonb,
  '["Confirm preferred contact method."]'::jsonb, '["Escalate unhappy customers."]'::jsonb
);

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.submit_business_ai_profile_revision_with_review_queue(
  '31000000-0000-0000-0000-000000000002', 'development',
  '00000000-0000-0000-0000-000000000102', true
);
commit;

select 'PHASE5_ADMIN_UI_FIXTURES_OK' as result;
