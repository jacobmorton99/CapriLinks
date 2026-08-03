# CapriLinks Product Backlog — July 2026

> Internal prioritized backlog. Priority expresses product and risk sequence, not a delivery date. External approval, legal review, and hosted-provider work remain explicit gates.

## Backlog operating rules

- “Implemented in current worktree” means local files exist; it is not equivalent to merged, deployed, migrated, or live.
- Do not start a lower-priority production capability by bypassing a higher-priority authorization, data, provider, or evidence gate.
- Preserve multi-tenancy, RLS, approved-profile immutability, provider adapters, audit trails, signup gating, test-mode billing, and disabled-by-default outbound messaging.
- No acceptance criterion is satisfied by UI copy alone. Runtime claims require entitlement checks and evidence from the real path.
- No item below implies that the global test suite, lint, build, schema validation, or end-to-end suite has already passed in the combined worktree.

## P0 — Correctness and public consistency

### P0.1 — Integrate and lock the centralized public product contract

> **Amended 2026-07-27:** package names/count and Worker roster changed per [`caprilinks-phase0-reconciliation-2026-07.md`](./caprilinks-phase0-reconciliation-2026-07.md) §2–§3. Everywhere below, read "Standard, Pro, and Pro+" as "Standard, Pro, and Enterprise," and "Pro+ routes to `/contact`" as "Enterprise routes to `/contact`"; Standard and Pro are both self-serve. The objective, technical dependencies, and acceptance-criteria discipline (one presentation source, correct prices, bounded claims, real CTA destinations) are unchanged and still govern.

- **Objective:** Review, merge, and protect the current-worktree central catalog and public-site implementation so Standard, Pro, and Enterprise have one presentation source, correct prices, approved roles, bounded claims, and real CTA destinations.
- **Customer impact:** Customers see one coherent product model and cannot accidentally enter self-serve Pro+ or receive contradictory capability/pricing information.
- **Technical dependencies:** Current `pricingPlans`/`getPricingPlan` work, public route review, responsive/browser review, the final combined worktree, and an approved source vector as a separate external brand deliverable.
- **Affected modules:** `lib/site-data.ts`; `app/page.tsx`; `app/packages/page.tsx`; `app/pricing/page.tsx`; `app/setup/page.tsx`; `app/get-started/page.tsx`; `app/solutions/page.tsx`; `app/how-it-works/page.tsx`; `components/public-shell.tsx`; `components/worker-system-explorer.tsx`; public consistency tests.
- **Data model implications:** None for presentation. Runtime plan codes and entitlements remain database-owned and must not be inferred from the catalog.
- **Security or compliance concerns:** Real CTA routing must retain signup gates, Pro+ contact scoping, and non-public internal identifiers. Copy must not promise transfer, integrations, recording, reporting, or outbound SMS before those are approved and verified.
- **Acceptance criteria:** Every public package surface consumes the central catalog for plan identity/pricing/features; Standard and Pro route to `/setup?plan=...`; Pro+ routes to `/contact`; prohibited public role/package labels are absent; Pro+ displays “From”; responsive, keyboard, focus, reduced-motion, route, type, lint, build, and relevant tests pass in the final integrated worktree; the temporary raster is never represented as a final vector and is replaced only with an approved source asset.

### P0.2 — Make Standard create a real, idempotent organized lead

- **Objective:** Convert a completed Standard intake into a durable lead linked to the contact, conversation, call, exact active profile revision, summary, urgency, and notification outcome.
- **Customer impact:** A missed caller becomes actionable work instead of only a phone conversation and notification.
- **Technical dependencies:** A selected Standard conversational transport path, normalized end-of-call result, existing lead schema/RPCs, notification delivery, and tenant resolution.
- **Affected modules:** `lib/communications/service.ts`; `lib/ai-voice/inbound-call.ts`; Vapi post-call processing; Twilio voice ingestion; `app/actions/leads.ts`; `lib/portal/leads.ts`; lead/communication migrations; admin/customer lead views; voice and missed-call tests.
- **Data model implications:** Add or extend an idempotent service-role RPC that creates/updates a lead by provider call/event identity and stores call/conversation/source links, summary, urgency, provenance, and notification linkage. Use composite tenant foreign keys and a uniqueness rule that prevents duplicate leads on webhook retry.
- **Security or compliance concerns:** Resolve organization/location only from an authorized active receiving endpoint; never trust caller-supplied tenant IDs; minimize raw voice payload; keep professional, pricing, diagnosis, and emergency decisions human-owned.
- **Acceptance criteria:** One eligible completed call creates exactly one location-scoped lead on retries; required callback fields and source links persist; a team notification points to the lead/conversation; an unentitled or unresolved call creates nothing; RLS and service-role grants are narrow; tests cover duplicate, cross-tenant, missing-profile, and failure recovery cases.

### P0.3 — Reconcile migrations 001–008, generated types, and hosted drift

