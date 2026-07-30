# CapriLinks Profile Review Agent — Phase 2 migration approval packet

Date: 2026-07-28

Status: **Phase 2 local package verified; production and staging deployment are not authorized.**

This packet freezes the database-only Phase 2 deliverable. It does not authorize
runtime implementation, a queue worker, an automatic enqueue trigger, an
OpenAI/Anthropic request, an application feature flag, staging resources, or
production access.

## 1. Scope and final disabled state

The final package contains the repository's frozen 68-migration prefix plus a
separately hash-locked four-migration Profile Review Agent suffix.

- All three Profile Review Agent database gates are `false`.
- Production is structurally constrained to `shadow_enabled = false` with both
  retention windows `NULL`.
- The migrations create no agent run and install no automatic enqueue,
  execution, scheduler, or network trigger.
- Manual rerun exists as reviewed SQL behavior but has no runtime grant.
- Existing subscription and billing writes remain locked by migration 68.
- Pro remains inactive.
- No Checkout, signup, Stripe, billing, Pro-catalog, activation, publication,
  messaging, or customer-visible feature was enabled or changed by Phase 2.
- Application-level Checkout and Profile Review Agent flags were not modified.
- No LangGraph dependency or additional product/runtime agent was introduced.
- No staging, production, persistent Supabase project, provider API, or real
  customer data was accessed.

## 2. Exact migration inventory

The authoritative full-hash inventories are:

- `scripts/profile-review-agent-phase2/frozen-68-migration-order.sha256`
- `scripts/profile-review-agent-phase2/phase2-migration-order.sha256`

They are verified against repository bytes before the runner creates a
container. The final inventory is 72 numeric, unique versions:

| Order | Class | Migration |
|---:|:---:|---|
| 1 | B | `202606120001_extensions_and_enums.sql` |
| 2 | B | `202606120002_identity_and_tenancy.sql` |
| 3 | B | `202606120003_profiles_subscriptions_and_activation.sql` |
| 4 | B | `202606120004_customer_operations.sql` |
| 5 | B | `202606120005_platform_operations.sql` |
| 6 | B | `202606120006_functions_and_rls.sql` |
| 7 | B | `202606120007_api_privileges.sql` |
| 8 | B | `202606120008_profile_status_enums.sql` |
| 9 | B | `202606120009_profile_vertical_slice.sql` |
| 10 | B | `202606120010_profile_runtime_separation.sql` |
| 11 | B | `202606120011_restore_api_access.sql` |
| 12 | B | `202606130001_harden_anonymous_api_access.sql` |
| 13 | B | `202606130002_communications_runtime_phase1.sql` |
| 14 | B | `202606130003_communications_runtime_phase2.sql` |
| 15 | B | `202606130004_communications_runtime_phase3.sql` |
| 16 | B | `202606130005_communications_runtime_hardening.sql` |
| 17 | B | `202606130006_sms_outbound_safety_gate.sql` |
| 18 | B | `202606140001_portal_data_authorization_hardening.sql` |
| 19 | B | `202606140002_communication_hub_operations.sql` |
| 20 | H | `202606150001_customer_operational_workflows.sql` |
| 21 | H | `202606150002_subscription_status_preflight_values.sql` |
| 22 | H | `202606160001_settings_operations.sql` |
| 23 | H | `202606160002_admin_operations.sql` |
| 24 | H | `202606160003_email_foundation.sql` |
| 25 | H | `2026061600040_email_billing_lifecycle_preflight_values.sql` |
| 26 | H | `202606160004_observability_foundation.sql` |
| 27 | H | `202606160005_auth_hardening.sql` |
| 28 | H | `202606160006_billing_foundation.sql` |
| 29 | H | `202606160007_billing_payment_method_optional.sql` |
| 30 | H | `202606160008_billing_notifications.sql` |
| 31 | H | `202606160009_email_billing_lifecycle.sql` |
| 32 | H | `202606160010_organization_invitation_management.sql` |
| 33 | H | `202606160011_communication_endpoint_provisioning.sql` |
| 34 | H | `202606160012_admin_capability_communication_manage.sql` |
| 35 | H | `202606160013_has_admin_capability_communication_manage.sql` |
| 36 | H | `202606160014_create_organization_location.sql` |
| 37 | H | `202606160015_admin_capability_ai_front_desk_manage.sql` |
| 38 | H | `202606160016_has_admin_capability_ai_front_desk_manage.sql` |
| 39 | H | `202606160017_ai_knowledge_sources.sql` |
| 40 | H | `202606160018_sync_knowledge_on_profile_approval.sql` |
| 41 | H | `202606260001_website_crawl_enums.sql` |
| 42 | H | `202606260002_website_crawl_jobs.sql` |
| 43 | H | `202606260003_website_crawl_pages.sql` |
| 44 | H | `202606290001_fix_activate_upserts_activated_services.sql` |
| 45 | H | `202606300001_missed_call_follow_up.sql` |
| 46 | H | `202607090001_inbound_sms_lead_notification.sql` |
| 47 | H | `202607090002_update_standard_pro_pricing.sql` |
| 48 | H | `202607090003_ai_front_desk_entitlement_foundation.sql` |
| 49 | H | `202607090004_ai_front_desk_inbound_wiring.sql` |
| 50 | H | `202607100001_ai_profile_prescreen.sql` |
| 51 | H | `202607100002_ai_voice_pilot_foundation.sql` |
| 52 | H | `202607100003_profile_fact_provenance.sql` |
| 53 | H | `202607130001_location_scoped_subscription_resolution.sql` |
| 54 | H | `202607130002_phone_routing_setup_foundation.sql` |
| 55 | H | `202607130003_activation_phone_evidence_guard.sql` |
| 56 | H | `202607130004_billing_commitment_authorization.sql` |
| 57 | H | `202607130005_cumulative_package_entitlements.sql` |
| 58 | H | `202607130006_activation_setup_subscription_binding.sql` |
| 59 | H | `202607130007_atomic_customer_onboarding.sql` |
| 60 | H | `202607130008_active_ai_message_revision_guard.sql` |
| 61 | H | `202607130009_admin_capability_role_lab_manage.sql` |
| 62 | H | `202607130010_worker_operating_foundation.sql` |
| 63 | H | `202607210001_website_funnel_events.sql` |
| 64 | H | `202607230001_customer_activation_approval_gate.sql` |
| 65 | C | `202607230002_admin_customer_approval_statuses.sql` |
| 66 | C | `202607270001_retire_legacy_standard.sql` |
| 67 | C | `202607280001_location_scoped_pro_catalog_and_cardinality.sql` |
| 68 | C | `202607280002_disable_subscription_and_billing_writes.sql` |
| 69 | P2 | `202607280003_profile_review_agent_capability.sql` |
| 70 | P2 | `202607280004_profile_review_agent_foundation.sql` |
| 71 | P2 | `202607280005_legacy_ai_prescreen_archive_foundation.sql` |
| 72 | P2 | `202607280006_legacy_ai_prescreen_archive_execute.sql` |

Legend: B = 19 production-baseline migrations; H = 45 historical pending
migrations; C = four previously approved corrective migrations; P2 = four
Profile Review Agent Phase 2 migrations.

Notable ordering proof:

- `202606150002_subscription_status_preflight_values.sql` is position 21.
- `2026061600040_email_billing_lifecycle_preflight_values.sql` is position 25.
- `202606160004_observability_foundation.sql` is position 26.
- `202607280002_disable_subscription_and_billing_writes.sql` is position 68.
- The Phase 2 suffix is exactly positions 69–72.

The extra digit in `2026061600040` is intentional in the frozen package. Under
ordinal full-filename ordering, the character `0` sorts before `_`, so the
preflight file executes immediately before
`202606160004_observability_foundation.sql`. The runner uses
`[StringComparer]::Ordinal`, asserts both positions, rejects duplicate versions,
and reconstructs the same full basename from migration history for the
post-deployment 72-row assertion. No historical filename was changed.

Final Phase 2 suffix hashes:

