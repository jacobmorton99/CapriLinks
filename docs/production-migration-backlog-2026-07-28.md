# Production Migration Backlog and Rehearsal Report

**Status:** verified package awaiting approval  
**Date:** 2026-07-28  
**Production changes made:** none  
**Production Stripe Checkout enabled:** no  
**Pro catalog activated:** no

This report treats Claude's production preflight as the current production
source of truth: 19 migrations are applied through
`202606140002_communication_hub_operations.sql`, and the following 45
pre-existing historical migrations are unapplied.

## Safety boundary

- Public signup must remain disabled.
- `BACC_STRIPE_CHECKOUT_ENABLED=false` must remain deployed. Stripe
  credentials alone cannot enable Checkout.
- All Stripe secret, webhook, and Price environment variables must remain
  absent during and after this deployment.
- The existing application only accepts `sk_test_` Stripe keys, but that is not
  the migration safety boundary. The database write fence and final privilege
  revocations are the authoritative controls.
- Before the first package migration, remove `USAGE` on `public` from `anon`,
  `authenticated`, and `service_role`. This prevents historical `GRANT`
  statements from reopening any API path during the file-by-file sequence.
- Restore general schema usage only after the final billing-lockdown migration,
  schema assertions, and rollback-only test cases pass.
- The final state still denies subscription/billing mutation RPC execution and
  direct billing-table DML to `anon`, `authenticated`, and `service_role`.
- `ai_business_operations_location_monthly` remains `is_active = false`.
- Do not use `supabase db push` for this package. Use the hash-locked runner,
  which applies the explicit mixed-version order and records each file in the
  Supabase migration table in the same transaction as that file.

## Controlled rehearsal environment

- Image: `public.ecr.aws/supabase/postgres:17.6.1.134`
- Engine: PostgreSQL 17.6
- Isolation: local Docker containers with no host port and no production
  connection
- Production-equivalent baseline: empty Supabase system schema plus the exact
  first 19 repository migrations
- Baseline result: 19/19 applied; 37 public tables after baseline
- Historical files: exact repository contents, SHA-256 locked
- Transaction behavior: each migration file applied with
  `psql --single-transaction` and `ON_ERROR_STOP=1`
- Test data behavior: Standard/Pro cases run inside a transaction and roll back

The final packaged rehearsal completed with:

```text
REHEARSAL_OK postgres=17 baseline=19 historical=45 corrective=4 package=49
PREDEPLOY_CHECKS_OK
POSTDEPLOY_ASSERTIONS_OK
STANDARD_PRO_TWO_LOCATION_TESTS_OK
```

## Failures reproduced and corrected

### 1. Billing enum/index transaction failure

Raw historical migration 7,
`202606160006_billing_foundation.sql`, failed at line 87:

```text
ERROR: unsafe use of new value "pending_payment" of enum type subscription_status
SQLSTATE: 55P04
HINT: New enum values must be committed before they can be used.
```

Cause: the file adds `pending_payment` and `pending_activation`, then uses those
labels in partial unique-index predicates in the same transaction.

Correction:
`202606150002_subscription_status_preflight_values.sql` commits
`pending_payment`, `pending_activation`, and `suspended` before the billing
foundation. `suspended` is therefore present before lifecycle functions or the
final cardinality index depend on it.

### 2. Email enum/template transaction failure

After the first correction, historical migration 10,
`202606160009_email_billing_lifecycle.sql`, failed at line 44:

```text
ERROR: unsafe use of new value "payment_confirmed" of enum type email_type
SQLSTATE: 55P04
HINT: New enum values must be committed before they can be used.
```

Cause: the file adds four `email_type` labels and inserts template rows using
those labels in the same transaction.

Correction:
`2026061600040_email_billing_lifecycle_preflight_values.sql` commits
`payment_confirmed`, `past_due`, `suspended`, and `reactivated` after the email
type exists and before the historical lifecycle migration consumes them.

### 3. Deferred function dependency window

`202607130001_location_scoped_subscription_resolution.sql` creates a
PL/pgSQL `resolve_voice_assistant_request` body that queries
`phone_routing_setups` and `phone_routing_verifications`; those tables are
created by the immediately following
`202607130002_phone_routing_setup_foundation.sql`.

