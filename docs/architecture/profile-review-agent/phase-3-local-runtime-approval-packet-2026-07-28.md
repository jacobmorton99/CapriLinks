# CapriLinks Profile Review Agent — Phase 3 local runtime approval packet

Date: 2026-07-28  
Scope: local runtime implementation and disposable PostgreSQL 17 verification only  
Production approval: not granted  
Staging approval: not granted  
Live-provider approval: not granted

## 1. Approval decision

**Phase 3 is not ready to be approved as complete or advanced to another
environment.**

The application runtime, provider boundary, deterministic rules, independent
output validation, local queue worker, legacy-path retirement, and disposable
database verification are implemented and pass their local tests. The package
must nevertheless remain blocked because the frozen 72-migration schema has
five defects that cannot be corrected safely in application code:

1. Profile submission and automatic enqueue are separate transactions, so an
   enabled future deployment could submit a revision and permanently miss its
   run.
2. The provider-start RPC is not a one-shot acquisition result. A duplicate
   delivery of the same run and lease can receive the prior timestamp and call
   the provider again.
3. The reviewed manual-rerun RPC has no executable application grant or runtime
   entry point.
4. The input-material function takes `business_name` from the mutable profile
   row instead of the submitted revision.
5. Failed attempts cannot retain the actual returned model identifier even
   when the provider supplied it.

There is also one database-gate completion gap: the frozen SQL checks the
database gate at provider start but not again when accepting a successful
result. That check should be folded into the provider-fence correction rather
than handled through an undocumented operational convention.

No historical migration was edited. No migration 73 was created. An explicit
authorization for a new forward-only corrective migration and its disposable
PostgreSQL 17 rehearsal is required before these items can be fixed.

## 2. Final inert state

At the Phase 3 boundary:

- both example application configurations set
  `PROFILE_REVIEW_AGENT_MODE=disabled`;
- the dedicated Profile Review OpenAI credential and safety HMAC secret are
  blank in example configuration;
- all Profile Review Agent database shadow gates are false;
- production and staging cannot open the application gate in this
  implementation;
- the application accepts only an exact local Supabase URL at port `54321`
  before it will create a worker repository;
- no worker scheduler, public endpoint, or admin interface was added;
- the existing Checkout application flag remains false;
- database subscription and billing writes remain locked;
- Pro remains inactive;
- human profile review remains authoritative; and
- the runtime has no path to profile approval, setup changes, publication,
  activation, billing, messaging, telephony, worker configuration, or
  permissions.

No production, staging, or persistent Supabase system was accessed. No real
OpenAI request was made. No Stripe, HighLevel, Telnyx, Retell, Vapi, email,
SMS, call, or customer-operation request was made.

## 3. Runtime architecture

The implemented bounded flow is:

1. The existing human submission action commits a submitted, versioned profile.
2. The submission integration reads server-only configuration. With the
   application gate closed, it returns `disabled` without creating a
   service-role client.
3. With an approved local application gate, the service-only repository asks
   the database to enqueue an idempotent run. The database independently checks
   its gate, derives the tenant tuple, and binds the configuration fingerprint.
4. A local worker first reconciles expired leases, then claims at most one row.
   The database claim uses row locking and `SKIP LOCKED`.
5. The repository loads the claimed revision through the lease-bound RPC. The
   runtime verifies run, profile, revision, organization, location, version,
   and snapshot hash equality.
6. The runtime canonicalizes and bounds the profile, redacts credentials, builds
   a minimized provider projection, detects relevant verticals, and runs
   deterministic validation.
7. The normalized snapshot and provider projection are persisted through a
   lease-bound RPC before provider start.
8. The lease is renewed for a bounded call and the database provider-start RPC
   checks its gate, configuration, source, lease, and recorded input.
9. The application gate and exact configuration are read again immediately
   before constructing the provider and dispatching the request.
10. The OpenAI adapter sends one Responses API request with a strict schema and
    no tools. While it is in flight, the application gate is polled every
    250 milliseconds; a closure or unreadable configuration aborts the request
    when possible. A synchronous post-response read closes the fast-response
    race.
11. Transport, response envelope, refusal, returned model, strict JSON,
    taxonomy, evidence, severity, duplicates, cross-field consistency, and
    prohibited claims are independently validated.
12. The application derives `pass`, `human_review`, or `changes_required`.
    The model cannot approve or reject a profile.
