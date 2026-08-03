# Final Production Migration Approval Packet

**Prepared:** 2026-07-28  
**Package verdict:** verified for the explicit SHA-256-locked runner  
**Production deployment performed:** no  
**Production database accessed:** no  
**Stripe records created:** no  
**Checkout enabled:** no  
**Pro activated:** no  
**Approval status:** blocked until the production recovery point and all
environment/change-control attestations below are recorded

This packet treats Claude's production preflight as authoritative: production
is PostgreSQL 17 and has exactly the first 19 repository migrations applied
through `202606140002_communication_hub_operations.sql`. The deployment package
contains the exact 45 pre-existing pending migrations, unchanged, plus four
corrective migrations.

## Non-negotiable deployment boundary

- Do not use `supabase db push` for this package.
- Use only `Invoke-ProductionMigration.ps1`, which verifies the exact inventory,
  ordinals, unique versions, and SHA-256 hashes before it can connect.
- Keep `BACC_PUBLIC_SIGNUP_ENABLED=false`.
- Keep `BACC_STRIPE_CHECKOUT_ENABLED=false`.
- Keep every Stripe secret, webhook secret, and Price variable unset.
- Keep the Pro catalog inactive.
- Before the first pending migration, revoke `USAGE` on `public` from `anon`,
  `authenticated`, and `service_role`.
- Do not restore general schema usage until the stronger final location index,
  final billing lock, schema assertions, and rollback-only two-location tests
  all pass.
- General schema usage may then return, but subscription and billing mutation
  privileges remain revoked until the separate billing-unlock change is
  approved and executed.

## Exact 68-migration execution order

`B` is the 19-migration production baseline, `H` is one of the 45 unchanged
historical pending migrations, and `C` is one of the four corrective
migrations.

| # | Class | Migration |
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
| 21 | C | `202606150002_subscription_status_preflight_values.sql` |
| 22 | H | `202606160001_settings_operations.sql` |
| 23 | H | `202606160002_admin_operations.sql` |
| 24 | H | `202606160003_email_foundation.sql` |
| 25 | C | `2026061600040_email_billing_lifecycle_preflight_values.sql` |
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
| 65 | H | `202607230002_admin_customer_approval_statuses.sql` |
| 66 | H | `202607270001_retire_legacy_standard.sql` |
| 67 | C | `202607280001_location_scoped_pro_catalog_and_cardinality.sql` |
| 68 | C | `202607280002_disable_subscription_and_billing_writes.sql` |

Counts are exactly `B=19`, `H=45`, `C=4`, total `68`.

## Filename, version, and ordering proof

Run:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
  -File scripts/production-migration/Test-MigrationPackage.ps1