- **Objective:** Establish one reproducible schema state that includes separate setup/runtime authority, bounded `past_due` continuity, cumulative/additive service resolution, exact activation-target binding, phone evidence guards, atomic onboarding, active-revision AI-message enforcement, the Pro+ task mutation gate, and billing commitment authorization, and repairs the known clean-reset failure without rewriting applied production history unsafely.
- **Customer impact:** Prevents activation, routing, or billing behavior from varying by environment and reduces deployment rollback risk.
- **Technical dependencies:** Hosted migration-history access, local Supabase environment, established type-generation command, backup/rollback plan, and review of `202606160006_billing_foundation.sql` history.
- **Affected modules:** `supabase/migrations/202607130001_location_scoped_subscription_resolution.sql` through `202607130008_active_ai_message_revision_guard.sql`; all earlier migrations; `supabase/seed.sql`; `supabase/tests/`; `lib/supabase/database.types.ts`; `docs/known-issues.md`; CI/schema validation scripts.
- **Data model implications:** Apply all eight additive July 13 migrations in order. Represent runtime subscription resolution separately from pending package identity and `setup` service rows; add `managed_activations.target_subscription_id`; preserve cumulative templates and independently resolved additive Standard/Pro services; enforce future-only grace deadlines and legacy organization-scoped Pro+ exclusion; retain unique exact phone routes, evidence invalidation/freshness, atomic `customer_onboarding_setups`, the three-category database allowlist, Pro+ task enforcement, and active-revision AI-message provenance in generated types. Repair the enum/index transaction boundary with an environment-safe forward migration or another reviewed approach.
- **Security or compliance concerns:** Do not weaken RLS, composite tenant foreign keys, function grants, audit records, or approved-profile separation to make reset/type generation easier. Do not expose service-role-only voice records to customers by default.
- **Acceptance criteria:** Fresh reset and seed succeed from zero; the seed derives subscription scope/code/id from one plan; hosted/repository histories reconcile; generated types match without hand-maintained substitutes; SQL tests cover pending/setup identity without runtime, grace continuity only until the stored deadline, legacy organization-scoped Pro+ fail-closed behavior, location isolation, owner/admin commitment authorization, target-subscription setup/final activation, additive Standard/Pro cumulative services without reactivation, exact phone-route invalidation and evidence freshness, atomic/idempotent onboarding with only Restoration/HVAC/Plumbing, stale/forged AI-message revision denial, and Pro+ task mutations; only reviewed additive changes reach live data.

### P0.4 — Reconcile the one-location commercial model and Pro+ billing scope

- **Objective:** Complete the local fail-closed location resolver/access work by making database plan scope, subscription cardinality, activation ownership, order forms, and public packaging agree that one location is the commercial activation unit, including Pro+.
- **Customer impact:** Multi-location customers receive clear, predictable pricing and entitlements without one location unintentionally granting another location access.
- **Technical dependencies:** Current runtime/setup resolvers, migration 004 owner/admin/exact-location checks, migration 005 cumulative templates/live repair, migration 006 exact activation target and additive service binding, product decision on Standard-to-Pro replacement versus additive transition, multi-location Pro+ ordering, inspection of existing rows, billing migration design, and customer-order semantics.
- **Affected modules:** `202607130001_location_scoped_subscription_resolution.sql`; `202607130004_billing_commitment_authorization.sql`; `202607130005_cumulative_package_entitlements.sql`; `202607130006_activation_setup_subscription_binding.sql`; `lib/workspace.ts`; `lib/access/customer-gate.ts`; `lib/package-identity.ts`; `app/actions/checkout.ts`; `lib/billing/`; customer billing/admin/activation queries; forward migrations; order/Terms documentation.
- **Data model implications:** The current implementation deliberately permits additive Standard + Pro during transition and binds setup to one exact target while independently resolving each cumulative service. Decide and enforce the durable one-commercial-subscription-per-location replacement/cardinality model without breaking an in-flight upgrade. Create explicit location-scoped Pro+ commitments and any reviewed multi-location grouping; never reinterpret legacy organization rows in place without inspecting real data.
- **Security or compliance concerns:** Preserve owner/admin-only commitment creation and exact active-location resolution for location plans; entitlement checks must fail closed; the cardinality migration must not broaden access; pricing, setup fees, refunds, cancellations, and custom work require consistent order/Terms language.
- **Acceptance criteria:** Forged member/viewer creation fails; location plans cannot target another organization's or inactive location; one pending package and its setup rows can drive preparation but cannot grant runtime; the bound target cannot be replaced by an older “best” subscription; `past_due` continuity ends at the stored grace deadline; ambiguous rows fail closed; additive Standard + Pro upgrades preserve correct cumulative service bindings; one location cannot read or activate from another subscription; paused/cancelled services never reactivate; organization-scoped legacy Pro+ authorizes no location; migrated Pro+ commitments are explicit per location; public, admin, billing, access, activation, and entitlement tests agree; Pro+ remains contact-gated.

### P0.5 — Establish Stripe financial authority, idempotency, and reconciliation