13. A database completion RPC atomically persists the successful run, validated
    output, normalized findings, evidence, and event. Failures are terminal and
    visible; no partial authoritative model findings are accepted.

Steps 1–3, 8, and 13 require the forward corrections identified in section 13
before any enabled persistent deployment is safe.

## 4. Exact Phase 3 file inventory

This packet accounts for 60 Phase 3 paths: 39 added, six modified, and 15
deleted.

### Added runtime files

- `lib/profile-review-agent/contract.mjs`
- `lib/profile-review-agent/contract.d.mts`
- `lib/profile-review-agent/database.ts`
- `lib/profile-review-agent/database-errors.mjs`
- `lib/profile-review-agent/database-errors.d.mts`
- `lib/profile-review-agent/input.mjs`
- `lib/profile-review-agent/input.d.mts`
- `lib/profile-review-agent/output.mjs`
- `lib/profile-review-agent/output.d.mts`
- `lib/profile-review-agent/prompt.mjs`
- `lib/profile-review-agent/prompt.d.mts`
- `lib/profile-review-agent/rules.mjs`
- `lib/profile-review-agent/rules.d.mts`
- `lib/profile-review-agent/runtime.mjs`
- `lib/profile-review-agent/runtime.d.mts`
- `lib/profile-review-agent/submission.ts`
- `lib/profile-review-agent/worker.ts`
- `lib/profile-review-agent/providers/contracts.ts`
- `lib/profile-review-agent/providers/openai.ts`
- `lib/profile-review-agent/providers/openai-protocol.mjs`
- `lib/profile-review-agent/providers/openai-protocol.d.mts`
- `lib/profile-review-agent/providers/openai-transport.mjs`
- `lib/profile-review-agent/providers/openai-transport.d.mts`
- `lib/profile-shape.d.mts`

### Added Phase 3 test and verification files

- `tests/fixtures/profile-review-agent-fixtures.mjs`
- `tests/profile-review-agent-runtime.test.mjs`
- `tests/profile-review-agent-input-security.test.mjs`
- `tests/profile-review-agent-phase3-database-package.test.mjs`
- `scripts/profile-review-agent-phase3/Invoke-Phase3DatabaseVerification.ps1`
- `scripts/profile-review-agent-phase3/sql/fixture.sql`
- `scripts/profile-review-agent-phase3/sql/queue-fixture.sql`
- `scripts/profile-review-agent-phase3/sql/runtime-lifecycle.sql`
- `scripts/profile-review-agent-phase3/sql/concurrency-claim-a.sql`
- `scripts/profile-review-agent-phase3/sql/concurrency-claim-b.sql`
- `scripts/profile-review-agent-phase3/sql/fingerprint.sql`
- `scripts/profile-review-agent-phase3/sql/final-assertions.sql`
- `artifacts/profile-review-agent-phase3/postgres17-verification-result.json`
- `docs/architecture/profile-review-agent/phase-3-local-database-verification-2026-07-28.md`
- `docs/architecture/profile-review-agent/phase-3-local-runtime-approval-packet-2026-07-28.md`

### Changed for Phase 3

- `.env.example`: retires the legacy pre-screen variables; adds disabled,
  server-only Profile Review settings with blank dedicated secrets.
- `.env.local.example`: adds the same disabled local contract.
- `app/actions/profile.ts`: removes `after()` and the legacy provider runner;
  awaits only the bounded enqueue adapter after human submission.
- `lib/ai-voice/config-compiler.d.mts`: moves its shared revision type away from
  the retired pre-screen serializer.
- `tests/ai-profile-prescreen.test.mjs`: becomes a retirement and replacement
  boundary suite.
- `tests/profile-setup-vertical-templates.test.mjs`: proves Profile Review does
  not turn generic template guidance into tenant facts.

The existing Phase 1 prompt and JSON schemas and the four Phase 2 migrations
were consumed as approved inputs. Phase 3 did not rewrite them.

## 5. Legacy provider-path retirement

The following provider-capable legacy files were removed:

- `lib/profile/prescreen.ts`
- `lib/profile-prescreen/orchestrator.mjs`
- `lib/profile-prescreen/orchestrator.d.mts`
- `lib/profile-prescreen/prompt.mjs`
- `lib/profile-prescreen/prompt.d.mts`
- `lib/profile-prescreen/serialize.mjs`
- `lib/profile-prescreen/serialize.d.mts`
- `lib/profile-prescreen/validate.mjs`
- `lib/profile-prescreen/validate.d.mts`
- `lib/profile-prescreen/vertical-rules.mjs`
- `lib/profile-prescreen/vertical-rules.d.mts`
- `lib/profile-prescreen/providers/contracts.ts`
- `lib/profile-prescreen/providers/registry.ts`
- `lib/profile-prescreen/providers/openai.ts`
- `lib/profile-prescreen/providers/anthropic.ts`

Static tests scan application and library source for the retired imports,
runner and registry symbols, old environment variables, legacy
`ai_prescreen` writes, submission-time provider calls, and `after()`. Historical
migrations and the nullable compatibility column were not deleted.

## 6. Queue, lease, idempotency, and recovery behavior

- Automatic enqueue is database-idempotent for the same revision and
  configuration.
- Claims are atomic and use `FOR UPDATE SKIP LOCKED`.
- Runtime batch size is fixed at one so a later claim cannot lose its lease
  behind an earlier provider call.
- The worker uses a 180-second lease and renews immediately before the
  provider-start boundary; provider timeout is capped at 60 seconds.
- A worker interruption before provider start leaves the same run eligible for
  lease recovery.
- Expiration after provider start is reconciled as
  `ambiguous_provider_outcome`; it is not automatically called again.
- Provider, refusal, timeout, rate-limit, invalid-output, and model-mismatch
  failures are terminal. There is no automatic provider retry or fallback.
- Completion persists the run, valid model output, normalized findings,
  evidence, and success event in one database transaction.
- Configuration changes produce a different fingerprint and a distinct
  idempotency identity.

The local SQL harness proves duplicate enqueue collapse, two-session
`SKIP LOCKED`, old-token rejection after lease recovery, and terminal
post-provider reconciliation. It does not cure the same-run/same-lease provider
fence defect described in section 13.

## 7. Dual shadow gates

The application gate opens only if every condition is true:

- `PROFILE_REVIEW_AGENT_MODE=shadow`;
- `PROFILE_REVIEW_AGENT_ENVIRONMENT=development`;
- `NODE_ENV` or `VERCEL_ENV` is exactly `development` or `test`;
- `NEXT_PUBLIC_SUPABASE_URL` is exactly local HTTP loopback
  (`127.0.0.1`, `localhost`, or IPv6 loopback) on port `54321`, with no
  credentials, alternate path, query, or fragment;
- all allowlisted model settings are valid;
- the dedicated `PROFILE_REVIEW_OPENAI_API_KEY` is present; and
- the safety HMAC secret is nonblank, at least 32 characters, and has no
  surrounding whitespace.

Production and staging therefore cannot open this application gate. General
`OPENAI_API_KEY`, a preview deployment, or a queued row cannot enable it.

The database gate is a locked setting row. Enqueue, claim, and provider start
independently check it. All database gates are false in the verified final
state. The application also polls and rechecks its gate after dispatch.

The remaining database-gate defect is explicit: the database does not recheck
its gate while accepting completion after provider start. No persistent gate
may be enabled until the corrective database permit/completion design is
approved and tested.

## 8. Provider request construction

The only runtime provider is OpenAI. The fixed request contract is:

- endpoint: `https://api.openai.com/v1/responses`;
- requested model: `gpt-5.6-terra`;
- reasoning effort: `medium`;
- `max_output_tokens`: `12000`;
- `store`: `false`;
- strict `json_schema` output named `caprilinks_profile_review_v1`;
- versioned privileged instructions supplied separately from untrusted input;
- one canonical JSON user-input item;
- no tools, web search, file search, computer use, handoff, fallback, or
  alternate provider;
- a per-organization HMAC safety identifier that reveals no tenant UUID; and
- a dedicated server-only key, never the general OpenAI key.

The transport fixes the endpoint, rejects redirects, sends one request, bounds
the timeout, never logs headers or response bodies, and conservatively treats
an uncertain post-dispatch network or stream failure as an ambiguous outcome.
The parser accepts reasoning output plus exactly one assistant message with one
structured output item; refusals, tool calls, extra messages, incomplete
responses, malformed usage, and actual-model drift fail closed.

## 9. Input minimization and prompt-injection protections

Before provider construction the runtime:

- binds the loaded source to all six immutable run identity fields;
- canonicalizes Unicode and JSON ordering;
- rejects non-text scalars, cyclic structures, excessive nesting, oversized
  collections, oversized fields, and oversized total input;
- caps the normalized input at 128 KiB, profile fields at 500, a text field at
  4,000 characters, a collection at 100 items, and nesting at 32;
- replaces credential-like keys and values with `[REDACTED_SECRET]` before
  snapshot persistence or provider projection;
- excludes organization, location, profile, revision, run, and user IDs from
  provider input;
- excludes contact emails, phone numbers, addresses, URLs, retrieval content,
  and knowledge-source content from provider input;
- sends only the approved profile field projection and deterministic finding
  summaries;
- detects seeded instruction attacks in every provider-facing free-text
  section; and
- treats embedded JSON, XML, role labels, and instruction-like text as quoted
  profile data, never privileged instructions.

Untrusted text cannot select a provider, change a model, enable a gate, add a
tool, alter a permission, relax a schema, request another tenant, or control
output handling.

## 10. Deterministic and semantic validation

The deterministic registry covers Restoration, HVAC, and Plumbing without
forcing a vertical. It produces versioned, structured findings and preserves
them independently of model output. It recognizes missing information,
placeholders, injection text, secrets, unsafe DIY instructions, emergency gaps,
unsupported absolute guarantees, and high-risk vertical claims while avoiding
known negative/example/qualified-statement false positives.

Provider output then passes:

1. exact envelope and response-status validation;
2. refusal and content-filter handling;
3. strict JSON and exact-key validation;
4. finding taxonomy, category, issue-kind, and severity validation;
5. field and evidence-reference validation against the prepared input;
6. special proof requirements for missing, conflict, safety, pricing,
   warranty, emergency, secret, injection, and vertical findings;
7. duplicate normalization that cannot overwrite deterministic findings;
8. cross-field and assessment-summary consistency checks;
9. rejection of approvals, rejections, operational actions, invented external
   facts, URLs, UUIDs, identifiers, credential-like content, Unicode format
   controls, and common Greek/Cyrillic homograph disguises; and
10. application-owned recommendation derivation.

The stored assessment summary is generated by the application from validated
findings. The model output is advisory and cannot change profile state.

## 11. Authorization, tenant isolation, and audit

Worker operations use narrowly scoped service-role RPCs. Detailed tables deny
direct customer access. Human reads and dispositions use authenticated
`SECURITY DEFINER` RPCs that derive the actor with `auth.uid()`, recheck
`profile_review_agent_manage`, restrict access to `platform_admin` and
`operations`, derive the tenant tuple from the run, and audit in the same
transaction. Real inaccessible IDs and forged IDs receive the same denial.

The automatic submission path grants the customer no run or finding access.
The agent cannot call the separate human approve/reject functions.

The authoritative append-only event types are:

- `run.queued`
- `run.claimed`
- `run.started`
- `run.succeeded`
- `run.failed`
- `run.cancelled`
- `run.viewed`
- `findings.viewed`
- `rerun.requested`
- `finding.disposition_recorded`
- `finding.escalated`
- `details.purged`

Refusal, timeout, rate limit, provider failure, schema failure, semantic
failure, stale source, and other specific outcomes are represented by
allowlisted classification metadata on `run.failed`. Gate-blocked claimed work
uses `run.cancelled`. This dedicated ledger, not the broadly shared
`audit_logs` table, is authoritative.

Manual rerun is not operationally reachable in the exact 72-migration package;
its missing grant and runtime interface are a blocker, not silently accepted
coverage.

An application-gate/configuration block before enqueue or claim currently
creates no run and therefore no event. Only gate closure after a row has been
claimed is recorded as `run.cancelled`. This is an explicit acceptance gap for
the requirement that every disabled execution be recorded.

## 12. Failure-state inventory

The runtime and database share these 24 classifications:

- `configuration_missing`
- `gate_disabled`
- `tenant_integrity_failed`
- `revision_not_submitted`
- `snapshot_changed`
- `input_invalid`
- `input_too_large`
- `provider_auth`
- `provider_rate_limit`
- `provider_timeout`
- `provider_http_4xx`
- `provider_http_5xx`
- `provider_network`
- `provider_refusal`
- `provider_content_filter`
- `provider_incomplete`
- `provider_empty`
- `actual_model_mismatch`
- `output_schema_invalid`
- `evidence_validation_failed`
- `persistence_failed`
- `lease_expired`
- `ambiguous_provider_outcome`
- `unknown`