```

Required output:

```text
MIGRATION_INVENTORY_OK total=68 baseline=19 historical=45 corrective=4 versions_unique=68
MIGRATION_ORDER_OK subscription_preflight=21 email_preflight=25 location_pro=67 billing_lock=68
MIGRATION_HASHES_OK package=49
```

The check fails unless:

- exactly 68 `.sql` files exist;
- all 68 numeric version prefixes are unique;
- the 19 baseline filenames are exact;
- the manifest contains exactly 45 historical and four corrective files;
- ordinal full-filename sorting equals the table above;
- the corrective migrations occupy positions 21, 25, 67, and 68;
- every one of the 49 deployable files matches its recorded SHA-256.

### The two questioned enum filenames

`202606150002_subscription_status_preflight_values.sql` is position **21**. It
sorts after historical `202606150001` and before historical `202606160001`.
Its version is unique.

The originally proposed
`2026061600080_email_billing_lifecycle_preflight_values.sql` is **not in the
approval package**. Its extra digit was intentional as an attempt to create an
insertion point, but the installed Supabase CLI placed it before
`202606160008_billing_notifications.sql`, not after it. In the old 68-file
inventory it would have occupied position **29**, between historical
`202606160007` and `202606160008`; it was unique, but its intended position was
not proven and its variable-length timestamp caused local/remote ordering
ambiguity.

It was replaced with
`2026061600040_email_billing_lifecycle_preflight_values.sql`, now position
**25**, immediately after `202606160003_email_foundation.sql` creates
`email_type` and before `202606160004_observability_foundation.sql`. Supabase
CLI 2.106.0 displayed the local sequence as:

```text
202606160003
2026061600040
202606160004
202606160005
```

That proves the local filename position needed for a clean repository replay.
It does **not** make the variable-length timestamp safe for ordinary
`supabase db push` history reconciliation: [Supabase documents that migrations
are applied in timestamp order and that the CLI compares local timestamps with
`supabase_migrations.schema_migrations`](https://supabase.com/docs/guides/deployment/database-migrations),
and the installed CLI
displayed divergence when a variable-length timestamp is a strict prefix
extension of an existing timestamp. Therefore:

- the old `2026061600080...` extra digit is not approved;
- the replacement `2026061600040...` is safe only under the explicit
  manifest runner;
- native `supabase db push`, `migration up`, hosted branching migration
  automation, or any filename-derived production deployment is a stop
  condition for this package.

This limitation is a direct consequence of inserting a corrective migration
between adjacent committed historical versions without renaming or editing
those historical migrations. The package resolves it by using an exact,
hash-locked manifest and writing the same unique version/name pair to Supabase
migration history in the transaction that applies each file.

## Corrective migration review

| Corrective migration | SQL behavior | Classification | Reversal |
|---|---|---|---|
| `202606150002_subscription_status_preflight_values.sql` | Adds and commits `pending_payment`, `pending_activation`, and `suspended` to `subscription_status` before billing functions, policies, constraints, or indexes consume them. | Additive; no row deletion; prerequisite. | Enum labels are not safely removed in place. Restore the pre-deployment recovery point if reversal is required. |
| `2026061600040_email_billing_lifecycle_preflight_values.sql` | Adds and commits `payment_confirmed`, `past_due`, `suspended`, and `reactivated` to `email_type` after that enum exists and before lifecycle templates consume the labels. | Additive; no row deletion; prerequisite; manifest-gated. | Enum labels are not safely removed in place. Restore if reversal is required. |
| `202607280001_location_scoped_pro_catalog_and_cardinality.sql` | Fails closed if a legacy organization-scoped Pro subscription or duplicate open location subscription exists; inserts one inactive location-scoped Pro plan; creates the stronger one-open-subscription-per-location unique index across all nonterminal states, including `suspended`; preserves the old organization-scoped rows and creates no assignment records. | Additive catalog row and index plus read-only data assertions. No destructive DDL or data deletion. Operationally gated by the schema fence. | Prefer a reviewed forward correction. Restore if the whole package must be removed. Do not delete or reassign production subscriptions ad hoc. |
| `202607280002_disable_subscription_and_billing_writes.sql` | Revokes all mutation RPC execution, direct billing-table DML, and invoice sequence access from application roles. | Privilege-restricting, not data-destructive. Final operational lock. | Reversible only through the documented, approval-gated `Invoke-BillingUnlock.ps1`; never by an informal grant/edit. |

## Rehearsal result

The package was replayed from an exact 19-migration baseline in an isolated
`public.ecr.aws/supabase/postgres:17.6.1.134` container with no production
connection and no host port. Each migration and history insert was
transactional.

Final result:

```text
MIGRATION_INVENTORY_OK total=68 baseline=19 historical=45 corrective=4 versions_unique=68
MIGRATION_ORDER_OK subscription_preflight=21 email_preflight=25 location_pro=67 billing_lock=68
MIGRATION_HASHES_OK package=49
PREDEPLOY_CHECKS_OK
POSTDEPLOY_ASSERTIONS_OK
STANDARD_PRO_TWO_LOCATION_TESTS_OK
BILLING_UNLOCK_ASSERTIONS_OK
BILLING_UNLOCK_RELOCK_TEST_OK
REHEARSAL_OK postgres=17 baseline=19 historical=45 corrective=4 package=49
```

Application/package verification on the same source state also passed:

```text
npm run typecheck: PASS
npm run build: PASS (Next.js 15.5.19, 95 static pages generated)
targeted Node tests: 146 passed, 0 failed
```

The exact 45 historical files all passed unchanged. The two reproduced raw
failures and the relevant non-failing dependency issue were:

1. Historical `202606160006_billing_foundation.sql` failed with SQLSTATE
   `55P04` because it added `pending_payment`/`pending_activation` and consumed
   them in partial indexes in the same transaction.
2. After that correction, historical
   `202606160009_email_billing_lifecycle.sql` failed with SQLSTATE `55P04`
   because it added billing email labels and inserted rows using them in the
   same transaction.
3. `202607130001_location_scoped_subscription_resolution.sql` creates a
   PL/pgSQL body whose phone-routing tables arrive in `202607130002`. PostgreSQL
   defers statement planning, so creation passes; the schema fence prevents
   invocation during the one-file dependency window.

The destructive/data-sensitive inventory is:

- `202606160006_billing_foundation.sql` drops two older live-subscription
  indexes and creates per-plan replacements.
- Trigger drops are replacement operations and do not delete table rows.
- No top-level `DROP TABLE`, `TRUNCATE`, or `DELETE FROM` executes.
- Catalog/email migrations seed or update rows.
- Cumulative entitlement migration updates catalog/subscription entitlements
  and unambiguous live activated-service rows.
- `202607270001` deactivates the legacy Standard row.
- The final Pro correction inserts an inactive row and an additional stronger
  index.
- Active phone-route, open-phone-thread, legacy Pro, and open location
  subscription assumptions are all executable preflight/fail-closed checks.

The temporary per-plan location index cannot expose production to multiple open
location subscriptions because the public schema fence is installed before the
historical billing migration, remains installed through the final stronger
index and final write lock, and Checkout/public signup stay disabled.

## Required production recovery point

No production backup was accessed or confirmed during packet preparation.
Deployment approval must remain blocked until an operator records all of the
following immediately before installing the schema fence:

- production project/database identifier and expected direct database host;
- provider-native PITR enabled and healthy, or a confirmed restorable physical
  backup if PITR is unavailable;
- the exact latest recoverable UTC timestamp immediately before deployment
  (target: no more than 15 minutes before the schema fence);
- provider backup/recovery-point identifier;
- retention window covering the deployment and verification period;
- most recent successful restore-drill identifier/date and runbook owner;
- an independent encrypted logical schema/history export for diagnosis;
- the same recovery-point identifier in the change ticket and
  `-RecoveryPointId` runner argument.

The backup must predate the schema fence and the first migration. A logical dump
alone is not the approved reversal for committed enum labels and index/function
transitions. [Supabase's backup documentation describes PITR as restoring to a
chosen point with seconds-level granularity and notes that restoration causes
project downtime](https://supabase.com/docs/guides/platform/backups).

## Pre-deployment inventory checks

### 1. Local immutable package

Run `Test-MigrationPackage.ps1` and require the three exact `*_OK` lines shown
above. Any extra file, missing file, duplicate version, wrong ordinal, or hash
mismatch is a stop.

### 2. Approved application release/configuration

Attach deployment-platform evidence showing:

```text
BACC_PUBLIC_SIGNUP_ENABLED=false
BACC_STRIPE_CHECKOUT_ENABLED=false
STRIPE_SECRET_KEY=<unset>
STRIPE_WEBHOOK_SECRET=<unset>
STRIPE_PRICE_STANDARD=<unset>
STRIPE_PRICE_PRO=<unset>
STRIPE_PRICE_PRO_PLUS=<unset>
STRIPE_PRICE_STANDARD_SETUP=<unset>
STRIPE_PRICE_PRO_SETUP=<unset>
STRIPE_PRICE_PRO_PLUS_SETUP=<unset>
```

The application now requires
`BACC_STRIPE_CHECKOUT_ENABLED === "true"` in addition to a test-mode Stripe
client and complete test Price catalog. Credentials alone cannot enable
Checkout. Confirm the billing maintenance release is live before `-Execute`.

Expected black-box results before the database command:

- public signup is unavailable;
- a customer cannot create a Checkout Session;
- no call reaches Stripe Checkout;
- billing/subscription mutation paths show maintenance/unavailable behavior;
- existing-customer read-only login and billing views still work as intended.

### 3. Read-only production SQL

Run:

```powershell
psql -X -v ON_ERROR_STOP=1 -d $env:PRODUCTION_DATABASE_URL `
  -f scripts/production-migration/predeploy-checks.sql
```