- **Objective:** Turn the deliberately test-key-only Checkout/webhook adapter into one financially authoritative, idempotent, durable billing system—or keep manual billing—before any production-key decision.
- **Customer impact:** Existing owner/admin checks and recoverable `pending_payment` rows protect basic access and retry flow. The remaining P0 work prevents concurrent Checkout from creating duplicate subscriptions/charges, prevents Stripe and CapriLinks from starting different billing periods or issuing duplicate invoices for the same setup/recurring charge, and makes every financial transition traceable and recoverable.
- **Technical dependencies:** A finance-owned decision on whether Stripe or the CapriLinks ledger is authoritative; a Stripe test account; reconciled Standard/Pro Products/Prices; hosted webhook; persisted attempt/session and event/outbox schemas; internal invoice redesign; dunning/reconciliation ownership; and rollback/exception procedures.
- **Affected modules:** `instrumentation.ts`; `lib/billing/registry.ts`; `lib/billing/providers/stripe.ts`; `lib/billing/stripe-checkout.ts`; `app/actions/checkout.ts`; customer billing resume UI; `app/api/webhooks/stripe/route.ts`; billing migrations, admin/customer billing pages, notifications, email, and tests.
- **Data model implications:** Persist one checkout attempt/order per internal subscription with stable Stripe idempotency keys, session reuse/expiry, and provider customer/subscription/invoice/payment/refund/dispute IDs. Add a unique raw-event ledger, processing attempts, reconciliation checkpoints, dunning episodes, and a transactional outbox for notifications. Redesign internal invoice/period creation so the chosen authority owns one setup charge, one recurring clock, and one invoice lineage rather than duplicating Stripe's records.
- **Security or compliance concerns:** Preserve owner/admin checks in both actions and RPC, exact-location authorization, `sk_test_`-only clients/webhooks until separate approval, signature verification, secret/card-data minimization, hosted Checkout, replay safety, least-privilege reconciliation, and finance-reviewed exception handling. Do not infer Price economics from environment-variable presence.
- **Acceptance criteria:** Non-test keys remain rejected until this item is separately approved; startup/deploy reconciliation verifies each Stripe Product/Price's amount, currency, recurrence, active state, and one-time setup semantics against the locked internal catalog; concurrent begin/resume yields one provider commitment and reusable/explicitly expired sessions; one documented financial authority controls billing start, setup fee, recurring period, and invoice status; no duplicate internal open invoice is created for a Stripe-collected charge; every webhook is durably recorded before processing; duplicate/out-of-order delivery is idempotent; outbox delivery, dunning, cancellation, refund/dispute, expiry, replay, and reconciliation are complete; hosted test-mode failure/recovery/rollback proves zero drift before any live-key decision.

## P1 — Voice, test-call, and capability status

### P1.1 — Prove strict fail-closed Vapi routing with real traffic

- **Objective:** Prove the implemented protected-boundary behavior with real signed traffic so no assistant is returned until the exact receiving endpoint, verified phone route, tenant, location, bounded-grace subscription, active services/capabilities, and exact current/active profile revision have been positively resolved.
- **Customer impact:** Prevents an unknown, misrouted, or unentitled call from receiving a live assistant and protects customer identity/configuration.
- **Technical dependencies:** Vapi pilot account/number, hosted voice migration, encrypted secrets, public HTTPS endpoint, captured signed test payload, provider terms, and latency/alerting setup.
- **Affected modules:** `app/api/webhooks/communications/vapi/assistant-request/route.ts`; `lib/ai-voice/inbound-call.ts`; Vapi parser/signature helpers; voice resolution RPC; `docs/vapi-voice-pilot-runbook.md`; voice tests.
- **Data model implications:** Preserve call-session and provider-event idempotency; enforce unique active phone-route identity by provider account/address; require the exact configured destination and verified baseline evidence; bind each call session to `current_revision_id` = `active_profile_revision_id` and the matching active Pro service/subscription; record safe failures without unnecessary raw payload; ensure duplicates resolve the same active configuration and an approved candidate cannot replace live runtime early.
- **Security or compliance concerns:** Preserve the implemented rule that RPC/broad-catch errors cannot reach fallback before authorization is proven; keep the same outward response for missing route and entitlement; minimize payload retention; keep secrets server-only; define recording/transcription disclosure before retention.
- **Acceptance criteria:** Real signed calls confirm timestamp unit and identity fields; missing/unverified route, inactive endpoint, wrong account, expired grace, setup-only service, unentitled plan, missing active revision, approved-but-not-activated candidate, duplicate webhook, RPC failure, and malformed payload all fail without tenant disclosure; a live revision A continues during candidate B preparation and switches only after final activation; only a simulated post-authorization transient compiler failure can use fallback; alerts/latency are visible; the pilot flag still disables the route immediately.

### P1.2 — Establish the entitled Standard conversational voice path

- **Objective:** Make the Call Intake Specialist prompt reachable for Standard-only locations after the business misses a call, without granting the Pro live-answering entitlement.
- **Customer impact:** Standard customers receive the promised conversational intake rather than a static receipt message.
- **Technical dependencies:** Conditional forwarding into Vapi, the implemented Standard entitlement RPC path, hidden destination provisioning, exact active profile revision, implemented transcript/intake post-call processing, and the exact plan mapping/removal-only capability policy. Lead creation and team notification remain separate later-Worker missions.
- **Affected modules:** voice resolution migration/RPC; `lib/ai-voice/capabilities.mjs`; `lib/ai-voice/config-compiler.mjs`; `lib/ai-voice/inbound-call.ts`; Twilio/Vapi voice routes; communication endpoints; activation and voice tests.
- **Data model implications:** Record call mode/experience and effective capabilities per call; retain provider-neutral endpoint identity; do not overload `ai_front_desk` entitlement to authorize Standard.
- **Security or compliance concerns:** Standard tools and prompt must remain limited to callback essentials; no FAQ, pricing, diagnosis, scheduling, deep qualification, transfer, or claimed completed action. The compiler must fail closed if answer, message-taking, lead-capture, or team-notification baseline capability is removed; protect caller data and recording consent.
- **Acceptance criteria:** A Standard-only location can complete a missed-call conversation after its original number rings first; the current static receipt path is no longer mistaken for that experience; a Pro live-answer path remains distinct; compiled and runtime capabilities agree; the Call Intake Specialist produces linked call session, conversation, transcript, and intake evidence; negative, annual-code, grace-status, baseline-removal, and cross-tier tests prove Standard cannot invoke Pro behavior, pending setup cannot grant runtime, and overrides cannot add or strip the required intake contract.