| Migration | SHA-256 |
|---|---|
| `202607280003_profile_review_agent_capability.sql` | `e35d7a7c93014ee0581ac07d9339eff2e59488bfb76807ad118d10862c06fb89` |
| `202607280004_profile_review_agent_foundation.sql` | `a651a35e249f30985fc703240889a46b9fb4d389b10650fb30395a196c3bef2f` |
| `202607280005_legacy_ai_prescreen_archive_foundation.sql` | `35281342d2a43e6c2b88229c086d06300ca660081d7f9cab3592c4f9e49f29f5` |
| `202607280006_legacy_ai_prescreen_archive_execute.sql` | `213aa5f85bb07c86f45eef362d5b8eaf3caccfcaddcfb448ed0e30f010ab4dd7` |

## 3. SQL review of the four Phase 2 migrations

### 69 — capability

`202607280003_profile_review_agent_capability.sql` adds only
`profile_review_agent_manage` to `admin_capability`. It is additive and
data-preserving. PostgreSQL enum-value addition is not safely reversed in
place, so recovery is forward-only or PITR.

### 70 — disabled foundation

`202607280004_profile_review_agent_foundation.sql` adds the disabled queue,
records, canonical hashing, retention primitives, source immutability, locked
RPC boundary, and authoritative event ledger.

It is schema-additive but deliberately restrictive:

- Direct table authority is removed from `public`, `anon`, `authenticated`, and
  `service_role`.
- Forced RLS with no direct policies fails closed.
- The legacy `ai_prescreen` compatibility column becomes write-disabled.
- Submitted review material becomes update/delete immutable.
- Queue claim uses `FOR UPDATE SKIP LOCKED`; the settings row is held
  `FOR SHARE`, so a gate close cannot commit between gate validation and claim.
- Provider start rechecks the database gate, current configuration fingerprint,
  and current canonical source hash.
- Expired post-provider leases reconcile to
  `ambiguous_provider_outcome`; expired pre-provider leases remain reclaimable
  while enabled and cancel safely when the gate is off.
- Canonical JSON uses NFC, CRLF-to-LF conversion, approved edge trimming,
  C-ordered object keys, preserved array order, and SHA-256 fingerprints.
- The event type and actor taxonomies exactly match Phase 1.

It creates no worker, automatic trigger, schedule, or external call. Reversal
should not drop the audit/history layer ad hoc; keep it inert or use a reviewed
forward correction/PITR.

### 71 — locked archive foundation

`202607280005_legacy_ai_prescreen_archive_foundation.sql` adds the locked batch
and result archive, integrity/lifecycle constraints, immutable guards, and the
owner-only archive/verification function. It does not copy or clear source data
on its own. It is additive and should remain preserved during recovery.

### 72 — archive, verify, then clear

`202607280006_legacy_ai_prescreen_archive_execute.sql` takes an
`ACCESS EXCLUSIVE` lock on `business_ai_profile_revisions`, invokes the archive
function, verifies row counts, every source-to-archive tuple, per-row hashes,
aggregate digests, tenant identifiers, versions, and timestamps, and only then
clears `ai_prescreen`.

Exactly three named guards are temporarily disabled inside the same
transaction and re-enabled before commit. Only `ai_prescreen` is set to SQL
`NULL`; `updated_at` and all other source fields are preserved. The migration
then installs and validates the permanent null-only constraint.

This is intentionally destructive only to the customer-readable compatibility
copy. It is archive-preserving, verification-gated, and transactional. Any
exception rolls back the archive batch/results, source clear, trigger state,
constraint, and migration-history row.

## 4. Exact database-object inventory

Mechanical totals from the hash-frozen Phase 2 suffix:

| Object class | Count |
|---|---:|
| Tables | 10 |
| Explicit indexes | 23 |
| PK/UNIQUE backing indexes | 13 |
| Physical indexes added | 36 |
| Explicitly named constraints | 77 |
| Auto-named primary-key constraints | 10 |
| Constraint objects added | 87 |
| Functions | 39 |
| Triggers | 21 |
| RLS policies | 0 |

All ten tables have both `ENABLE ROW LEVEL SECURITY` and
`FORCE ROW LEVEL SECURITY`. There are deliberately no direct RLS policies:
direct privileges are revoked and access fails closed except through the
reviewed `SECURITY DEFINER` RPC boundary.

### Tables

