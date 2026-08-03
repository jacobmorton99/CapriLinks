# Profile Review Agent — Phase 5 Follow-Up Backlog

**Status:** both items complete. **Item 1 (accessibility audit)** implemented
and verified 2026-07-30. **Item 2 (credential-deferral correction)** complete
and approved, committed separately as `9ce898d`.
**Date:** 2026-07-30
**Relates to:** Phase 5 admin review UI, committed `d518078` (see
[[profile-review-agent-phases]] / `docs/architecture/profile-review-agent/`).
Neither item is part of that commit and neither reopens or modifies it.

A third, unrelated item was discovered while verifying item 2 (a pre-existing,
unrelated homepage-copy test failure that reproduces on untouched `main`) and
is tracked separately in `docs/known-issues.md`, not here — it is not a
Profile Review Agent item and was not fixed as part of either follow-up.

## Backlog item 1 — Full automated accessibility audit of the Phase 5 admin UI — COMPLETE

**Objective:** Complete the accessibility verification that Phase 5's
completion packet explicitly scoped out. Phase 5 only ran a manual keyboard
tab-order and semantic-structure smoke check; no automated audit tool was run.

**Scope:** `/admin/profile-review-agent` (queue) and
`/admin/profile-review-agent/[runId]` (detail), across every run state the
existing fixture script (`scripts/profile-review-agent-phase5/admin-ui-fixtures.sql`)
already seeds: queued, running, cancelled, failed, succeeded-with-findings,
succeeded-latest — plus the disposition and manual-rerun forms in their
enabled and disabled states.

**Suggested approach:** run `@axe-core/playwright` (or equivalent) against
each of those states inside `tests/e2e/profile-review-agent-admin.spec.ts`'s
existing `platform_admin` describe block, which already has the schema/fixture
skip-guard and login flow wired up — no new fixture or login plumbing should
be needed, only new assertions.

**Acceptance criteria:** zero critical/serious axe violations across every
listed run state and both forms' enabled/disabled variants, or each surviving
violation explicitly triaged and either fixed or recorded as an accepted,
justified exception.

### Implemented (2026-07-30)

Added `@axe-core/playwright` as a dev dependency and extended
`tests/e2e/profile-review-agent-admin.spec.ts`'s existing `platform_admin`
block with a `withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"])` scan run
against: the queue page; every one of the six seeded run-detail states
(queued, running, cancelled, failed, succeeded-with-findings, succeeded-latest);
the disposition form both before any disposition exists and after one has
been recorded (history populated); and the manual-rerun form's
present/absent states across terminal vs. non-terminal runs (already implied
by the per-state run-detail checks, since the form only renders on terminal
runs).

Verified against a real, fully-migrated, fixture-seeded disposable Supabase
stack, using an **isolated git worktree with its own independent `.next`
build directory** for the dev server under test, so the audit never touched
the shared project-root `.next` or the pre-existing port-3000 dev server.

**Violations found and triaged:**

1. **Fixed** — `components/profile-review-agent-run-detail.tsx`'s evidence
   field-ref label (`policies[0].value`, `faqs[0].answer`, etc.) used
   `text-slate-400`, computing to a 3.82:1 contrast ratio against the
   evidence card's effective background (needs 4.5:1). Replaced with
   `text-muted-foreground` — the same token already used elsewhere in this
   exact component (`MetaRow`) and already proven compliant, rather than a
   new color choice.
2. **Accepted exception, documented separately** —
   `components/admin-shell.tsx`'s sidebar text (`text-[#716d66]`,
   `text-[#3d362e]`), shared by every admin page, not owned by Profile
   Review Agent. See `docs/known-issues.md`.
3. **Accepted exception, documented separately** —
   `components/ui/badge.tsx`'s `destructive` variant
   (`text-destructive`/`bg-destructive`), used for every failed/cancelled
   status pill across the whole application, not owned by Profile Review
   Agent. See `docs/known-issues.md`.

Both accepted exceptions are encoded directly in the test file (not just
this doc) via an explicit, narrow HTML-pattern allowlist in
`assertNoSeriousViolations`, so any *other* serious/critical violation —
including a regression in either excepted area beyond what's currently
documented — still fails the test.

**Result:** all 12 tests in the spec pass (10 pre-existing + 2 new
accessibility-specific tests, with the per-state survey folded into the
existing per-state test rather than adding a 13th). Full repo suite (isolated
worktree): 1226/1228 passing — the 2 failures are the pre-existing,
unrelated homepage tests in `docs/known-issues.md`, confirmed present on
untouched `main` too. `tsc --noEmit` clean; targeted `eslint` clean; `next
build` clean.