Expected result is `PREDEPLOY_CHECKS_OK`, PostgreSQL major version 17, and
exactly 19 migration-history rows. The script also requires:

- exact baseline version inventory;
- the original six `subscription_status` labels;
- no billing-foundation objects outside migration history;
- no legacy or unexpected Pro subscription;
- no location with duplicate open subscriptions;
- no invalid/duplicate active phone route;
- no duplicate open phone thread.

Counts printed for ordinary production rows are inventory evidence and may be
nonzero; every fail-closed predicate above must be zero.

### 4. Operational checks

- approved change ticket, named executor, observer, and recovery owner;
- direct, session-capable PostgreSQL connection, not a transaction pooler;
- expected host independently copied from production configuration;
- sufficient lock/statement window and low-traffic maintenance period;
- replication/health normal and no other migration/deployment in progress;
- recovery point recorded and restorable;
- application kill switches confirmed from the deployed environment, not a
  local `.env` file.

## Exact approval-gated production command

This is the only approved database deployment command:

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

Without `-Execute`, the command validates the package and changes no database.
With `-Execute`, the runner:

1. verifies the target URI scheme and exact host;
2. verifies all 68 files, 68 unique versions, exact order, and 49 hashes;
3. requires the change ticket, recovery point, approval token, and every
   application safety attestation;
