# Profile Review Agent Phase 3 local database verification

Date: 2026-07-28  
Scope: disposable local PostgreSQL 17 only  
Production approval: not granted

## Purpose and boundary

This package verifies the Phase 3 queue and lease contract against the exact
hash-locked 72-migration database without changing a historical migration or
adding a migration. It is a providerless database exercise, not a live agent
evaluation.

The runner:

- starts one disposable container from the pinned PostgreSQL 17 Supabase image;
- requires the image to be present locally (`--pull never`);
- gives the container no network (`--network none`);
- applies the 68-migration frozen prefix and four Phase 2 migrations in exact
  ordinal order, one transaction per migration;
- verifies every migration SHA-256 value against the existing Phase 2
  manifests;
- reruns the 102 Phase 2 pgTAP assertions;
- exercises the queue, claims, leases, failure paths, stale reads, and tenant
  denials with synthetic Restoration, HVAC, and Plumbing data;
- compares a canonical before-and-after fingerprint over all 68 out-of-scope
  public tables plus every auth base table present in the controlled clone
  (with `auth.users` required);
- closes the development database shadow gate before assertions finish; and
- removes only the exact container it created in a `finally` block.

It does not connect to Supabase, staging, or production; invoke a provider;
create a Stripe object; change Checkout flags; unlock billing; or activate Pro.

## Immutable migration input

The only accepted migration input is:

1. `scripts/profile-review-agent-phase2/frozen-68-migration-order.sha256`
2. `scripts/profile-review-agent-phase2/phase2-migration-order.sha256`

The runner stops unless there are exactly 72 SQL files, all 72 filename
versions are unique, ordinal sorting matches both manifests, and every
migration hash matches. It also separately asserts:

- `202606150002_subscription_status_preflight_values.sql` is position 21;
- `2026061600040_email_billing_lifecycle_preflight_values.sql` is position 25;
- `202606160004_observability_foundation.sql` is position 26;
- `202607280002_disable_subscription_and_billing_writes.sql` is position 68;
- the four Profile Review Agent migrations occupy positions 69 through 72.

The Phase 2 manifests, evidence, pgTAP suite, and migrations are consumed
read-only by this package.

## Preconditions

- Run from the repository root on a workstation with Docker available.
- The exact pinned image must already exist locally:
  `public.ecr.aws/supabase/postgres@sha256:9faa7279bcf1fd6834e65dc876b11e39cb53030bcb3d653beb7e5668200acbb5`.
- Do not provide Supabase project credentials, provider credentials, Stripe
  credentials, or production environment files.
- Choose a new container name using the required
  `caprilinks-profile-review-phase3-` prefix.
- Confirm no local process is using the requested exact container name.

Optional read-only preflight:

```powershell
docker image inspect public.ecr.aws/supabase/postgres@sha256:9faa7279bcf1fd6834e65dc876b11e39cb53030bcb3d653beb7e5668200acbb5
node --test tests/profile-review-agent-phase3-database-package.test.mjs
```

## Authorized local command