**Not yet authorized:** implementation. This is tracked as backlog only.

---

## Backlog item 2 — Reconsider the pre-enqueue OpenAI/HMAC credential requirement — COMPLETE (commit `9ce898d`)

**Objective:** Determine whether `requestProfileReviewAgentRerunAction`
(`app/actions/profile-review-agent.ts`) needs `PROFILE_REVIEW_OPENAI_API_KEY`
and `PROFILE_REVIEW_AGENT_SAFETY_HMAC_SECRET` to be *present* merely to
**enqueue** a manual rerun, or whether that requirement can safely move to
**execution time**, where it is actually needed. No code has been changed;
this section is the investigation and the proposed plan only, per instruction.

### Finding

The rerun action calls `parseProfileReviewRuntimeConfiguration(process.env)`
with its default `requireSecrets: true`, and hard-blocks the entire request
(`"Profile Review Agent shadow execution is disabled."`, no RPC call made) if
`configuration.valid` is false — which it will be if either secret is absent,
*regardless* of whether the shadow gate itself (`appGateEnabled`) is open.

This is stricter than necessary, and inconsistent with the sibling path:

- **The RPC itself never needs these secrets.** `request_profile_review_agent_rerun`
  is pure SQL — it validates the actor, the parent run, the manual-request
  idempotency key, and the reason, then inserts a `queued` row. It has no
  awareness of OpenAI or the HMAC secret.
- **Neither env var is read anywhere except two places:** the shared config
  parser (`lib/profile-review-agent/contract.mjs`, the check itself) and the
  worker's own execution path (`lib/profile-review-agent/runtime.mjs:539` and
  `:594`, inside `claimAndProcessOne`) — which independently re-checks both
  secrets **twice**: once right after claiming a run, and again immediately
  before actual provider construction and dispatch. That second check is
  explicitly commented as deliberate: *"read again ... immediately before
  provider construction and request dispatch."* This is the real, load-bearing
  enforcement point, and it is untouched by anything proposed here.
- **The original (automatic) submission path already treats this as
  soft-optional at enqueue time.** `submitProfileRevisionForReview`
  (`lib/profile-review-agent/submission.ts:54-77`) computes
  `application_gate_confirmed: configuration.valid && configuration.appGateEnabled`
  and passes it straight through. When secrets are absent, submission still
  succeeds — it simply doesn't enqueue a run (`created_run_id` stays `null`).
  The human-facing action never fails because of a missing provider credential.
  The manual-rerun action is the odd one out: it fails the *entire* request
  instead of degrading the same way.

No comment in `profile-review-agent.ts` explains the stricter behavior as
deliberate; nothing else in the codebase depends on the rerun action refusing
to enqueue when secrets are absent.

### Is deferring safe?

Yes. Enqueueing a rerun without provider secrets present creates no new
failure mode: the resulting `queued` run simply waits, exactly as any other
queued run already does in an environment with the database gate open but no
worker running. The worker's own pre-dispatch check is unchanged and remains
the sole point that can actually reach a provider, so no path to a live
OpenAI call opens up because of this change. The only behavioral difference
is that a `queued` run can now exist in an environment that has no configured
secrets yet — operationally identical to today's automatic-submission path,
not a new category of state.

### Smallest safe corrective plan

One call-site change, no schema/RPC change, no worker change:

In `requestProfileReviewAgentRerunAction`, call
`parseProfileReviewRuntimeConfiguration(process.env, { requireSecrets: false })`
instead of the current no-options call. This removes `openai_api_key` and
`safety_hmac_secret` from `configuration.errors` (and therefore from what
makes `configuration.valid` false) while leaving every other check —
`mode === "shadow"`, `environment === "development"`, deployment identity,
and the hardcoded-port database-identity trust check — exactly as strict as
today. The existing `!configuration.valid || !configuration.appGateEnabled`
gate on the line below stays as-is; only the meaning of `valid` narrows to
match what `submitProfileRevisionForReview` already relies on.

**Verification performed:** neither `tests/profile-review-agent-runtime.test.mjs`
nor `tests/ai-profile-prescreen.test.mjs` asserted the enqueue-time behavior
being relaxed here (confirmed by reading both before implementing), so no
existing test needed to change.

### Implemented (2026-07-30)