4. runs `predeploy-checks.sql`;
5. revokes `public` schema usage from all three application roles;
6. applies the 49 manifest files one at a time, each in a transaction with its
   exact Supabase history insert;
7. runs locked-state schema assertions;
8. runs rollback-only Standard/Pro two-location tests;
9. restores general schema usage only to `authenticated` and `service_role`;
10. reruns the locked-state assertions and stops with billing writes disabled.

## Post-deployment assertions and tests

### Database assertions

Run:

```powershell
psql -X -v ON_ERROR_STOP=1 -d $env:PRODUCTION_DATABASE_URL `
  -f scripts/production-migration/postdeploy-assertions.sql
```

Expected: `POSTDEPLOY_ASSERTIONS_OK`. It proves:

- exactly the expected 68 version/name pairs, with no extra or missing history;
- PostgreSQL 17;
- exact `subscription_status` label order, including `suspended`;
- all four billing lifecycle email labels;
- original organization-scoped Pro catalog compatibility row unchanged and
  inactive;
- the new location-scoped Pro row exact and inactive;
- zero active Pro catalog rows;
- the active Standard location catalog row and cumulative entitlements;
- the strong `subscriptions_one_open_location_idx` and every nonterminal state;
- no duplicate open location subscriptions;
- no organization-scoped Pro compatibility assignment;
- no application-role execution privilege on any billing mutation RPC;
- no application-role direct billing-table DML.

### Rollback-only database test

Run:

```powershell
psql -X -v ON_ERROR_STOP=1 -d $env:PRODUCTION_DATABASE_URL `
  -f scripts/production-migration/standard-pro-two-location-tests.sql
```

Expected: `STANDARD_PRO_TWO_LOCATION_TESTS_OK` and `ROLLBACK`. It proves:

- two Standard locations in one organization may each have one subscription;
- each resolves its own exact subscription;
- Standard does not resolve the Pro entitlement;
- a second open plan at the same location is rejected by the final index;
- two Pro locations in one organization may each have one subscription;
- each resolves its own exact Pro subscription;
- Pro resolves cumulative Communication Hub, AI Front Desk, and AI Business
  Operations entitlements;