### P1.3 — Implement entitlement-checked Pro transfer and human handoff

- **Objective:** Add a narrow executable transfer/handoff path for Pro that is re-authorized at execution time and degrades safely to message-taking.
- **Customer impact:** Eligible callers can reach the correct person when the configured path is available, while failed transfers still produce useful callback context.
- **Technical dependencies:** Vapi-supported transfer mechanism, verified destination ownership, scenario/routing policy, business hours/availability rules, P1.1 live pilot, and audit/observability.
- **Affected modules:** voice tool contracts/endpoints; `lib/ai-voice/config-compiler.mjs`; capability policy; communication endpoint configuration; phone verification scenarios; admin routing UI; tests/runbook.
- **Data model implications:** Store one or more versioned transfer destinations/rules, effective hours, approval state, attempts, outcome, and fallback reason with tenant-bound foreign keys. Decide whether one destination per location is sufficient.
- **Security or compliance concerns:** Re-check current subscription, capability, exact active profile revision, destination allowlist, and location at execution; prevent arbitrary-number transfer; do not expose private staff numbers; log consent/disclosure and failure safely.
- **Acceptance criteria:** Only entitled Pro/Pro+ calls can request transfer; Standard is denied server-side even with a forged/stale config; approved scenarios reach the expected destination; busy/no-answer/failure returns to an approved callback flow; attempts are idempotent and audited; live verification evidence is recorded before activation.

### P1.4 — Build Vapi post-call normalization, capability states, and immediate test call

- **Objective:** Convert end-of-call/status events into durable outcomes and extend the implemented independent capability/evidence states with a real, early test-call experience.
- **Customer impact:** Customers hear value quickly and can see calls/notifications ready while SMS still waits on a carrier.
- **Technical dependencies:** P0 lead pipeline, P1.1 verified payloads, test destination provisioning, phone capability helper, email/app notification paths, and activation ownership model.
- **Affected modules:** `processVapiCallEvent`; provider event processor; conversations/leads/notifications; `lib/activation/capability-status.mjs`; evidence-aware activation/dashboard/admin pages; test-call UI; runbooks/tests.
- **Data model implications:** Normalize call outcome, transcript/summary reference, effective capability, test/live mode, verification evidence, processing state, and first-success milestone. Keep AI-authored messages bound to the exact current/active revision, conversation tenant, active Pro service, and runtime entitlement through migration 008; define retention/redaction before transcript/audio storage.
- **Security or compliance concerns:** Verify signatures and tenant route before processing; apply data minimization and consent; preserve the database stale/forged AI-message revision guard and immutable provenance; do not mark success from webhook receipt alone; isolate test traffic from live customer metrics.
- **Acceptance criteria:** A real test call records attempted/answered/completed outcome and expected lead/notification evidence; retries are idempotent; stale candidate/cross-tenant/no-active-service AI messages are rejected at the database boundary; dashboard shows separate AI Calls, Team Notifications, Lead Capture, and Outbound SMS states; carrier-pending SMS never marks voice blocked; failures show actionable ownership and do not claim success.

## P2 — Phone-system onboarding and validation

### P2.1 — Apply, type, and wire the phone-routing foundation

- **Objective:** Move the locally wired phone-routing customer/operator foundation from hand-maintained types and local SQL proof to an authoritative, hosted, production-supported workflow.
- **Customer impact:** Customers receive instructions appropriate to their actual phone environment and always know who owns the next step.
- **Technical dependencies:** P0 schema reconciliation, reviewed migrations 002/003/006, authoritative generated types, the implemented authenticated actions/queries and workspace selection, operator capability review, an exact active per-location phone endpoint, activation target binding, and hosted deployment access.
- **Affected modules:** `supabase/migrations/202607130002_phone_routing_setup_foundation.sql`; `202607130003_activation_phone_evidence_guard.sql`; `202607130006_activation_setup_subscription_binding.sql`; `lib/phone-setup/`; `lib/activation/`; tenant-scoped actions/forms; activation/dashboard/profile; admin activation/communications pages; database and UI tests.
- **Data model implications:** Use setup/verification tables as authority; retain one setup per location, a unique active route per provider account/address, non-`unknown` method, nonempty version/snapshot/rollback, exact active same-location destination, status transitions, evidence, audit, and invalidation. Bind activation preparation to `target_subscription_id` and a candidate revision; require evidence timestamps after both target subscription update and candidate approval while the full fingerprint is added in P2.3.
- **Security or compliance concerns:** Customers may select their environment/provider before go-live but cannot edit a live setup, approve instructions, or mark verification passed; operator mutations require capability checks; composite foreign keys must prevent cross-location endpoints; provider or configured-endpoint identity changes must invalidate stale readiness/evidence.
- **Acceptance criteria:** Hosted selection persists; operators configure only same-location endpoints/reviewed snapshots; duplicate/ambiguous routes fail closed; setup cannot verify/activate with unknown method, empty version/snapshot/rollback, or missing/inactive/cross-location destination; live customer edits and races fail; provider/environment/instruction/endpoint changes invalidate the documented configuration/evidence; voice, customer, dashboard, admin, and final activation use the exact destination; readiness uses the exact candidate and bound target with fresh evidence; generated types match; RLS holds; UI survives reload; local and hosted tests agree.