PostgreSQL accepts the function because PL/pgSQL statement planning is deferred,
but invoking it between those two commits would fail. The public schema fence
prevents invocation during that window. No historical migration was edited.

## Complete 45-migration result

Every historical file below passed unmodified in the final PostgreSQL 17 run.
The finding column records the two files that failed before their preceding
corrective enum migrations were added.

| # | Historical migration | Final result | Finding |
|---:|---|---|---|
| 1 | `202606150001_customer_operational_workflows.sql` | PASS | Raw pass |
| 2 | `202606160001_settings_operations.sql` | PASS | Raw pass |
| 3 | `202606160002_admin_operations.sql` | PASS | Raw pass |
| 4 | `202606160003_email_foundation.sql` | PASS | Raw pass |
| 5 | `202606160004_observability_foundation.sql` | PASS | Raw pass |
| 6 | `202606160005_auth_hardening.sql` | PASS | Raw pass |
| 7 | `202606160006_billing_foundation.sql` | PASS | Raw `55P04`; fixed by preceding enum migration |
| 8 | `202606160007_billing_payment_method_optional.sql` | PASS | No additional failure |
| 9 | `202606160008_billing_notifications.sql` | PASS | Its enum addition is committed before later use |
| 10 | `202606160009_email_billing_lifecycle.sql` | PASS | `55P04` after first correction; fixed by preceding email enum migration |
| 11 | `202606160010_organization_invitation_management.sql` | PASS | No additional failure |
| 12 | `202606160011_communication_endpoint_provisioning.sql` | PASS | No additional failure |
| 13 | `202606160012_admin_capability_communication_manage.sql` | PASS | Enum committed before dependent function |
| 14 | `202606160013_has_admin_capability_communication_manage.sql` | PASS | Depends on #13 |
| 15 | `202606160014_create_organization_location.sql` | PASS | No additional failure |
| 16 | `202606160015_admin_capability_ai_front_desk_manage.sql` | PASS | Enum committed before dependent function |
| 17 | `202606160016_has_admin_capability_ai_front_desk_manage.sql` | PASS | Depends on #16 |
| 18 | `202606160017_ai_knowledge_sources.sql` | PASS | Creates types/table before use |
| 19 | `202606160018_sync_knowledge_on_profile_approval.sql` | PASS | Depends on #18 |
| 20 | `202606260001_website_crawl_enums.sql` | PASS | Types committed before crawl tables |
| 21 | `202606260002_website_crawl_jobs.sql` | PASS | Depends on #20 and knowledge source schema |
| 22 | `202606260003_website_crawl_pages.sql` | PASS | Depends on #20-21 |
| 23 | `202606290001_fix_activate_upserts_activated_services.sql` | PASS | Intermediate function replacement |
| 24 | `202606300001_missed_call_follow_up.sql` | PASS | Open-phone-thread uniqueness prechecked |
| 25 | `202607090001_inbound_sms_lead_notification.sql` | PASS | Intermediate function replacement |
| 26 | `202607090002_update_standard_pro_pricing.sql` | PASS | Catalog data mutation |
| 27 | `202607090003_ai_front_desk_entitlement_foundation.sql` | PASS | Catalog/function correction |
| 28 | `202607090004_ai_front_desk_inbound_wiring.sql` | PASS | Depends on #27 |
| 29 | `202607100001_ai_profile_prescreen.sql` | PASS | Additive nullable column |
| 30 | `202607100002_ai_voice_pilot_foundation.sql` | PASS | Creates call-session schema before later functions |
| 31 | `202607100003_profile_fact_provenance.sql` | PASS | Creates provenance schema before draft-function replacement |
| 32 | `202607130001_location_scoped_subscription_resolution.sql` | PASS | Deferred dependency window fenced |
| 33 | `202607130002_phone_routing_setup_foundation.sql` | PASS | Satisfies #32 runtime dependency |
| 34 | `202607130003_activation_phone_evidence_guard.sql` | PASS | Depends on #33 |
| 35 | `202607130004_billing_commitment_authorization.sql` | PASS | Replaces subscription-creation RPC; API remains fenced |
| 36 | `202607130005_cumulative_package_entitlements.sql` | PASS | Top-level catalog/subscription/service reconciliation |
| 37 | `202607130006_activation_setup_subscription_binding.sql` | PASS | Adds FK/index and final activation binding functions |
| 38 | `202607130007_atomic_customer_onboarding.sql` | PASS | Depends on tenant/profile helpers |
| 39 | `202607130008_active_ai_message_revision_guard.sql` | PASS | Trigger replacement |
| 40 | `202607130009_admin_capability_role_lab_manage.sql` | PASS | Enum committed before #41 |
| 41 | `202607130010_worker_operating_foundation.sql` | PASS | Depends on #30, #33, #40 |
| 42 | `202607210001_website_funnel_events.sql` | PASS | Additive table/indexes |
| 43 | `202607230001_customer_activation_approval_gate.sql` | PASS | Depends on activation, phone, and binding foundations |
| 44 | `202607230002_admin_customer_approval_statuses.sql` | PASS | Depends on #43 |
| 45 | `202607270001_retire_legacy_standard.sql` | PASS | Deactivates old $399 catalog row only |