- no organization-scoped compatibility assignment is created;
- Pro remains inactive in the catalog;
- no fixture survives.

### Application tests

Run the approved commit:

```powershell
npm run typecheck
npm run build
node --test `
  tests/production-migration-approval-packet.test.mjs `
  tests/billing-foundation.test.mjs `
  tests/billing-ui.test.mjs `
  tests/standard-pro-pricing.test.mjs
```

Expected: all commands exit zero. Then perform black-box tests against the
deployed application:

- `BACC_PUBLIC_SIGNUP_ENABLED=false` still blocks public signup;
- `BACC_STRIPE_CHECKOUT_ENABLED=false` keeps the billing UI in manual mode;
- no Checkout Session or Stripe object is created;
- Pro is absent from active/selectable catalog results;
- existing-customer read-only billing/subscription views work;
- every subscription/billing mutation remains denied while the database lock
  is installed;
- ordinary nonbilling customer/admin read flows pass.

## Controlled billing-write restoration

Billing writes are **not** restored by the 68th migration or the production
migration runner. They require a second change approval after every database
and application check above has passed.

The unlock restores only the exact pre-lock RPC workflow:

- `create_pending_subscription` to `authenticated`;
- payment confirmation, payment failure, suspension, and reactivation to
  `authenticated` and `service_role`;
- activation approval and cancellation to `authenticated`;
- legacy `create_customer_foundation` only to `service_role`;
- invoice sequence `USAGE, SELECT` only to `service_role`.

It does not restore direct table DML, enable Checkout, enable signup, or
activate Pro.

Approval-gated command:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
  -File scripts/production-migration/Invoke-BillingUnlock.ps1 `
  -DatabaseUrl $env:PRODUCTION_DATABASE_URL `
  -ExpectedHost 'EXPECTED_PRODUCTION_DB_HOST' `
  -ChangeTicket 'APPROVED_BILLING_UNLOCK_TICKET' `
  -RecoveryPointId 'SAME_CONFIRMED_BACKUP_OR_PITR_ID' `
  -ApprovalToken 'APPROVED-CAPRILINKS-BILLING-UNLOCK-20260728' `
  -PostDeploymentVerificationPassed `
  -PublicSignupDisabled `
  -CheckoutFeatureFlagDisabled `
  -StripeEnvironmentCleared `
  -ProRemainsInactive `
  -Execute
```

The runner first executes the full locked-state assertions. It then applies
`billing-unlock.sql` and `billing-unlock-assertions.sql` in one transaction. If
an assertion fails, all grants roll back and billing remains locked.

Checkout requires a future, separate application approval and release that
changes `BACC_STRIPE_CHECKOUT_ENABLED`; this billing unlock deliberately leaves
that flag false. Production Stripe Checkout is outside this packet.

## Emergency relock

If application verification fails after the controlled unlock, immediately run:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
  -File scripts/production-migration/Invoke-BillingRelock.ps1 `
  -DatabaseUrl $env:PRODUCTION_DATABASE_URL `
  -ExpectedHost 'EXPECTED_PRODUCTION_DB_HOST' `
  -ChangeTicket 'APPROVED_EMERGENCY_RELOCK_TICKET' `
  -ApprovalToken 'APPROVED-CAPRILINKS-BILLING-RELOCK-20260728' `
  -Execute
```

The relock reuses the exact SQL in corrective migration 68 and proves the full
locked state in the same transaction.

## Stop conditions

Abort before or during deployment if any of the following occurs:

- production host, project, PostgreSQL major version, or migration baseline
  differs;
- recovery point is absent, stale, unhealthy, outside retention, or not
  recorded in the change ticket;
- package inventory, order, uniqueness, or hash validation fails;
- anyone proposes `supabase db push`, hosted branch migration automation, or a
  command other than the approved runner;