Failures retain only a bounded safe summary, classification, optional HTTP
status, allowlisted detail, attempt number, and safe usage/duration metadata.
Provider response bodies, authorization headers, complete prompts, API keys,
and raw transport errors are not persisted.

## 13. Blocking frozen-schema findings and required forward correction

### Blocker 1 — non-atomic submit and enqueue

Evidence:

- `app/actions/profile.ts` commits
  `submit_business_ai_profile_revision` before calling the enqueue adapter.
- `lib/profile-review-agent/submission.ts` catches enqueue failure and returns
  `not_queued`.

Impact: once gates are enabled, a process interruption or database failure
between those calls can leave a submitted revision with no automatic run.

Required correction: add a reviewed database transaction boundary for the
enabled submit-and-enqueue path, preserve submit-only behavior while the
application gate is closed, and add crash/fault-injection tests. Do not edit a
historical migration.

### Blocker 2 — provider-start is not a one-shot acquisition

Evidence:

- `mark_profile_review_agent_provider_started` returns the existing
  `provider_request_started_at` when it is already set.

Impact: two deliveries holding the same valid run and lease can both interpret
success as permission to call OpenAI. The general claim lock does not prove
exactly-once dispatch for this duplicate-delivery case.

Required correction: introduce a new one-shot provider-dispatch acquisition
RPC with an explicit acquired/not-acquired result, revoke the bypassable old
service grant, update the repository/runtime, and prove the behavior with two
real concurrent sessions. The same correction must make successful completion
recheck the database gate under the completion transaction; gate closure after
dispatch must not accept a successful result.

### Blocker 3 — manual rerun is unreachable

Evidence:

- `request_profile_review_agent_rerun(uuid, uuid, text)` exists.
- the final grant block revokes it from all roles and does not grant it back to
  `authenticated` or `service_role`;
- no Phase 3 runtime entry point calls it.

Impact: the no-automatic-retry contract has no authorized operational path for
a new model attempt.

Required correction: add the narrow reviewed execute grant, an authenticated
server action/interface that relies on the RPC's capability and actor checks,
and real denial/success/idempotency/audit tests.

### Blocker 4 — mutable business-name source

Evidence:

- `profile_review_agent_input_material_jsonb` builds `business_name` from
  `business_ai_profiles.business_name`;
- the submitted revision carries its versioned business information.

Impact: the reviewed and hash-bound input can differ from the submitted
revision if the mutable profile name changes.

Required correction: redefine the function in a forward migration to derive
the name from the submitted revision's `business_information` under the
approved missing-value policy, then rerun snapshot, stale-source, and
cross-tenant tests.

### Blocker 5 — actual returned model is discarded on failure

Evidence:

- the run constraint requires `actual_model` to be null for every status other
  than `succeeded`;
- `fail_profile_review_agent_run` accepts no actual-model argument; and
- the repository failure path persists only classification, safe summary,
  optional HTTP status, and safe detail.

Impact: an `actual_model_mismatch`, refusal, or output-validation failure can
occur after the provider has returned a model identifier, but the failed run
cannot record it. This violates the requirement to retain requested and actual
model identifiers when available.

Required correction: safely permit an allowlisted, bounded `actual_model` on
failed post-response attempts, extend the failure RPC and runtime error
metadata, and add persistence assertions for model mismatch, refusal, and
post-response validation failures. Provider response ID and usage may be
retained only through the same reviewed bounded-safe metadata policy when
available.

These corrections should be one narrowly reviewed forward package or another
explicitly ordered set. They must be additive/forward-only, leave all gates
false, preserve the billing lock and inactive Pro state, and be replayed from
migration 1 through the new final migration on PostgreSQL 17. No correction is
authorized by this packet.

## 14. Acceptance matrix