1. `profile_review_agent_settings`
2. `profile_review_agent_runs`
3. `profile_review_agent_run_details`
4. `profile_review_agent_failures`
5. `profile_review_agent_findings`
6. `profile_review_agent_evidence`
7. `profile_review_agent_dispositions`
8. `profile_review_agent_events`
9. `profile_review_agent_legacy_archive_batches`
10. `profile_review_agent_legacy_results`

### Explicit indexes

`profile_review_agent_runs`:

- `profile_review_agent_runs_idempotency_idx`
- `profile_review_agent_runs_automatic_base_idx`
- `profile_review_agent_runs_active_automatic_idx`
- `profile_review_agent_runs_manual_request_idx`
- `profile_review_agent_runs_queue_idx`
- `profile_review_agent_runs_expired_lease_idx`
- `profile_review_agent_runs_revision_history_idx`
- `profile_review_agent_runs_tenant_history_idx`
- `profile_review_agent_runs_retry_idx`
- `profile_review_agent_runs_detail_expiry_idx`
- `profile_review_agent_runs_audit_expiry_idx`

Other agent tables:

- `profile_review_agent_failures_run_timeline_idx`
- `profile_review_agent_findings_run_ordinal_idx`
- `profile_review_agent_findings_run_identity_idx`
- `profile_review_agent_findings_run_severity_idx`
- `profile_review_agent_evidence_finding_ordinal_idx`
- `profile_review_agent_dispositions_finding_sequence_idx`
- `profile_review_agent_dispositions_no_branch_idx`
- `profile_review_agent_events_run_timeline_idx`
- `profile_review_agent_events_actor_timeline_idx`
- `profile_review_agent_legacy_batches_status_idx`
- `profile_review_agent_legacy_results_source_idx`
- `profile_review_agent_legacy_results_tenant_idx`

### Constraints

The table primary keys below are auto-named; every other listed constraint is
explicitly named in the migrations.

`profile_review_agent_settings`:

- `profile_review_agent_settings_pkey`
- `profile_review_agent_settings_approved_baseline_check`
- `profile_review_agent_settings_retention_check`
- `profile_review_agent_settings_production_locked_check`

`profile_review_agent_runs`:

- `profile_review_agent_runs_pkey`
- `profile_review_agent_runs_revision_tenant_fk`
- `profile_review_agent_runs_identity_unique`
- `profile_review_agent_runs_environment_fk`
- `profile_review_agent_runs_revision_version_check`
- `profile_review_agent_runs_trigger_check`
- `profile_review_agent_runs_manual_shape_check`
- `profile_review_agent_runs_status_check`
- `profile_review_agent_runs_hashes_check`
- `profile_review_agent_runs_configuration_check`
- `profile_review_agent_runs_retention_snapshot_check`
- `profile_review_agent_runs_lease_shape_check`
- `profile_review_agent_runs_attempt_check`
- `profile_review_agent_runs_provider_started_check`
- `profile_review_agent_runs_recommendation_check`
- `profile_review_agent_runs_terminal_result_check`
- `profile_review_agent_runs_failure_check`
- `profile_review_agent_runs_failure_status_check`
- `profile_review_agent_runs_provider_http_status_check`
- `profile_review_agent_runs_usage_check`
- `profile_review_agent_runs_actual_model_check`
- `profile_review_agent_runs_provider_response_id_check`
- `profile_review_agent_runs_details_purged_check`

`profile_review_agent_run_details`:

- `profile_review_agent_run_details_pkey`
- `profile_review_agent_run_details_run_fk`
- `profile_review_agent_run_details_snapshot_check`
- `profile_review_agent_run_details_projection_check`
- `profile_review_agent_run_details_output_check`
- `profile_review_agent_run_details_failure_check`
- `profile_review_agent_run_details_summary_check`
- `profile_review_agent_run_details_manual_reason_check`

`profile_review_agent_failures`:

- `profile_review_agent_failures_pkey`
- `profile_review_agent_failures_run_fk`
- `profile_review_agent_failures_attempt_check`
- `profile_review_agent_failures_classification_check`
- `profile_review_agent_failures_http_check`
- `profile_review_agent_failures_summary_check`
- `profile_review_agent_failures_detail_check`
- `profile_review_agent_failures_purge_check`

`profile_review_agent_findings`:

- `profile_review_agent_findings_pkey`
- `profile_review_agent_findings_run_fk`
- `profile_review_agent_findings_identity_unique`
- `profile_review_agent_findings_ordinal_check`
- `profile_review_agent_findings_source_check`
- `profile_review_agent_findings_identity_check`
- `profile_review_agent_findings_code_check`
- `profile_review_agent_findings_issue_kind_check`
- `profile_review_agent_findings_category_check`
- `profile_review_agent_findings_severity_check`
- `profile_review_agent_findings_vertical_check`
- `profile_review_agent_findings_primary_ref_check`
- `profile_review_agent_findings_related_refs_check`
- `profile_review_agent_findings_content_check`

`profile_review_agent_evidence`:

- `profile_review_agent_evidence_pkey`
- `profile_review_agent_evidence_finding_fk`
- `profile_review_agent_evidence_ordinal_check`
- `profile_review_agent_evidence_kind_check`
- `profile_review_agent_evidence_field_ref_check`
- `profile_review_agent_evidence_excerpt_check`

`profile_review_agent_dispositions`:

- `profile_review_agent_dispositions_pkey`
- `profile_review_agent_dispositions_finding_fk`
- `profile_review_agent_dispositions_identity_unique`
- `profile_review_agent_dispositions_supersedes_fk`
- `profile_review_agent_dispositions_sequence_check`
- `profile_review_agent_dispositions_value_check`
- `profile_review_agent_dispositions_actor_role_check`
- `profile_review_agent_dispositions_note_check`

`profile_review_agent_events`:

- `profile_review_agent_events_pkey`
- `profile_review_agent_events_run_fk`
- `profile_review_agent_events_type_check`
- `profile_review_agent_events_actor_check`
- `profile_review_agent_events_metadata_check`

`profile_review_agent_legacy_archive_batches`:

- `profile_review_agent_legacy_archive_batches_pkey`
- `profile_review_agent_legacy_batches_status_check`
- `profile_review_agent_legacy_batches_count_check`
- `profile_review_agent_legacy_batches_source_digest_check`
- `profile_review_agent_legacy_batches_archive_digest_check`
- `profile_review_agent_legacy_batches_lifecycle_check`

`profile_review_agent_legacy_results`:

- `profile_review_agent_legacy_results_pkey`
- `profile_review_agent_legacy_results_batch_fk`
- `profile_review_agent_legacy_results_version_check`
- `profile_review_agent_legacy_results_hash_check`

The source table gains one permanent correction:

- `business_ai_profile_revisions_ai_prescreen_must_be_null`

### Functions

Migration 70 creates these 37 exact signatures:

```text
public.protect_profile_review_agent_run_history()
public.protect_profile_review_agent_run_details()
public.protect_profile_review_agent_finding_history()
public.protect_profile_review_agent_evidence_history()
public.protect_profile_review_agent_disposition_history()
public.protect_profile_review_agent_failure_history()
public.reject_profile_review_agent_history_mutation()
public.reject_profile_review_agent_truncate()
public.validate_profile_review_agent_event_links()
public.validate_profile_review_agent_disposition_link()
public.profile_review_agent_normalize_jsonb(jsonb)
public.profile_review_agent_canonical_json(jsonb)
public.profile_review_agent_input_material_jsonb(uuid)
public.profile_review_agent_input_canonical_json(uuid)
public.compute_profile_review_agent_input_sha256(uuid)
public.compute_profile_review_agent_configuration_sha256(text,text,text,integer,boolean,boolean,boolean,text,text,text,text)
public.compute_profile_review_agent_base_review_key(uuid,text,text,text,text,text,text)
public.compute_profile_review_agent_manual_key(text,uuid)
public.profile_review_agent_require_service_role()
public.profile_review_agent_require_manager()
public.enqueue_profile_review_agent_run(uuid,public.feature_flag_environment)
public.load_profile_review_agent_claimed_source(uuid,uuid)
public.claim_profile_review_agent_runs(public.feature_flag_environment,text,integer,integer)
public.renew_profile_review_agent_lease(uuid,uuid,integer)
public.record_profile_review_agent_input(uuid,uuid,jsonb,jsonb)
public.mark_profile_review_agent_provider_started(uuid,uuid)
public.cancel_profile_review_agent_run(uuid,uuid,text)
public.fail_profile_review_agent_run(uuid,uuid,text,text,integer,jsonb)
public.reconcile_expired_profile_review_agent_runs(public.feature_flag_environment,integer)
public.complete_profile_review_agent_run(uuid,uuid,text,text,text,boolean,jsonb,jsonb,integer,integer,integer,integer,integer,integer)
public.purge_profile_review_agent_details(public.feature_flag_environment,integer)
public.purge_profile_review_agent_audit(public.feature_flag_environment,integer)
public.list_profile_review_agent_runs(uuid,integer)
public.get_profile_review_agent_run(uuid)
public.request_profile_review_agent_rerun(uuid,uuid,text)
public.record_profile_review_agent_disposition(uuid,uuid,text,text,uuid)
public.protect_profile_review_agent_source_material()
```