Non-failing notices were limited to expected `IF EXISTS`/`IF NOT EXISTS`
behavior: existing `pgcrypto`, absent replaceable triggers, and enum labels
already committed by the corrective migrations.

## Required corrective migrations

1. `202606150002_subscription_status_preflight_values.sql`
   - Commits `pending_payment`, `pending_activation`, and `suspended`.
   - Runs before billing indexes and lifecycle functions.

2. `2026061600040_email_billing_lifecycle_preflight_values.sql`
   - Commits four billing lifecycle `email_type` labels.
   - Runs after `email_type` is created and before template insertion.

3. `202607280001_location_scoped_pro_catalog_and_cardinality.sql`
   - Fails closed if a legacy organization-scoped Pro subscription unexpectedly
     exists; it creates no compatibility-assignment records.
   - Preserves both original organization-scoped
     `ai_business_operations_*` plan rows unchanged and inactive.
   - Adds inactive `ai_business_operations_location_monthly`, with cumulative
     Standard + Pro entitlements, `$1,499/mo`, `$799` setup, and
     `location_limit = 1`.
   - Builds `subscriptions_one_open_location_idx` across every nonterminal
     state, including `trialing` and `suspended`.
   - Keeps the older per-plan index in place as a harmless redundant guard,
     avoiding a destructive index drop. The new location-only unique index is
     the stronger effective invariant.

4. `202607280002_disable_subscription_and_billing_writes.sql`
   - Revokes all subscription/billing mutation RPC execution from `public`,
     `anon`, `authenticated`, and `service_role`.
   - Revokes direct billing-table DML from `anon`, `authenticated`, and
     `service_role`.
   - Revokes invoice-sequence use.
   - Leaves read RPCs available after general schema access is restored.

## Index transitions and destructive/data-changing statements

### Top-level destructive DDL

- `202606160006_billing_foundation.sql` drops
  `subscriptions_one_live_org_scope_idx` and
  `subscriptions_one_live_location_scope_idx`, then creates per-plan indexes.
  This is the only historical top-level index removal.
- Trigger `DROP ... IF EXISTS` statements in the phone routing, cumulative
  entitlement, activation-binding, and message-revision migrations replace
  triggers and do not delete table data.
- `DELETE` statements found in the phone-routing migration are inside functions
  and triggers. They are not executed merely by applying the migration.
- No historical top-level `DROP TABLE`, `TRUNCATE`, or `DELETE FROM` runs during
  deployment.

### Top-level data changes

- Email foundation seeds nine email templates.
- Billing foundation seeds six inactive catalog rows and adds nullable billing
  columns to existing subscriptions.
- Email billing lifecycle seeds four templates.
- Pricing migration changes three monthly plan prices and activation flags.
- AI Front Desk entitlement foundation updates the monthly Standard
  entitlement template.
- Cumulative package entitlement migration updates all six catalog templates,
  updates matching nonlegacy subscription entitlements, and reconciles
  unambiguous live `activated_services` rows.
- Legacy Standard retirement sets `communication_hub_monthly.is_active = false`.
- Final correction inserts one inactive location-scoped Pro row.

### Uniqueness/constraint transitions that depend on production data