- public signup or Checkout flag is enabled;
- any Stripe variable is populated;
- billing maintenance is not deployed;
- legacy organization-scoped Pro subscriptions exist;
- duplicate open location subscriptions exist;
- active phone-route/open-thread preconditions fail;
- another schema deployment is running, database health is abnormal, or
  required locks cannot be obtained within the approved window;
- any migration, history insert, assertion, or two-location test exits nonzero;
- the strong location index or final billing lock is not installed;
- Pro becomes active, a Stripe record appears, or a public mutation succeeds;
- post-deployment database or application verification fails.

On any failure, preserve logs, the failed filename, SQLSTATE, history inventory,
index definitions, and relevant row counts. Do not edit a historical migration,
repair migration history informally, delete subscriptions, or manufacture
compatibility assignments.

## Rollback and recovery

### Failure before corrective migrations

- Keep public signup, Checkout, Stripe variables, and billing maintenance in
  their disabled state.
- Keep the schema fence installed if it was reached.
- The failed file and history insert roll back together; prior files remain
  committed.
- Preferred recovery is restore to the recorded pre-deployment PITR point, then
  verify the exact 19-migration baseline before reopening schema access.
- If a reviewed forward fix is chosen instead, add a new corrective migration,
  rehearse the complete package again, regenerate hashes, and obtain new
  approval.

### Failure during a corrective migration

- The current corrective file rolls back transactionally; earlier enum labels
  or historical migrations may already be committed.
- Do not attempt an in-place down migration for enum labels or dropped/replaced
  indexes/functions.
- Restore the recorded recovery point for full reversal, or create a reviewed
  forward corrective migration and repeat the entire rehearsal/approval cycle.
- Do not remove or reassign production subscription rows to force an index.

### Migrations succeed but application verification fails

- Do not run the billing unlock.
- Keep the final database lock, Checkout flag, signup flag, Stripe environment,
  and Pro inactivity unchanged.
- Roll back/fix the application release first; the additive database may remain
  at 68 migrations while billing is locked if compatibility checks allow it.
- If the database itself must be reverted, restore the recorded pre-deployment
  recovery point and verify the 19-migration baseline.
- If verification fails after the separate billing unlock, run the documented
  emergency relock first, then roll back/fix the application.

## Expected final production state for this migration change

After the 68-migration runner succeeds and before any separate billing unlock:

- migration history contains exactly 68 expected version/name pairs;
- general authenticated/service read access is restored;
- every subscription creation and billing mutation RPC is locked;
- direct billing-table DML is locked;
- public signup is disabled;
- Checkout's explicit application flag is disabled;
- Stripe secrets and Prices are absent;
- no Stripe object has been created;
- the original organization-scoped catalog compatibility behavior is
  preserved without assignment records;
- the strong one-open-subscription-per-location index is active;
- the new location-scoped Pro catalog row exists but is inactive;
- Pro is not selectable or activated.

That locked, inactive state is the required stopping point for this approval
packet.

## Package files

- `supabase/migrations/202606150002_subscription_status_preflight_values.sql`
- `supabase/migrations/2026061600040_email_billing_lifecycle_preflight_values.sql`
- `supabase/migrations/202607280001_location_scoped_pro_catalog_and_cardinality.sql`
- `supabase/migrations/202607280002_disable_subscription_and_billing_writes.sql`
- `scripts/production-migration/Test-MigrationPackage.ps1`
- `scripts/production-migration/migration-order.sha256`
- `scripts/production-migration/predeploy-checks.sql`
- `scripts/production-migration/postdeploy-assertions.sql`
- `scripts/production-migration/standard-pro-two-location-tests.sql`
- `scripts/production-migration/Invoke-MigrationRehearsal.ps1`
- `scripts/production-migration/Invoke-ProductionMigration.ps1`
- `scripts/production-migration/billing-unlock.sql`
- `scripts/production-migration/billing-unlock-assertions.sql`
- `scripts/production-migration/Invoke-BillingUnlock.ps1`
- `scripts/production-migration/billing-relock.sql`
- `scripts/production-migration/Invoke-BillingRelock.ps1`
- `tests/production-migration-approval-packet.test.mjs`