Migration 71 creates:

```text
public.protect_profile_review_agent_legacy_batch()
public.archive_legacy_ai_prescreen_results()
```

### Triggers

```text
profile_review_agent_settings:
  set_profile_review_agent_settings_updated_at
  reject_profile_review_agent_settings_truncate

profile_review_agent_runs:
  protect_profile_review_agent_run_history
  reject_profile_review_agent_runs_truncate

profile_review_agent_run_details:
  protect_profile_review_agent_run_details
  reject_profile_review_agent_run_details_truncate

profile_review_agent_failures:
  protect_profile_review_agent_failure_history
  reject_profile_review_agent_failures_truncate

profile_review_agent_findings:
  protect_profile_review_agent_finding_history
  reject_profile_review_agent_findings_truncate

profile_review_agent_evidence:
  protect_profile_review_agent_evidence_history
  reject_profile_review_agent_evidence_truncate

profile_review_agent_dispositions:
  protect_profile_review_agent_disposition_history
  reject_profile_review_agent_dispositions_truncate
  validate_profile_review_agent_disposition_link

profile_review_agent_events:
  protect_profile_review_agent_event_history
  validate_profile_review_agent_event_links

business_ai_profile_revisions:
  protect_profile_review_agent_source_material

profile_review_agent_legacy_archive_batches:
  protect_profile_review_agent_legacy_batch
  reject_profile_review_agent_legacy_batches_truncate

profile_review_agent_legacy_results:
  protect_profile_review_agent_legacy_results
```

All 21 triggers are protective, validating, timestamp-maintenance, or
retention-related. None enqueues or executes an agent or makes a network call.

### Privilege inventory

All direct privileges on all ten tables are revoked from `PUBLIC`, `anon`,
`authenticated`, and `service_role`. The reviewed grants are:

`service_role` (12):

- `enqueue_profile_review_agent_run(uuid,feature_flag_environment)`
- `load_profile_review_agent_claimed_source(uuid,uuid)`
- `claim_profile_review_agent_runs(feature_flag_environment,text,integer,integer)`
- `renew_profile_review_agent_lease(uuid,uuid,integer)`
- `record_profile_review_agent_input(uuid,uuid,jsonb,jsonb)`
- `mark_profile_review_agent_provider_started(uuid,uuid)`
- `cancel_profile_review_agent_run(uuid,uuid,text)`
- `fail_profile_review_agent_run(uuid,uuid,text,text,integer,jsonb)`
- `reconcile_expired_profile_review_agent_runs(feature_flag_environment,integer)`
- `complete_profile_review_agent_run(uuid,uuid,text,text,text,boolean,jsonb,jsonb,integer,integer,integer,integer,integer,integer)`
- `purge_profile_review_agent_details(feature_flag_environment,integer)`
- `purge_profile_review_agent_audit(feature_flag_environment,integer)`

`authenticated` (3):

- `list_profile_review_agent_runs(uuid,integer)`
- `get_profile_review_agent_run(uuid)`
- `record_profile_review_agent_disposition(uuid,uuid,text,text,uuid)`

`request_profile_review_agent_rerun(uuid,uuid,text)` remains explicitly
ungranted until a server-only dual-gated boundary is implemented.
`archive_legacy_ai_prescreen_results()` remains migration-owner-only. The
trigger-returning functions cannot be invoked as ordinary PostgREST RPCs and
operate only in trigger context.

## 5. Legacy archive procedure and evidence