- Active phone endpoints must have a nonblank provider account reference.
- Active phone routes must be unique by provider, provider account, and
  normalized address.
- Open phone conversations must be unique by contact and endpoint.
- The final location subscription index requires no location to have more than
  one nonterminal subscription.
- The final Pro correction requires no organization-scoped
  `ai_business_operations` subscription. If this assumption changes, stop for
  reviewed reconciliation; do not create synthetic assignment records.

The historical per-plan location index temporarily permits different open plans
at one location. It cannot expose production because schema `USAGE` is revoked
for all API roles before that index is installed and remains revoked until the
stronger final index and final write-lock migration both pass.

## Function dependency order

- Baseline helpers `set_updated_at`, `has_platform_role`,
  `is_platform_operator`, tenant-access helpers, and core tenant/profile tables
  must exist before the 45-file chain.
- Email lifecycle values require `email_type` from
  `202606160003_email_foundation.sql`.
- Billing functions require the committed subscription labels and billing
  tables/catalog created by `202606160006_billing_foundation.sql`.
- `confirm_subscription_payment` is replaced by
  `202606160007_billing_payment_method_optional.sql`.
- `has_admin_capability` is replaced after each committed capability enum
  addition and finally by the Role Lab migration.
- `approve_business_ai_profile_revision` is replaced after knowledge-source
  creation and again after activation subscription binding.
- `activate_business_ai_profile` is replaced multiple times; the operative
  version is from `202607130006_activation_setup_subscription_binding.sql`.
  The hard fence prevents calls to intermediate definitions.
- `resolve_voice_assistant_request` gains a one-file deferred dependency on
  phone-routing tables; the following migration supplies them.
- `create_pending_subscription` is hardened by
  `202607130004_billing_commitment_authorization.sql` and then disabled by the
  final write-lock migration.
- The location-scoped Pro correction intentionally runs only after pricing,
  cumulative entitlements, location resolution, activation binding, and legacy
  tier retirement.

## Pre-deployment checks

The executable checks require:

- PostgreSQL major version 17.
- Exactly the 19 expected migration-history versions, with no extra versions.
- The original six-label `subscription_status`.
- No billing foundation objects outside migration history.
- No legacy/unexpected Pro subscriptions.
- No duplicate open location subscriptions.
- No invalid or duplicate active phone routes.
- No duplicate open phone threads.
- A confirmed production backup/PITR recovery point.
- Public signup disabled.
- Stripe key, webhook secret, and every Stripe Price variable cleared.
- A deployed billing-maintenance response so public forms and routes cannot
  create subscriptions or Checkout Sessions.

Run the read-only SQL directly:

```powershell
psql -X -v ON_ERROR_STOP=1 -d $env:PRODUCTION_DATABASE_URL `
  -f scripts/production-migration/predeploy-checks.sql
```

Or validate the package without changing a database:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
  -File scripts/production-migration/Invoke-ProductionMigration.ps1 `
  -DatabaseUrl 'postgresql://placeholder.example/postgres' `
  -ExpectedHost 'placeholder.example'
```

## Exact production deployment sequence

1. Obtain change approval and record a backup/PITR recovery point.
2. Deploy/confirm maintenance behavior, `BACC_PUBLIC_SIGNUP_ENABLED=false`, and
   all Stripe variables absent.
3. Run `predeploy-checks.sql`.
4. Install the database hard fence:
   `REVOKE USAGE ON SCHEMA public FROM anon, authenticated, service_role`.
5. Apply the 49 files in the exact order and with the exact SHA-256 values in
   `migration-order.sha256`. Each file and its migration-history insert are one
   transaction.
6. Run `postdeploy-assertions.sql` while the hard fence is still installed.
7. Run `standard-pro-two-location-tests.sql`; it rolls back all fixture data.
8. Restore general schema access only:
   `GRANT USAGE ON SCHEMA public TO authenticated, service_role`.
9. Run `postdeploy-assertions.sql` again.
10. Stop. Leave subscription/billing mutation privileges revoked, Stripe
    variables absent, and the Pro catalog inactive pending a separate approval.

