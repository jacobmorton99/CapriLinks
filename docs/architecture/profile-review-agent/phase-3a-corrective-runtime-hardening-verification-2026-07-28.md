# CapriLinks Profile Review Agent — Phase 3A corrective runtime hardening verification

Date: 2026-07-28
Scope: the single narrowly-scoped forward corrective migration and disposable
PostgreSQL 17 rehearsal authorized by the Phase 3 approval packet's section 13
and section 18, plus the JavaScript-runtime changes needed to use it.
Production approval: not granted
Staging approval: not granted
Live-provider approval: not granted

## 1. Authorization and boundary

The Phase 3 local runtime approval packet
(`phase-3-local-runtime-approval-packet-2026-07-28.md`) stopped at the Phase 3
boundary and identified five frozen-schema defects plus one database-gate
completion gap that could not be corrected in application code. It authorized
only "the narrowly scoped forward corrective migration/runtime adjustments in
section 13 and a fresh disposable PostgreSQL 17 rehearsal." Jacob separately
authorized exactly this bounded Phase 3A scope:

1. Make submission and queue creation atomic.
2. Add a one-shot execution fence so a provider call cannot occur twice for
   the same run.
3. Re-check both shadow-mode gates immediately before persisting results and
   abort safely if either has changed.
4. Implement the runtime authorization path for manual reruns using the
   approved `profile_review_agent_manage` capability.
5. Freeze all model input from the submitted profile revision (or immutable
   snapshot), never from mutable live profile fields.
6. Persist the actual provider/model identifier whenever one is available,
   including failure paths.
7. Add regression tests proving each of these behaviors.

Nothing else. This packet accounts for that exact scope. It does not
authorize enabling either shadow gate, a real OpenAI request, a staging or
production deployment, an admin review interface, Pro catalog activation, or
Stripe Checkout/billing writes — all remain exactly as locked at the Phase 3
boundary.

## 2. What this phase added

One new, additive, forward-only migration:

- `supabase/migrations/202607280007_profile_review_agent_runtime_safety_corrections.sql`

It performs, in order:

- a pre-flight guard refusing to apply unless every database shadow gate is
  closed and the durable queue is empty;
- adds `provider_dispatch_token uuid` to `profile_review_agent_runs` with a
  `not valid`→`validate` fence-consistency check;
- extends `protect_profile_review_agent_run_history()` to keep the new
  dispatch token, and every existing immutable-history field, protected;
- redefines `profile_review_agent_input_material_jsonb` to derive
  `business_name` from the submitted revision's `business_information`
  instead of the mutable `business_ai_profiles.business_name` (Blocker 4);
- adds `profile_review_agent_enqueue_internal` (used by both the automatic
  queue path and a new atomic submission path) and
  `submit_business_ai_profile_revision_with_review_queue`, a service-only RPC
  that performs the human submission and the queue/event insert in one
  transaction, gated on both a caller-supplied application-gate confirmation
  and the database's own re-checked `shadow_enabled` row (Blocker 1);
- adds `acquire_profile_review_agent_provider_fence`, a one-shot RPC that
  atomically flips `provider_request_started_at`/`provider_dispatch_token`
  from null exactly once per run and returns `NULL` to every later caller,
  re-validating the lease, database gate, configuration fingerprint, and
  input snapshot hash before doing so (Blocker 2);
- replaces the `actual_model` check constraint so a `running`/`failed` run
  may carry a bounded, allowlisted-format actual model identifier, not only a
  `succeeded` one (Blocker 5 precondition);
- adds `fail_profile_review_agent_run_with_identity`, which accepts an
  optional dispatch token plus actual model/response id/usage, rejects
  provider-identity fields on a pre-dispatch (no-token) failure, validates the
  model/response-id format, and delegates to the original
  `fail_profile_review_agent_run` for the terminal write (Blocker 5);