The exact procedure is:

1. Lock the source table.
2. Inventory every non-null legacy value and compute a canonical SHA-256.
3. Create a batch in `copying` state.
4. Copy the payload plus organization, location, profile/revision identity,
   revision version/status, available source identifiers, and source timestamps.
5. Verify source count, archive count, every correspondence row, per-row hash,
   and aggregate digest.
6. Transition the batch to `verified`.
7. Clear only verified source values.
8. Verify zero non-null source values remain.
9. Mark the batch `completed`.
10. Install and validate the permanent `ai_prescreen IS NULL` constraint.

Final representative evidence:

- Source rows inventoried: 4.
- Archive rows: 4.
- Correspondence rows verified: 4.
- Remaining customer-readable source rows: 0.
- Source and archive digest:
  `26a921802bfac0a9d11e3e463754a15e211c8c6861c989f2396efd69b5ff36e8`.
- No-legacy case: 0 source, 0 archive, one completed zero-row batch, zero pending
  migrations after history-aware repeat.
- Sabotage case: verification failed before clear; 4 source rows remained
  hash-identical, 0 archive rows/batches committed, and migration 72 had 0
  history rows.
- Forward retry after removing only the disposable sabotage trigger archived
  4/4, cleared 4/4, matched the same digest, and committed exactly one migration
  72 history row.

## 6. Security assertions

Before Phase 2, `business_ai_profile_revisions.ai_prescreen` was a nullable
JSON compatibility field written directly by the legacy service-role
orchestrator. Its payload lived on the tenant-facing revision record, had no
separate locked archive, no archive batch/digest proof, and no authoritative
agent-specific audit ledger.

After Phase 2:

- Every legacy non-null value is copied into a forced-RLS, privilege-revoked
  archive and verified before the compatibility copy is cleared.
- The compatibility column remains present for application/schema
  compatibility, but a validated constraint and source guard require SQL
  `NULL` and prevent future writes.
- Internal run, finding, evidence, failure, disposition, and event data is held
  in forced-RLS tables with no direct application-role policy.
- Tenant-visible management access is possible only through audited,
  capability-checked RPCs; worker mutations are lease-bound service RPCs.
- Agent history has its own immutable authoritative ledger rather than relying
  on the shared `audit_logs` table.

The PostgreSQL test suite verifies:

- Only platform admin and operations possess
  `profile_review_agent_manage`.
- Support, billing admin, analyst, organization owner/admin/manager/staff, and
  anonymous callers cannot read internal findings.
- Authorized human access is RPC-only and writes immutable `run.viewed` and
  `findings.viewed` events before returning data.
- Direct select/insert/update/delete/truncate authority is absent for all
  application roles on all ten agent/archive tables.
- Forged run/lease, tenant, finding, disposition, and source identifiers fail
  closed.
- Tenant tuple fields are database-derived and protected by validated composite
  foreign keys.
- Earlier terminal runs, findings, evidence, failures, dispositions, and events
  cannot be rewritten.
- Disposition notes are mandatory and cannot be added after detail expiry or
  purge.
- Detail purge redacts/deletes detailed content; audit purge later removes the
  minimal run ledger; both are idempotent and service-only.
- Null/three-valued-logic bypasses are rejected for retention windows, lease and
  batch bounds, cancellation/failure classifications, normalized snapshots,
  provider projections, and management limits.
- Production shadow mode and production retention cannot be enabled by settings
  DML.
- Legacy writes and submitted-source update/delete attempts fail closed.

The database is ready for a future narrow worker boundary, but a normal
Supabase `service_role` remains a broadly trusted database role. A future
runtime phase must decide whether to issue a dedicated narrower database role
and must use the lease-token-bound source loader rather than broad source-table
queries.

## 7. PostgreSQL 17 rehearsal

The only approved rehearsal command is local and disposable:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
  -File scripts\profile-review-agent-phase2\Invoke-Phase2MigrationRehearsal.ps1