The approval-gated runner executes that exact sequence:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
  -File scripts/production-migration/Invoke-ProductionMigration.ps1 `
  -DatabaseUrl $env:PRODUCTION_DATABASE_URL `
  -ExpectedHost 'EXPECTED_PRODUCTION_DB_HOST' `
  -ChangeTicket 'APPROVED_CHANGE_TICKET' `
  -RecoveryPointId 'CONFIRMED_BACKUP_OR_PITR_ID' `
  -ApprovalToken 'APPROVED-CAPRILINKS-MIGRATION-20260728' `
  -PublicSignupDisabled `
  -CheckoutFeatureFlagDisabled `
  -StripeEnvironmentCleared `
  -BillingMaintenanceDeployed `
  -Execute
```

This command is for the later approved deployment window. It was not run
against production during this task.

## Post-deployment schema assertions

The assertion package verifies:

- 68 total migration-history rows: 19 baseline + 45 historical + 4 corrective.
- Exact `subscription_status` order, including committed `suspended`.
- All billing lifecycle email labels.
- The original organization-scoped Pro rows remain unchanged and inactive.
- The new location-scoped Pro row is correct and inactive.
- No active Pro catalog row.
- The stronger unique location index contains every nonterminal status.
- No location has multiple open subscriptions.
- No organization-scoped Pro compatibility record exists.
- Every subscription/billing write RPC is nonexecutable by all application
  roles.
- Every billing table is nonwritable by all application roles.

## Rollback and recovery

Every file is transactional, so a failure rolls back that file and its migration
history row. Earlier files remain committed.

If any step fails:

1. Keep public signup, Stripe configuration, billing routes, and schema access
   disabled.
2. Do not rerun a partially diagnosed file and do not edit historical SQL.
3. Capture the failed filename, PostgreSQL error/SQLSTATE, migration history,
   catalog rows, subscription rows, and index definitions.
4. If the failure is a data assertion or unique-index conflict, reconcile data
   only through a reviewed corrective migration; never delete or reassign
   subscriptions ad hoc.
5. If the failure is a forward-fixable DDL/function issue, add a new corrective
   migration, repeat the full PostgreSQL 17 rehearsal, refresh the SHA-256
   manifest, and resume only after approval.
6. If rollback to the original production shape is required, restore the
   pre-deployment backup/PITR point. Do not attempt an in-place down migration:
   committed enum labels are not safely removable, historical indexes were
   dropped, and later functions replace earlier definitions.
7. Restore API schema access only after either the full package passes or the
   database has been restored and the original 19-migration baseline is
   reverified.

Because all billing and public writes are fenced, no customer billing write
should need to be merged across a point-in-time restore.

## Standard and Pro two-location cases

The rollback-only SQL test proves:

- Standard subscriptions for two locations in one organization are allowed.
- Each Standard location resolves its exact subscription.
- Standard does not resolve the Pro entitlement.
- A simultaneous Standard + Pro open subscription at the same location is
  rejected by `subscriptions_one_open_location_idx`.
- Pro subscriptions for two locations in one organization are allowed.
- Each Pro location resolves its exact subscription.
- Pro resolves cumulative `communication_hub`, `ai_front_desk`, and
  `ai_business_operations` entitlements from that exact location row.
- No organization-scoped compatibility assignment is created.
- The Pro catalog remains inactive.
- All fixtures are rolled back.

## Package contents

- `supabase/migrations/202606150002_subscription_status_preflight_values.sql`
- `supabase/migrations/2026061600040_email_billing_lifecycle_preflight_values.sql`
- `supabase/migrations/202607280001_location_scoped_pro_catalog_and_cardinality.sql`
- `supabase/migrations/202607280002_disable_subscription_and_billing_writes.sql`
- `scripts/production-migration/migration-order.sha256`
- `scripts/production-migration/predeploy-checks.sql`
- `scripts/production-migration/postdeploy-assertions.sql`
- `scripts/production-migration/standard-pro-two-location-tests.sql`
- `scripts/production-migration/Invoke-MigrationRehearsal.ps1`
- `scripts/production-migration/Invoke-ProductionMigration.ps1`
- `docs/final-production-migration-approval-packet-2026-07-28.md`

Reproduce the verified local package:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
  -File scripts/production-migration/Invoke-MigrationRehearsal.ps1
```