The single approved call-site change was made:
`requestProfileReviewAgentRerunAction` now calls
`parseProfileReviewRuntimeConfiguration(process.env, { requireSecrets: false })`,
with an in-code comment explaining the rationale and the intentional
behavioral distinction from `submitProfileRevisionForReview` (automatic
submission silently skips enqueueing when configuration is incomplete;
manual rerun now enqueues and waits for a worker with complete
configuration to claim it — this is intentional and operationally safe, not
an oversight, per the reasoning above).

Nothing else changed: the shared parser's default behavior, the worker
dispatch path, provider construction, the shadow-execution gates, the
deployment-identity check, the trusted-port enforcement, the RPC, and every
other part of the completed Phase 5 implementation are untouched.

**Tests added/extended:**
- `tests/profile-review-agent-manual-rerun-credential-deferral.test.mjs`
  (new) — pure unit tests against `parseProfileReviewRuntimeConfiguration`
  proving: the gate stays open with both secrets absent and with either
  missing individually; behavior is byte-for-byte unchanged when both
  secrets are present; the shadow-mode, environment, deployment-identity,
  and trusted-port checks all still block regardless of `requireSecrets`;
  plus source-level proof that the action's RPC call is unconditional, passes
  the original run id, and that the action never imports or constructs a
  provider.
- `tests/profile-review-agent-runtime.test.mjs` (extended) — a new test
  proving a manually-rerun run with no configured secrets fails
  deterministically once claimed (`status: "failed"`,
  `classification: "configuration_missing"`, provider never constructed,
  exactly one terminal write) — not an uncontrolled claim/retry loop or a
  misleading success. `processProfileReviewClaim`'s claim shape carries no
  `trigger_kind`/`retry_of_run_id` field, so this is provably the same code
  path the adjacent pre-existing test already covered; this test only makes
  the connection to the manual-rerun scenario explicit.
- `scripts/profile-review-agent-phase3a/Invoke-Phase3ADatabaseVerification.ps1`
  re-run in full (disposable Postgres 17, `--network none`, no port-54321 or
  CC_PROJECT involvement) to reconfirm the RPC-level behavior this change
  does not touch: `manual_rerun_authorization` scenario passed,
  `retry_of_run_id`/`requested_by_user_id` linkage correct, unauthorized and
  non-terminal-parent rejections still correct, 0 provider calls.

**Result:** all targeted tests plus the full repository regression suite
passed; committed separately from `d518078` per instruction.

**Evidence:**
- `app/actions/profile-review-agent.ts` — the one-line call-site change plus
  the in-code rationale comment.
- `tests/profile-review-agent-manual-rerun-credential-deferral.test.mjs` —
  new, 10 tests.
- `tests/profile-review-agent-runtime.test.mjs` — extended, 1 new test
  (59/59 passing in that file).
- `artifacts/profile-review-agent-phase5/credential-deferral-phase3a-recheck-2026-07-30.json`
  — the re-run Phase 3A rehearsal's evidence output
  (`result: "passed"`, `manual_rerun_authorization: "passed"`,
  `provider_calls: 0`).
- Full repo suite: 1227/1228 passing (the one failure is the unrelated,
  pre-existing homepage-copy test tracked in `docs/known-issues.md` — not
  introduced by this change, confirmed present on untouched `main` too).
  `tsc --noEmit` clean; targeted `eslint` clean; `next build` clean.

**Direct server-action testing limitation (documented, not a gap in
coverage):** `requestProfileReviewAgentRerunAction` could not be unit-tested
directly, even with `node:test`'s `--experimental-test-module-mocks`.
Attempting to import `app/actions/profile-review-agent.ts` under plain
`node --test` fails independently of any mocking, because it transitively
imports `next/cache`, whose package-export map Node's resolver cannot
resolve outside Next.js's own bundler (`Cannot find module 'next/cache'`,
regardless of extension or mock target). Building a custom ESM loader or
Next-test-harness to work around this was judged out of proportion to a
one-line, narrowly-scoped correction. Coverage is instead split across three
independently-solid layers that together cover the full changed path: the
pure config parser (`parseProfileReviewRuntimeConfiguration`, directly
unit-tested), the worker's dispatch path (`runtime.mjs`, tested via its
existing fake-repository harness), and the RPC itself (re-run via the Phase
3A disposable-Postgres rehearsal) — plus the source-level assertions above
proving the action's own code between the gate check and the RPC call is
unconditional. If a true end-to-end action-level test is ever wanted, it
requires either that loader/harness investment or a live disposable Supabase
stack bound to the hardcoded trusted port 54321 (see
[[profile-review-agent-phases]] for why that port specifically, and
[[cc-project-legacy-stack]] for why it wasn't used again for this item).