### P2.2 — Build the reviewed provider/carrier instruction catalog

- **Objective:** Expand beyond RingCentral based on real customer environments, with source, version, review date, setup channel, method, warnings, and rollback for every published path.
- **Customer impact:** Customers avoid unsafe universal instructions and receive a credible provider-specific path.
- **Technical dependencies:** Current authoritative provider documentation, login access when official instructions are gated, field testing, operator review ownership, catalog publishing process, and customer discovery data. The representative RingCentral source is current but login-gated, so its instructions are not production-approved by URL presence alone.
- **Affected modules:** `lib/phone-setup/catalog.mjs` or successor data store; instruction administration; activation rendering; runbook; catalog validation tests.
- **Data model implications:** Preserve the representative record's provider/network family, environment, conditional/busy/unreachable/full-forward/deactivation methods, setup channel, source, review state, instructions, notes, tests, and rollback; add supported regions, field-proof state, and immutable publishing/withdrawal history as coverage expands.
- **Security or compliance concerns:** Do not copy unverified star codes into production; avoid exposing hidden destinations outside the authenticated setup; preserve source attribution internally; require review after provider UI/policy changes.
- **Acceptance criteria:** Launch providers are selected from actual pipeline data; every published path has a current source or documented gated-access review, field-test evidence, operator approval, rollback, and required verification list; cloud/PBX users never see cellular codes; unknown providers route to guided support; stale instructions can be withdrawn without rewriting historical activation evidence.

### P2.3 — Replace activation heuristics with live scenario evidence and rollback

- **Objective:** Complete the implemented evidence-based activation guard by making every applicable scenario dynamic and proving it with live provider tests.
- **Customer impact:** The customer's original phone behavior is protected and go-live reflects a proven setup.
- **Technical dependencies:** Implemented P2.1 UI/action/evidence consumption, complete-routing prerequisites, and activation guard; provider instructions; test-call processing; lead/notification pipeline; recording policy; and operator review workflow.
- **Affected modules:** `app/(customer)/activation/page.tsx`; dashboard queries; admin activations; phone verification RPC; endpoint/conversation queries; activation checklist/runbook/tests.
- **Data model implications:** Preserve complete route prerequisites and nonempty passed/failed evidence. No answer, caller ID, team notification, lead creation, and rollback must be `passed`; only baseline voicemail conflict may be `not_applicable` with a reason. Dynamically add busy, unreachable, disclosure, and transfer. Canonicalize provider/account, endpoint identity/status, method, instruction version/snapshot, rollback, target package/subscription, and candidate revision into a full configuration fingerprint stored with every scenario/evidence set; retain verifier/timestamps.
- **Security or compliance concerns:** Only authorized operators can pass/fail evidence; preserve same-location active destination, versioned snapshot, rollback, evidence, and reason enforcement; do not expose private numbers or raw payloads; rollback must remain possible after a failed or changed setup.
- **Acceptance criteria:** Regression tests prove incomplete/unknown routing cannot verify or activate, must-pass outcomes cannot be N/A, allowed N/A outcomes require a reason, and inactive/cross-location destinations fail; exact admin/final readiness requires `activation_pending`, the bound target subscription with unexpired grace/cumulative shape, matching setup/active service, exact candidate revision/destination/configuration, evidence newer than target/revision, and a matching full fingerprint; voice refuses unverified routes; activation waits for every dynamically applicable scenario; failures block go-live with owner/action; rollback/original-number behavior is tested; every fingerprint constituent change invalidates evidence.

## P3 — Teach Your AI, package onboarding, and readiness

### P3.1 — Deliver guided Teach Your AI drafts with provenance

- **Objective:** Reframe profile completion as guided teaching and safely prefill confirmable drafts from real business input, verified website analysis, and approved internal templates.
- **Customer impact:** Less setup fatigue, clearer questions, and faster progress without sacrificing factual control.
- **Technical dependencies:** Existing profile revision/provenance/pre-screen foundation, migration 006 active-versus-candidate separation, real website/import provider, vertical template confirmation design, field-level source model, review queue, and a side-effect-free operator preview contract.
- **Affected modules:** Business AI Profile pages/components/actions; profile provenance tables; profile setup templates; grounded answer engine and admin test harness; Firecrawl/provider orchestration if explicitly enabled; admin profile review; emails/notifications/tests.
- **Data model implications:** Store draft value, source/evidence, extraction run, confidence, business confirmation, reviewer decision, and promoted revision linkage. Add an operator-only preview request/result tied to the exact managed activation candidate without modifying `current_revision_id`, `active_profile_revision_id`, active services, knowledge runtime state, or outbound messages. Never write generic templates directly into runtime knowledge.
- **Security or compliance concerns:** Analyze only authorized public/customer-provided sources; label drafts; avoid sensitive-data overcollection; preserve immutable approved revisions and deletion/retention rules; do not claim analysis ran unless it did.
- **Acceptance criteria:** Each suggested fact shows source/draft state; customer can confirm/edit/reject; only confirmed/reviewed facts reach an approved candidate; failed import has an honest fallback; Restoration/HVAC/Plumbing templates remain questions rather than facts; operator preview evaluates only the exact candidate, is visibly non-live, cannot send or mutate runtime, and leaves live revision A serving until final activation of B; audit identifies approvals and preview runs.