| Phase 3 acceptance area | Result | Evidence or limitation |
| --- | --- | --- |
| Local-only implementation boundary | Pass | No persistent/staging/production connection path used |
| Legacy provider path retired | Pass | 15 provider-capable files removed; static source scan passes |
| Durable queue and `SKIP LOCKED` claims | Pass | PostgreSQL 17 lifecycle and two-session harness |
| Lease recovery before dispatch | Pass | Old token denied; same run recoverable |
| No automatic retry after dispatch | Pass | Ambiguous terminal reconciliation and runtime tests |
| Same-run provider dispatch fence | **Blocked** | Existing provider-start timestamp is not one-shot |
| Application shadow gate | Pass | Defaults false; local-only allowlist; pre/in/post-dispatch tests |
| Database shadow gate at enqueue/claim/start | Pass | SQL gate tests |
| Database gate at successful completion | **Blocked** | No post-start completion gate check |
| OpenAI Responses request contract | Pass | Mocked fixed-endpoint protocol tests |
| Actual returned model retention on failure | **Blocked** | Failed runs are constrained to `actual_model IS NULL` |
| Strict Structured Outputs | Pass | Exact schema request and independent parser tests |
| Deterministic-first validation | Pass | Restoration/HVAC/Plumbing rule tests |
| Prompt-injection containment | Pass for Phase 3 fixtures | Major fields, JSON/XML, overrides, secret requests, and oversize tests |
| Independent semantic validation | Pass | False evidence, taxonomy, severity, contradiction, action, URL/UUID, and summary tests |
| Application-derived recommendation | Pass | `pass`, `human_review`, and `changes_required` tests |
| Atomic success persistence | Pass | Database completion transaction and no-partial-finding tests |
| Submission/enqueue atomicity | **Blocked** | Separate transaction and swallowed enqueue failure |
| Tenant and forged-ID denial | Pass | Source-tuple runtime tests plus PostgreSQL tenant tests |
| Forged finding ID denial | Pass | Explicit disposition denial in PostgreSQL harness |
| Direct detailed table access denial | Pass | Phase 2 pgTAP and Phase 3 SQL assertions |
| Audited human view/disposition | Pass at SQL boundary | No Phase 3 admin UI, as required by stop boundary |
| Audit for disabled execution | Partial | A claimed gate closure is audited; pre-enqueue/pre-claim blocks create no run/event |
| Authorized manual rerun | **Blocked** | RPC has no execute grant or runtime interface |
| Versioned submitted business name | **Blocked** | Mutable profile name is used |
| Prohibited side effects | Pass | Before/after digest over 68 non-agent public tables plus all available auth base tables |
| Exact 72-migration awareness | Pass | Both manifests and every migration hash are verified |
| Generated Supabase typing | Partial | Runtime uses a narrow custom RPC contract because generated types do not contain the agent objects |
| Synthetic evaluation corpus | Not started | Explicitly outside Phase 3 authorization |
| Admin review interface | Not started | Explicitly outside Phase 3 authorization |
| Staging deployment/live evaluation | Not started | Explicitly outside Phase 3 authorization |

The injection result is evidence for the seeded Phase 3 corpus, not a claim
that arbitrary future prompt attacks are impossible. The full 30-profile
evaluation thresholds remain a later-phase gate.

Additional test/operational limitations:

- a gate or malformed/missing credential before claim can leave an existing
  queued row queued without a new failure/event;
- the application gate is polled in flight, but the database gate lacks the
  post-start completion check covered by blocker 2;
- JavaScript runtime tests use a strict fake repository while the SQL harness
  independently exercises the real functions; there is not yet one complete
  JavaScript-to-PostgREST-to-PostgreSQL test;
- same-snapshot changes to prompt, rules, or model are proven through
  configuration-fingerprint unit tests rather than separate real queue
  lifecycles; and
- submission/enqueue behavior is statically inspected rather than exercised
  through a complete local application/database transaction.

## 15. Test fixtures and automated results

Fixtures are wholly synthetic and include Restoration, HVAC, and Plumbing
profiles, clean and risky statements, prompt-injection strings, secrets,
forged tenant/run/finding identifiers, invalid responses, gate changes, lease
interruptions, and provider failures.

Final local results:

- focused Phase 3 runtime/security/retirement/database-package tests:
  **80/80 passed**;
- final independent adversarial runtime/input re-probe: **62/62 passed**,
  including camelCase secrets, hostile/identifier refs, mixed-script decision
  claims, opaque-ref resolution, and padded duplicate findings;