- adds `complete_profile_review_agent_run_guarded`, which holds the settings
  row lock for the run's environment for the duration of the completion
  transaction, re-validates `shadow_enabled` and the configuration
  fingerprint under that lock, and only then delegates to
  `complete_profile_review_agent_run` (Blocker 3 gap in section 13 — "database
  gate does not recheck its gate while accepting completion after provider
  start");
- adds a `require_terminal_profile_review_rerun_parent` trigger so a manual
  rerun can only be inserted against a `succeeded`/`failed`/`cancelled` parent
  run; and
- revokes all privileges on the three retired unfenced entry points
  (`mark_profile_review_agent_provider_started`,
  `fail_profile_review_agent_run`, `complete_profile_review_agent_run`) from
  every role including `service_role`, grants the three new fenced/guarded
  functions to `service_role` only, and grants the existing
  `request_profile_review_agent_rerun(uuid,uuid,text)` to `authenticated`
  (Blocker 3 — it already existed from Phase 2 with the right capability
  check inside it; it had never been reachable).

Runtime changes consuming the new surface:

- `lib/profile-review-agent/submission.ts` — calls
  `submit_business_ai_profile_revision_with_review_queue` when a Profile
  Review environment is configured, passing the server-derived application
  gate state; falls back to the plain legacy-closed-gate submission RPC when
  no environment is configured.
- `lib/profile-review-agent/database.ts` — repository methods for
  `acquireProviderFence`, `fail` (via `fail_profile_review_agent_run_with_identity`),
  and `complete` (via `complete_profile_review_agent_run_guarded`).
- `lib/profile-review-agent/runtime.mjs` — `processProfileReviewClaim` calls
  `acquireProviderFence` immediately before provider construction; a `null`
  result returns `status: "duplicate_delivery"` without ever calling the
  provider; the application gate and configuration fingerprint are re-read
  before dispatch, polled every 250ms while the request is in flight, and
  re-read once more immediately before the guarded completion call; every
  failure path (including a rejected/ambiguous one) carries whatever partial
  provider identity was actually observed through to
  `fail_profile_review_agent_run_with_identity`.
- `app/actions/profile-review-agent.ts` — new authenticated server action
  `requestProfileReviewAgentRerunAction`, gated on
  `has_admin_capability('profile_review_agent_manage')`, calling
  `request_profile_review_agent_rerun`. No admin UI was added; this is the
  authorized runtime entry point required by item 4, with no page wired to it
  yet (matching the "no admin review interface" boundary).

No historical migration was edited. No shadow gate was enabled outside a
disposable rehearsal database. No Stripe, HighLevel, Telnyx, Retell, Vapi,
email, SMS, call, or customer-operation request was made. No real OpenAI
request was made.

## 3. JavaScript/runtime verification

83 focused tests across
`tests/profile-review-agent-runtime.test.mjs`,
`tests/profile-review-agent-input-security.test.mjs`,
`tests/ai-profile-prescreen.test.mjs`, and
`tests/profile-review-agent-phase3-database-package.test.mjs`: **83/83
passed**, including, by name:

- `duplicate delivery loses the one-shot fence and cannot construct, fail,
  cancel, or complete`
- `application gate is rechecked after validation immediately before guarded
  persistence`
- `database gate closure immediately before provider start records a failure
  and blocks the provider`
- `an application environment change between gate reads blocks provider
  dispatch`
- `application gate closure aborts an in-flight request and records an
  ambiguous terminal failure`
- `a fast response is rejected when the application gate closes between
  dispatch and acceptance`
- `incorrect returned model fails and is never silently replaced`
- `worker refuses multi-claim batches so a later lease cannot expire behind
  an earlier provider call`

## 4. PostgreSQL 17 rehearsal

New package: `scripts/profile-review-agent-phase3a/` (orchestrator, SQL
fixtures/scenarios, migration manifest) plus
`artifacts/profile-review-agent-phase3a/postgres17-verification-result.json`
(machine-checked evidence). The orchestrator
(`Invoke-Phase3ADatabaseVerification.ps1`) reuses the exact pinned image,
`--network none`, and hash-locked frozen-68/Phase-2-4 manifests from Phase 2
and Phase 3 unmodified, adds a one-entry manifest for migration 007, and
verifies the on-disk migration set is exactly those 73 files in that exact
order before doing anything else.

Result (from the evidence artifact, generated
2026-07-29T00:54:40Z UTC): **`result: passed`**, PostgreSQL 17.6, 0 provider
calls, `container_network: none`, no production/staging/persistent Supabase
access.

| Scenario | Result |
| --- | --- |
| `baseline_72_migration_phase2_pgtap_102_of_102` | passed |
| `exact_73_migration_apply` | passed |
| `phase2_pgtap_deviation_fully_explained_by_migration_007` | passed |
| `atomic_submit_and_enqueue` | passed |
| `one_shot_provider_dispatch_fence_concurrency` | passed |
| `database_gate_recheck_at_completion` | passed |
| `mutable_business_name_guard` | passed |
| `actual_model_persisted_on_failure` | passed |
| `manual_rerun_authorization` | passed |
| `out_of_scope_side_effect_fingerprint` | passed |
| `final_boundary_assertions` | passed |

### 4.1 Frozen 72-migration prefix, reconfirmed unmodified

Migration 007 is additive-only after the exact, already-approved 72-migration
package. `scripts/profile-review-agent-phase3a/sql/postdeploy-assertions.sql`
extends Phase 2's own postdeploy assertions (unedited, still authoritative for
the exact 72-migration package) to the new 73-migration ordinal, and the
orchestrator separately applies the unmodified 72-migration prefix to its own
disposable database and reruns the historical Phase 2 pgTAP suite there
first: **102/102 passed**, identical to Phase 3's own published result,
proving migration 007 changes nothing about the state that already existed
before it.