### P3.2 — Make authenticated onboarding package-specific

- **Objective:** Extend the implemented atomic/idempotent first-workspace setup, exact package identity, three-category database allowlist, package-aware profile/navigation/billing/activation copy, and Pro+ self-serve rejection into distinct evidence-backed first-success journeys.
- **Customer impact:** Customers prepare for the capability they bought instead of completing irrelevant fields or expecting unsupported behavior.
- **Technical dependencies:** Migration 007 and its per-user lock/completion record, `lib/onboarding/self-serve-categories.mjs`, implemented `lib/package-identity.ts`, separate pending setup resolver, fail-closed current-location runtime access, P1/P2 foundations, Pro+ contact/order scope, and managed review.
- **Affected modules:** `components/onboarding-form.tsx`; `app/actions/onboarding.ts`; `app/onboarding/page.tsx`; `customer_onboarding_setups`; customer billing/activation/dashboard; `components/customer-shell.tsx`; `components/standard-journey-nav.tsx` or successor; setup actions and tests.
- **Data model implications:** Preserve one transactional creation of organization, memberships, location, profile, first draft, audit, and completion record; retries return the same IDs. Keep the retired multi-step foundation RPC service-role-only. Continue deriving later identity from one exact authorized location subscription, never query strings or setup rows. Persist package milestones without duplicating entitlement authority; keep Standard callback, Pro answer/intake/handoff preparation, and Pro+ workflow/task requirements separate.
- **Security or compliance concerns:** Both server action and database accept only Standard/Pro and exactly Restoration, HVAC, or Plumbing; forged Pro+, Roofing/later verticals, and high-risk categories fail. Existing active memberships/workspaces cannot create another implicit tenant. Query-string/pending/setup identity never grants runtime; task mutations require exact Pro+ entitlement; every path retains profile approval, payment, verification, and human review.
- **Acceptance criteria:** Concurrent/repeated first setup creates one complete workspace/draft or rolls back entirely and returns the original IDs; existing workspace redirects safely; only the three approved categories pass at the database boundary. Standard profile/navigation centers on missed-call callback preparation and real lead/notification milestones without FAQ/workflow fields; Pro adds approved Q&A, qualification, escalation, and tested handoff without claiming execution; Pro+ remains contact-gated and adds scoped sandbox approval only after an operational per-location entitlement; copy, CTAs, steps, and milestones match the authorized package.

### P3.3 — Introduce grounded readiness, ownership, and first-success milestones

- **Objective:** Replace generic completeness and inferred test states with an explainable readiness model and consistent Your Step, CapriLinks Review, Carrier Processing, and Shared Verification ownership.
- **Customer impact:** Customers know what is ready, why a score changed, what blocks launch, and who acts next.
- **Technical dependencies:** The implemented exact admin activation predicate, P1 capability events, P2 dynamic evidence, profile-quality checks, billing/activation state, notification framework, and analytics policy.
- **Affected modules:** dashboard/activation queries and components; profile health/readiness logic; capability-status helper; notification/milestone data; admin activation view; tests.
- **Data model implications:** Store or derive weighted checks from authoritative facts; version the readiness formula; store first test call, first lead, first handoff, first approved follow-up, and go-live milestones with real event references.
- **Security or compliance concerns:** Preserve the exact admin rule: only `activation_pending` plus the bound target subscription in an eligible unexpired-grace state, cumulative entitlements, matching setup/active target service, exact approved candidate revision, exact configured active destination, complete configuration, and fresh/matching evidence may be action-ready. No fake score, milestone, or provider completion; customer sees only its location; analytics must not expose call content; score changes must be auditable.
- **Acceptance criteria:** Admin action readiness never uses an organization-wide best/legacy Pro+ subscription, arbitrary endpoint, conversation, unrelated revision, stale evidence, or setup row as runtime proof; customer readiness lists each check/evidence source; missing/failed items name owner and next action; carrier waiting is isolated; milestones fire only from real events; formula version is visible internally; empty/new accounts receive a useful next action without fabricated progress.

## P4 — Pro+ workflow sandbox and controlled integrations

### P4.1 — Create a versioned Pro+ workflow definition and sandbox

- **Objective:** Model scoped post-conversation work as a reviewable workflow that can run in dry-run/test mode before live activation.
- **Customer impact:** Customers can understand and validate follow-through without risking accidental commitments or system changes.
- **Technical dependencies:** Pro+ commercial scope, approved Business AI Profile, event model, the implemented exact-entitlement task mutation gate, task/audit foundation, human-approval policy, and sandbox UI design.
- **Affected modules:** future workflow domain/service; Pro+ onboarding; tasks/notifications; integration metadata; admin review; audit logs; tests.
- **Data model implications:** Version workflow nodes, triggers, inputs, approvals, simulated outputs, test cases, activation status, owner, rollback version, and per-location entitlement. Separate template from customer-approved instance.
- **Security or compliance concerns:** Preserve UI/action/database denial of task writes outside the exact location's `ai_business_operations` entitlement. No live side effects in sandbox; commitment-producing nodes require explicit approval; tenant isolation and least privilege; preserve replay/idempotency and human override.
- **Acceptance criteria:** A Pro+ workflow can be drafted, reviewed, dry-run against test data, compared to expected outcomes, approved by authorized parties, activated per location, paused, and rolled back; sandbox cannot call production integrations.