```

The runner uses:

- Image:
  `public.ecr.aws/supabase/postgres@sha256:9faa7279bcf1fd6834e65dc876b11e39cb53030bcb3d653beb7e5668200acbb5`
- PostgreSQL: 17.6.
- Docker network: `none`.
- No host port and no persistent volume.
- An exact scope label and mandatory exact-container cleanup in `finally`.
- Atomic migration SQL plus migration-history insertion.
- Exact 68-prefix and four-suffix hash verification before execution.

Final result:

| Scenario | Result |
|---|---|
| Fresh install of all 72 migrations | Passed |
| Production-schema baseline, then migrations 20–72 | Passed |
| Representative legacy values | Passed |
| No legacy values plus raw/history-aware repeat | Passed |
| Overlapping tenants plus true concurrent claim/enqueue | Passed |
| Archive sabotage, rollback assertions, and forward retry | Passed |

Additional evidence:

- 102/102 focused pgTAP assertions passed.
- 13/13 static Node migration/package tests passed.
- History-aware repeat found 0 pending migrations.
- Competing `SKIP LOCKED` claimant completed in 135 ms while the first claimant
  held a different row lock.
- Gate close waited 5,774 ms for the in-flight claim's settings share lock,
  proving there is no check/claim gate race.
- Out-of-scope side-effect fingerprint remained
  `a333abded3e4f07d04912b06df2ff293ff31618065592c4b0ff4bc9636aca0a8`.
- Enabled database gates after migration: 0.
- Agent runs created by migration: 0.
- Automatic agent triggers installed: 0.
- Active Pro catalog rows: 0.
- Billing writes remained locked.

Machine-readable evidence:
`artifacts/profile-review-agent-phase2/postgres17-rehearsal-result.json`.

## 8. Forward recovery and rollback

### Failure before migration 72

Keep every agent/application gate and all billing/Checkout/Pro controls off.
The earlier Phase 2 objects are inert and may remain installed. Diagnose the
failure and use a newly reviewed forward migration. Do not edit an already
committed migration, drop audit protections, or repair migration history
manually.

### Failure during migration 72

The migration transaction must leave source values, archive state, trigger
state, null-only constraint, and migration history unchanged. Confirm:

- all expected source values and external hashes remain;
- archive batch/result counts are zero for the failed attempt;
- migration 72 is absent from history;
- the three source-table triggers are enabled.

Correct the external cause or add a reviewed forward correction, then rerun the
same approval-gated atomic operation. The disposable sabotage rehearsal proves
this path.

### Successful migration followed by failed application verification

Do not refill `ai_prescreen` and do not remove the locked archive. Leave the
database at 72 with the Profile Review Agent, Checkout, billing, and Pro
disabled; roll back only the separately deployed application release. Use PITR
only if reviewers decide the committed schema itself must be reversed.

### Required future production recovery point

Before any future production execution, confirm a fresh named backup or PITR
point immediately before migration 69 and record its timestamp/change ticket.
No production recovery point was created or inspected in Phase 2 because
production access was prohibited.

## 9. Unresolved rollout blockers and assumptions

This is not yet a production deployment package.

1. The current application still schedules legacy `runProfilePrescreen()` after
   profile submission and can contact a provider before the new database guard
   rejects its write. A separately approved application release must disable
   that path before any database rollout.
2. The new application-level Profile Review Agent environment gate and its
   immediate pre-provider recheck do not exist yet and must remain absent/off.
3. No automatic enqueue trigger, queue worker, provider client, retention
   scheduler, or server-only manual-rerun boundary exists.
4. Runtime redaction, strict model-output schema/semantic evidence validation,
   provider timeout/abort behavior, and the Restoration/HVAC/Plumbing
   prompt-injection evaluation belong to Phase 3.
5. A future production preflight must verify migration ownership and the
   owner's `rolsuper`/`rolbypassrls` behavior required by forced-RLS
   `SECURITY DEFINER` functions.
6. The existing production migration runner and billing unlock/relock tools are
   frozen to the 68-migration state. They must not be used after migration 72.
   Separate 72-aware, host/PITR/change-ticket/hash-gated production and
   emergency tools require review.
7. No production deployment command is included because Phase 2 did not
   authorize production access or deployment.

## 10. Approval boundary

Approval of this packet approves only the frozen local Phase 2 migration
package for the next review. It does not approve Phase 3, staging deployment,
production deployment, OpenAI/Anthropic use, Checkout, billing writes, Pro
activation, or creation of Stripe records.