### 4.2 The historical Phase 2 pgTAP deviation is fully explained, not silently accepted

Once migration 007 is applied, rerunning the same historical
`supabase/tests/profile_review_agent_phase2.sql` file (left completely
unedited) produces exactly six `not ok` results — tests 33, 47, 58, 63, 64,
65 — before a later fixture step in that same file hits a
`permission denied for function mark_profile_review_agent_provider_started`
error, which aborts the shared pgTAP transaction and leaves the remaining 36
assertions (66–102) unexercised by that file for this migration state.

Every one of those results traces to exactly one of the two documented
Blocker 2/3 corrections, not an unrelated regression:

- Test 33 ("manual rerun remains locked until a server-only dual-gated
  boundary exists") asserted the *absence* of the `authenticated` execute
  grant on `request_profile_review_agent_rerun` — migration 007 deliberately
  adds that grant (Blocker 3). Its failure is the intended, positive result.
- Tests 47, 58, 63, 64, 65 and the final permission-denied abort all
  originate from the historical suite calling
  `mark_profile_review_agent_provider_started` / `fail_profile_review_agent_run`
  directly as `service_role` — migration 007 deliberately revokes all
  privileges on those three retired entry points from every role, including
  `service_role`, with no regrant (Blocker 2's "revoke the bypassable old
  service grant"). The suite's own shared fixture for tests 66–102 depends on
  completing a run through that same retired path, so those 36 assertions
  cannot execute post-correction — not because the underlying protections
  broke, but because the historical fixture's *construction mechanism* was
  intentionally retired.

The orchestrator captures this precisely rather than papering over it: it
asserts the *observed* `not ok` set equals the *exactly-expected* set
`{33,47,58,63,64,65}` (recorded in the evidence artifact as
`post_migration_007_pgtap_expected_deviations` /
`..._observed_deviations`) and that the abort happens at the expected
permission boundary — not a looser "some things failed" tolerance. Neither
the historical migrations nor `supabase/tests/profile_review_agent_phase2.sql`
were edited to make this pass; a new, separate
`scripts/profile-review-agent-phase3a/sql/postdeploy-assertions.sql` was
added instead, and the retired/replaced protections are independently
re-proven at the SQL layer by this phase's own scenarios (§4.3–§4.7) and by
the already-passing 83/83 JavaScript suite (§3), which covers tenant
isolation, forged identifiers, and disposition/audit authorization through
the current (Phase-3-approved) entry points.

### 4.3 Blocker 1 — atomic submit+enqueue

`scripts/profile-review-agent-phase3a/sql/submit-enqueue.sql` proves, against
real transactions:

- with the application gate reported closed, submission commits but no run
  is created;
- with both gates open, the revision's status transition, the queue row, and
  its `run.queued` event all commit together as one atomic result; and
- **rollback under real interruption**: a temporary `before insert` trigger
  on `profile_review_agent_runs` was installed to raise mid-enqueue for one
  specific revision, the atomic RPC was called, and the raised exception
  rolled back *both* the queue insert and the revision's `draft`→`in_review`
  transition — proving the fix is genuine same-transaction atomicity, not
  best-effort sequencing. The same revision was then resubmitted cleanly
  after removing the sabotage trigger, showing the correction does not
  structurally impede ordinary submission.

### 4.4 Blocker 2 — one-shot provider-dispatch fence under real concurrency

`scripts/profile-review-agent-phase3a/sql/concurrency-fence-a.sql` /
`-b.sql` run as two genuinely separate PostgreSQL sessions (via a background
job) against the *same* claimed run and lease. Session A opens an explicit
transaction, acquires the fence, and holds it open under `pg_sleep(3)`.
Session B's own fence-acquisition attempt is issued only once
`pg_stat_activity` confirms session A is actively sleeping while holding its
transaction — and it genuinely blocks on the underlying row lock rather than
skipping past it: this rehearsal's run measured a **2745ms** wait before
session B could even evaluate its own `provider_request_started_at is not
null` check and return `NULL`. Session A's token was the one real UUID;
exactly one `run.started` event exists for the run. This is a materially
stronger proof than a mocked/JS-level check: it demonstrates genuine
transactional serialization, not merely correct application logic against a
fake repository.

### 4.5 Blocker 2 (gap) — database gate recheck at completion

`scripts/profile-review-agent-phase3a/sql/gate-recheck-at-completion.sql`
acquires a run's dispatch fence, closes the database's `development` shadow
gate, and attempts `complete_profile_review_agent_run_guarded` with a fully
valid synthetic result: it fails with `Profile Review Agent persistence
shadow gate is disabled`, and the run is left exactly as it was — no
findings, no evidence, still `running`. Reopening the gate and reissuing the
*same* dispatch token then completes the run successfully, proving the
correction closes the completion-time gap identified in Phase 3 section 13
without breaking the ordinary happy path.

### 4.6 Blocker 4 — input frozen to the submitted revision

`scripts/profile-review-agent-phase3a/sql/mutable-name-guard.sql` reads
`profile_review_agent_input_material_jsonb` and
`compute_profile_review_agent_input_sha256` for a submitted revision, then
mutates the *parent profile's* live `business_name`, then reads both again:
the returned `business_name` and the input snapshot hash are byte-for-byte
unchanged. The reviewed input is provably decoupled from the mutable profile
row, not merely "usually" reading the revision.

### 4.7 Blocker 5 — actual model/provider identity retained on failure

`scripts/profile-review-agent-phase3a/sql/actual-model-on-failure.sql`
proves three cases against `fail_profile_review_agent_run_with_identity`:

- a pre-dispatch failure (no dispatch token) attempting to carry a
  `returned_model` is rejected (`22023`) and mutates nothing;
- a post-dispatch failure with a malformed model string (`bad model!`) is
  rejected (`22023`) and mutates nothing; and
- a valid post-dispatch failure persists `actual_model`,
  `provider_response_id`, and full token usage on a run whose terminal
  status is `failed`, together with exactly one row in
  `profile_review_agent_failures`.

### 4.8 Blocker 3 — manual rerun: reachable, authorized, and terminal-gated

`scripts/profile-review-agent-phase3a/sql/manual-rerun.sql` proves, against
the exact 73-migration package:

- `has_function_privilege('authenticated', 'request_profile_review_agent_rerun(uuid,uuid,text)', 'EXECUTE')`
  is now **true** — the exact inverse of Phase 3's own recorded assertion
  that it was false in the 72-migration baseline;
- a `platform_admin` actor (who holds `profile_review_agent_manage` through
  the existing capability model, unchanged by this phase) can request a
  rerun of a terminal parent run, producing a new `manual`-triggered,
  `queued` run correctly linked via `retry_of_run_id`;
- an organization owner with no platform role and no
  `profile_review_agent_manage` capability is denied (`42501`,
  `Profile Review Agent resource unavailable`), proving the capability check
  inside `request_profile_review_agent_rerun` — unchanged since Phase 2 — is
  actually reachable and actually enforced now that the grant exists; and
- a rerun requested against a *non-terminal* (still `running`) parent run is
  rejected by the new `require_terminal_profile_review_rerun_parent` trigger
  with `Profile Review Agent rerun parent is not terminal`.

### 4.9 Side-effect containment

`scripts/profile-review-agent-phase3a/sql/fingerprint.sql` fingerprints every
public table except the 8 Profile Review Agent tables and the 3 tables that
`submit_business_ai_profile_revision_with_review_queue` legitimately writes
to as its intended effect (`business_ai_profile_revisions`,
`business_ai_profiles`, `audit_logs`) — 65 out-of-scope public tables plus
every `auth` base table. The before/after hashes across the entire scenario
run are identical
(`826ee54a9f3a60c1181b0d577b647186128b6af4e741282521d031510284b20e`),
confirming this phase touched nothing outside its declared surface —
billing, workers, communications, activation, and every other subsystem are
byte-identical.

### 4.10 Final boundary state

`scripts/profile-review-agent-phase3a/sql/final-assertions.sql`, evaluated
after every scenario and cleanup step: every database shadow gate closed
(`0` enabled), no legacy `ai_prescreen` writes, Pro catalog inactive (`0`
active rows), billing writes locked, the three retired unfenced entry points
confirmed unreachable by `service_role`, and the manual rerun grant confirmed
present. Exactly two synthetic runs remain non-terminal by design — the
non-terminal rerun-parent fixture and the one queued manual rerun created
during the authorization proof — everything else reached `succeeded`,
`failed`, or `cancelled`.

## 5. Acceptance matrix

| Phase 3A acceptance area | Result | Evidence |
| --- | --- | --- |
| Additive-only migration; frozen 72-prefix unmodified | Pass | §4.1, unedited historical migrations/tests |
| Atomic submit+enqueue | Pass | §4.3, real sabotage-trigger rollback proof |
| One-shot provider-dispatch fence | Pass | §4.4, real two-session blocking proof (2745ms) |
| Database gate recheck at completion | Pass | §4.5 |
| Input frozen to submitted revision | Pass | §4.6, hash-identical before/after mutation |
| Actual model/identity retained on failure | Pass | §4.7 |
| Manual rerun reachable, authorized, terminal-gated | Pass | §4.8 |
| Side-effect containment | Pass | §4.9, identical 65-table + auth fingerprint |
| Historical pgTAP deviation fully explained | Pass | §4.2, exact 6-assertion match, no unedited artifact |
| JavaScript/runtime regression suite | Pass | §3, 83/83 |
| All gates remain closed at the boundary | Pass | §4.10 |
| Billing locked / Pro inactive | Pass | §4.10 |
| Provider requests | 0 | evidence artifact |
| Production/staging/persistent access | None | evidence artifact |

## 6. Stop conditions

Stop and do not approve Phase 3A if:

- migration 007 is edited after this packet, or any historical migration is
  edited;
- the exact 73-migration manifest/order check fails;
- any scenario in §4 fails, or the pgTAP deviation set stops matching
  exactly `{33,47,58,63,64,65}`;
- the side-effect fingerprint changes;
- a shadow gate is left enabled, a provider request is attempted, or a
  production/staging/persistent Supabase resource is contacted; or
- billing/Checkout is unlocked or Pro becomes active.

None of these occurred in this run.

## 7. Approval boundary

This packet stops at the Phase 3A boundary. It does not authorize:

- enabling either shadow gate outside a disposable rehearsal;
- a real OpenAI request;
- a staging or production deployment;
- an admin review interface (the rerun server action has no page wired to
  it);
- Pro catalog activation;
- Stripe Checkout or billing writes; or
- Phase 4 or any later evaluation/staging/production phase.

## 8. Reproduction

```powershell
node --test tests/profile-review-agent-runtime.test.mjs tests/profile-review-agent-input-security.test.mjs tests/ai-profile-prescreen.test.mjs tests/profile-review-agent-phase3-database-package.test.mjs
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\profile-review-agent-phase3a\Invoke-Phase3ADatabaseVerification.ps1
```

Expected terminal marker:

```text
PHASE3A_DATABASE_VERIFICATION_OK postgres=17.x migrations=73 provider_calls=0
```

The database runner uses the same pinned image, `--network none`, and
hash-locked manifests as Phase 2/3, refuses a mismatched/reordered migration
set, and removes only the exact labeled container it created.