### P4.2 — Build approved scheduling/CRM/update tool contracts

- **Objective:** Introduce provider-neutral tool boundaries for the specific scheduling, CRM, record-update, task, and follow-up actions a scoped Pro+ workflow needs.
- **Customer impact:** Approved work can continue after the call without implying universal integration coverage.
- **Technical dependencies:** P4.1 sandbox, explicit provider selection, OAuth/secret management, fresh entitlement checks, idempotency, approval policy, and provider-specific test accounts.
- **Affected modules:** future integration adapters/registry; tool execution API; OAuth/credential references; workflow engine; audit/observability; Pro+ admin/customer UI; tests/runbooks.
- **Data model implications:** Store secret references rather than secrets, connection owner/scope, approved operations, idempotency keys, attempts/results, approval records, and revocation state.
- **Security or compliance concerns:** Least-privilege scopes; no arbitrary tool parameters; validate data destination; redact logs; require human approval for commitments; handle provider revocation and rollback.
- **Acceptance criteria:** Each adapter passes conformance tests; tool execution re-checks current entitlement/workflow approval; duplicate calls do not duplicate commitments; failed/revoked connections stop safely; UI names only connected/tested providers; custom work is explicitly scoped.

### P4.3 — Add real operational reporting before exposing Performance Analyst

- **Objective:** Define trustworthy Worker/workflow performance metrics and only then decide whether the Performance Analyst role should be public.
- **Customer impact:** Reporting reflects real outcomes rather than vanity or fabricated AI performance.
- **Technical dependencies:** Durable call/lead/handoff/workflow outcomes, metric definitions, event quality, retention policy, and customer data-access rules.
- **Affected modules:** reporting queries/pages; observability/events; future workflow records; public role catalog only after approval; exports/tests.
- **Data model implications:** Add metric/event definitions with version, denominator, source event, location scope, time zone, and correction/reconciliation behavior.
- **Security or compliance concerns:** Avoid exposing cross-tenant aggregates or sensitive call content; define retention and export rights; distinguish correlation from attribution.
- **Acceptance criteria:** Metrics reconcile to source events and are explainable; empty/partial data is labeled; tenant/RLS tests pass; no public Performance Analyst role appears until product approval confirms the reporting capability is real.

## P5 — Compliance expansion and assurance

### P5.1 — Establish the launch compliance control register

- **Objective:** Convert telecom, recording/transcription, privacy, retention, contract, incident, accessibility, and vendor requirements into owned controls with evidence and launch gates.
- **Customer impact:** Customers receive a safer, more transparent service and CapriLinks avoids claiming compliance based only on planning documents.
- **Technical dependencies:** Qualified counsel, provider terms, data inventory, contract/order design, security owner, operations owner, and actual deployment architecture.
- **Affected modules:** Terms/privacy/cookie/privacy-choice pages; signup consent; profile approval; voice prompts; recordings/transcripts; communications consent; retention/deletion/export; incident runbooks; vendor/subprocessor docs.
- **Data model implications:** Version accepted Terms/privacy notices; record recording/transcription disclosure/consent; define retention and deletion jobs; preserve consent, opt-out, approval, and incident evidence.
- **Security or compliance concerns:** California and state-by-state call consent; CCPA and applicable privacy rights; A2P/TCPA-style messaging requirements; customer number authorization; human responsibility for professional decisions; no legal guarantees without counsel.
- **Acceptance criteria:** Control register has owner, applicability, evidence, review date, and gate; counsel-reviewed documents replace structural placeholders; signup records versioned acceptance; voice retention cannot begin without approved disclosure/consent path; each production messaging client has its own applicable A2P registration/provider isolation and tested opt-out path; deletion/export and incident procedures are tested; launch review signs off open exceptions.

### P5.2 — Govern vertical expansion in the approved market order

- **Objective:** Add verticals only through a repeatable compliance/product review, starting after Restoration, HVAC, and Plumbing with Electrical, Roofing, Pest Control, Garage-door/Appliance Repair, Property Management, Automotive Service, then general field services.
- **Customer impact:** New verticals receive relevant, safe intake and escalation instead of a generic template that makes risky promises.
- **Technical dependencies:** P5.1 control register, product research, business confirmation UX, human reviewer, test scenarios, and counsel for regulated/high-risk verticals.
- **Affected modules:** vertical template data/docs; pre-screen rules; onboarding category options; admin review; voice prompts; escalation tests; contracts/addenda.
- **Data model implications:** Version each template/rule pack, source document, review date, applicable region, restricted actions, required confirmations, test cases, and approval state.
- **Security or compliance concerns:** Templates are guidance, never customer facts; no diagnosis/pricing/eligibility/professional advice; healthcare, education, finance, legal, employment decisions, and government require separate programs and must not appear as ordinary launch options.
- **Acceptance criteria:** Every new vertical follows the approved order or has explicit exception approval; business confirms every imported fact; restricted promises and escalation cases pass review; high-risk categories remain unavailable until their separate program has legal/security/product approval.