This is the complete command. It has no production mode or project-reference
parameter:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\profile-review-agent-phase3\Invoke-Phase3DatabaseVerification.ps1 -ContainerName caprilinks-profile-review-phase3-approval
```

Expected terminal marker:

```text
PHASE3_DATABASE_VERIFICATION_OK postgres=17.x migrations=72 phase2_assertions=102 provider_calls=0
```

Expected local evidence:

```text
artifacts/profile-review-agent-phase3/postgres17-verification-result.json
```

The evidence is a local test artifact, not production deployment evidence. It
must report `production_accessed`, `staging_accessed`,
`persistent_supabase_project_accessed`, and `provider_requested` as false;
`provider_calls` as zero; network as `none`; both fingerprints as equal; all
database gates disabled after verification; billing still locked; and active
Pro rows as zero.

## Scenarios and expected results

| Scenario | Expected result |
| --- | --- |
| Exact 72-migration replay | 72 history rows, PostgreSQL major version 17, Phase 2 post-deployment assertions pass |
| Phase 2 regression | 102/102 pgTAP assertions pass |
| Disabled enqueue | Service enqueue is rejected while the development database gate is false |
| Duplicate enqueue | Repeated automatic delivery returns the original run and appends no second queue event |
| Concurrent claim | Two real sessions claim different runs; session B skips the row locked by session A instead of blocking |
| Successful lifecycle | One providerless mocked result persists exactly one normalized deterministic finding and evidence row |
| Visible provider failure | A mocked rate-limit boundary creates one terminal failed run and no partial finding |
| Pre-provider interruption | An expired lease is reclaimed once with a new token; the old token is rejected; no provider-start boundary was crossed |
| Post-provider interruption | Expiration after the provider-start boundary becomes one terminal `ambiguous_provider_outcome` failure |
| Database gate closure | Provider-start transition is denied and the remaining run is cancelled without provider activity |
| Tenant isolation | An organization owner receives the same denial for a real foreign run ID and a forged run ID; a platform manager cannot attach a disposition to a forged finding ID |
| Stale result | A platform manager sees the successful older revision run as stale and both manager reads are audited |
| Side-effect boundary | The canonical before/after digest over all non-agent public tables and every auth base table present in the controlled clone is unchanged |
| Final inert state | Five runs are terminal, no lease remains, all database gates are false, legacy `ai_prescreen` is null, billing remains locked, and Pro is inactive |

The mocked provider identifiers stored in the successful test row are synthetic
data. Their presence does not represent a network request.

## Stop conditions

Stop immediately and do not treat the package as passed if any of these occur:

- the migration count is not 72;
- a version is duplicated, missing, altered, or out of ordinal order;
- either manifest hash check fails;
- the database reports a PostgreSQL major version other than 17;
- Docker attempts to pull an image or use a network;
- any migration, Phase 2 assertion, Phase 3 SQL assertion, or cleanup-scoped
  command fails;
- session B blocks instead of demonstrating `SKIP LOCKED`;
- the before/after out-of-scope fingerprint differs;
- a staging or production database gate becomes enabled;
- the final development database gate remains enabled;
- a provider call is attempted;
- `ai_prescreen`, billing, subscription, activation, messaging, telephony,
  worker configuration, permissions, or Pro catalog state changes;
- the exact disposable container cannot be removed.

On a failed assertion, preserve the terminal output and any generated local
evidence for diagnosis. Do not weaken an assertion, alter a frozen migration,
or proceed to a persistent environment to work around a local failure.

## Recovery and rerun

The database and all synthetic rows exist only inside the disposable
network-isolated container. The runner's recovery action is therefore narrowly
scoped:

1. Let the `finally` block remove the exact named container.
2. Confirm no container with the Phase 3 verification label remains:

   ```powershell
   docker ps -a --filter label=caprilinks.scope=profile-review-phase3-verification --format "{{.Names}}"
   ```

3. Correct only new Phase 3 test tooling or runtime application code.
4. Rerun with a new, uniquely named Phase 3 container.

There is no production rollback procedure for this command because it has no
production connection path. If cleanup fails, remove only the exact container
name printed by the runner after verifying its Phase 3 label. Do not use a
wildcard or remove unrelated containers.

## Known Phase 3 boundary

The database rehearsal passes its defined scenarios, but the later runtime
audit found five stop items in the exact 72-migration contract:

- the submit and enqueue path lacks one atomic database transaction;
- provider start returns an existing timestamp rather than a one-shot
  acquired/not-acquired result, and completion does not recheck the database
  gate;
- `request_profile_review_agent_rerun(uuid, uuid, text)` has no executable
  application grant;
- input material takes `business_name` from the mutable profile row instead of
  the submitted revision; and
- failed runs are constrained to discard an actual returned model identifier.

The local assertion deliberately records the missing rerun grant instead of
silently using a broad or undocumented grant. The other findings are supported
by the frozen SQL and runtime review. All require explicit authorization for a
future forward-only corrective migration and fresh PostgreSQL 17 rehearsal.
They do not justify modifying a Phase 2 historical migration.

The complete evidence, acceptance matrix, and corrective scope are in
`phase-3-local-runtime-approval-packet-2026-07-28.md`.

## Result

Verified locally on 2026-07-28. The final fresh run passed on PostgreSQL 17.6:

- 72/72 hash-locked migrations applied in order;
- 102/102 Phase 2 pgTAP assertions passed;
- both concurrent claim sessions completed and session B returned in 158 ms;
- five synthetic runs reached terminal state: one succeeded, two failed, and
  two cancelled;
- the before/after SHA-256 fingerprint was identical:
  `c5178772bc446f3b137fff42b7e0b1c0f20533f4ca135eecaf762b889dcb1028`;
- zero database shadow gates remained enabled;
- the application shadow gate and Checkout/billing flags were not changed;
- billing writes remained locked and active Pro rows remained zero;
- provider requests remained zero; and
- no Phase 3 verification container remained after cleanup.

The machine-readable evidence is
`artifacts/profile-review-agent-phase3/postgres17-verification-result.json`.
Its recorded scope is `disposable-local-only`, with production, staging, and
persistent Supabase access all false.