- complete repository unit/static suite: **1178/1178 passed**;
- TypeScript: `tsc --noEmit` passed;
- targeted ESLint: zero errors and zero warnings;
- Next.js production build: passed, 95 routes generated;
- exact migrations applied in disposable PostgreSQL 17.6: **72/72**;
- inherited Phase 2 pgTAP assertions: **102/102 passed**;
- Phase 3 migration-package static assertions: **5/5 passed**;
- provider calls: **0**;
- two-session `SKIP LOCKED` session-B completion: **158 ms**;
- synthetic terminal rows: five total — one succeeded, two failed, two
  cancelled;
- side-effect fingerprint before and after:
  `c5178772bc446f3b137fff42b7e0b1c0f20533f4ca135eecaf762b889dcb1028`;
- enabled database gates after verification: **0**;
- billing writes remained locked: **true**;
- active Pro rows: **0**; and
- disposable verification container cleanup: complete.

The PostgreSQL evidence is
`artifacts/profile-review-agent-phase3/postgres17-verification-result.json`.
It records PostgreSQL 17.6, the pinned image digest, `--network none`, exact
manifest hashes, false production/staging/persistent access, and zero provider
requests.

## 16. Reproduction commands

Run the local application verification from the repository root:

```powershell
node --test tests/profile-review-agent-runtime.test.mjs tests/profile-review-agent-input-security.test.mjs tests/ai-profile-prescreen.test.mjs tests/profile-review-agent-phase3-database-package.test.mjs
npm.cmd test
npm.cmd run typecheck
.\node_modules\.bin\eslint.cmd lib/profile-review-agent tests/profile-review-agent-runtime.test.mjs tests/profile-review-agent-input-security.test.mjs tests/ai-profile-prescreen.test.mjs tests/profile-review-agent-phase3-database-package.test.mjs app/actions/profile.ts
npm.cmd run build
```

Run the providerless disposable PostgreSQL verification only when Docker has
the exact pinned image locally:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\profile-review-agent-phase3\Invoke-Phase3DatabaseVerification.ps1 -ContainerName caprilinks-profile-review-phase3-approval
```

Expected database terminal marker:

```text
PHASE3_DATABASE_VERIFICATION_OK postgres=17.x migrations=72 phase2_assertions=102 provider_calls=0
```

The database runner has no project-reference or production mode, uses the
hash-locked 68-plus-4 order, refuses altered/missing/duplicate/reordered
migrations, requires its locally cached pinned image, disables container
networking, and removes only the exact labeled container it created.

## 17. Stop conditions and local recovery

Stop and do not approve Phase 3 if:

- any of the five blockers in section 13 remains;
- a migration is edited, missing, duplicated, reordered, or hash-mismatched;
- a test, typecheck, targeted lint, build, migration, pgTAP assertion,
  concurrency assertion, or side-effect fingerprint fails;
- any application or database shadow gate is enabled;
- any provider request is attempted;
- a production, staging, or persistent Supabase resource is contacted;
- a legacy provider path or `ai_prescreen` writer reappears;
- a run can approve/reject a profile or write an operational table;
- billing/Checkout is unlocked or Pro becomes active; or
- the disposable database container cannot be removed exactly and safely.

Local recovery is:

1. Keep both Profile Review Agent gates false and keep the dedicated credential
   absent.
2. Preserve failed output and the local evidence artifact for diagnosis.
3. Remove only the exact disposable container after confirming its Phase 3
   label.
4. Correct only authorized new runtime/test code.
5. Do not restore the legacy provider path, edit a frozen migration, repair
   migration history manually, or move the test to a persistent environment.
6. Rerun the complete local verification with a fresh container name.

If this implementation is not approved, the application changes can be
reverted as one local code change while retaining the approved Phase 2
migrations and legacy archive history. The safest operational state is already
the current state: no scheduler or endpoint, both gates false, blank dedicated
credential, billing locked, Checkout disabled, and Pro inactive.

## 18. Approval boundary

This packet stops at the Phase 3 boundary. It does not authorize:

- a corrective migration;
- enabling either shadow gate;
- a real OpenAI request;
- a staging or production deployment;
- synthetic Phase 4/6 evaluation;
- an admin review interface;
- Pro catalog activation;
- Stripe Checkout or billing writes;
- customer-visible findings; or
- any automated profile decision or operational side effect.

The next approval, if granted, should authorize only the narrowly scoped
forward corrective migration/runtime adjustments in section 13 and a fresh
disposable PostgreSQL 17 rehearsal. Later evaluation, admin-interface, staging,
and production phases remain separate decisions.