### P5.3 — Build the security and assurance roadmap from evidence

- **Objective:** Mature existing tenant/RLS/webhook/secret safeguards into a documented security program with vulnerability, backup, incident, vendor, access, and continuity evidence.
- **Customer impact:** Reduces outage/data risk and supports larger customer trust requirements without premature certification claims.
- **Technical dependencies:** Production deployment, asset/data inventory, security owner, logging/alerting, backup environment, vendor contracts, penetration-test budget, and counsel/insurance input.
- **Affected modules:** authorization/RLS tests; secret configuration; audit/observability; backup/recovery runbooks; incident response; vendor register; CI/dependency scanning; accessibility test process.
- **Data model implications:** Define audit retention, incident records, access reviews, deletion evidence, and recovery-test evidence; avoid adding sensitive telemetry without purpose.
- **Security or compliance concerns:** MFA/least privilege, encryption, vulnerability response, breach notification, vendor/subprocessor risk, secure development, disaster recovery, accessibility, and future SOC 2/ISO readiness.
- **Acceptance criteria:** Owners and schedules exist for access review, backup restore, incident tabletop, dependency/vulnerability review, vendor review, and penetration testing; findings have remediation SLAs; recovery is tested; no SOC 2/ISO/HIPAA claim is made before independent evidence exists.

## P6 — Human-controlled sales operating system

### P6.1 — Define the internal CRM/source-of-truth and governance model

- **Objective:** Decide whether and when HubSpot or another CRM becomes the internal sales source of truth without coupling it to the customer product.
- **Customer impact:** Indirectly improves follow-up consistency while preventing prospect/customer data from being scattered or used without a defined purpose.
- **Technical dependencies:** Explicit budget/vendor approval, data fields/stages, retention and suppression policy, user roles, import/export plan, and owner.
- **Affected modules:** Internal operations only; future CRM adapter/workflow; no customer portal module unless separately approved.
- **Data model implications:** Define account/contact/opportunity IDs, stage history, source/provenance, consent/suppression, activity, notes, and linkage rules. Avoid duplicating customer production data unnecessarily.
- **Security or compliance concerns:** Vendor DPA/subprocessor review, least privilege, data minimization, deletion/export, do-not-contact, and separation from tenant runtime data.
- **Acceptance criteria:** Product owner approves CRM and data dictionary; access roles and retention are documented; import deduplication and suppression work; no customer-facing capability depends on the CRM; vendor is not purchased or integrated without approval.

### P6.2 — Build human-approved research, scoring, and drafting

- **Objective:** Let AI assist with standardized account research, fit scoring, message drafts, reminders, and meeting preparation while a person approves every outbound representation.
- **Customer impact:** Prospects receive more relevant, truthful outreach and fewer generic or invented messages.
- **Technical dependencies:** P6.1 CRM decision, approved research sources, prompt/version policy, citation/provenance, suppression list, and Jacob's approval workflow.
- **Affected modules:** Internal-only research/drafting service or workflow; CRM activities; possible model provider; audit; no customer-facing portal.
- **Data model implications:** Store source links, extracted facts, score inputs/version, draft, reviewer decision, sent version, and suppression state; distinguish inference from verified fact.
- **Security or compliance concerns:** No invented personalization, fabricated observation, sensitive profiling, autonomous price/integration promise, or regulatory suitability decision; honor opt-out and data rights.
- **Acceptance criteria:** Every claim in a draft traces to a source or is labeled inference; a human edits/approves before send; rejected drafts never send; scoring is explainable; suppression is enforced; audit identifies model/prompt/version/reviewer; no autonomous SDR path exists.

### P6.3 — Add controlled sequences and administration only after manual proof

- **Objective:** Automate reminders, task administration, reply classification, and approved sequence timing without automating the relationship, negotiation, or close.
- **Customer impact:** Prospects receive timely human-owned follow-up without mass generic outreach or inconsistent commitments.
- **Technical dependencies:** P6.1 and P6.2, measured manual process, approved messaging, email/sequence provider review, unsubscribe/suppression, meeting tool decision, and operations owner.
- **Affected modules:** Internal CRM/sequence orchestration; possible Apollo/n8n/meeting adapter only after approval; internal dashboards/runbooks; no product package entitlement.
- **Data model implications:** Store sequence version, enrollment reason, approval, step schedule, send/reply outcome, pause/stop reason, meeting/prep/post-call tasks, and audit.
- **Security or compliance concerns:** CAN-SPAM and applicable calling/messaging rules, do-not-contact, truthful sender identity, rate/volume controls, no autonomous negotiation, no price exception, no contract commitment, no promise of custom integration.
- **Acceptance criteria:** A person approves enrollment and content; replies pause automation and route to Jacob; opt-out stops every future step; volume and complaint metrics have thresholds; pricing/contract/custom-integration language requires human action; Clay or advanced enrichment is not added until a measured need and privacy review exist.

## Sequencing summary

P0 protects truth, tenancy, leads, schema, and billing. P1 proves the voice experience and separates capability states. P2 makes phone setup evidence-based. P3 improves customer momentum without faking progress. P4 adds only sandboxed, approved Pro+ actions. P5 governs compliance and market expansion. P6 remains internal, staged, and human-controlled.
