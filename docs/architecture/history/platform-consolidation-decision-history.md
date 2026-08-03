# CapriLinks Platform Consolidation — Decision History

> This document records decision evolution and contains superseded statements. It is not implementation authority. Use the current Platform Consolidation Doctrine for active decisions.

See [`docs/architecture/current/platform-consolidation-doctrine.md`](../current/platform-consolidation-doctrine.md) for the authoritative, current-only ruleset.

All entries below occurred in a single working session on 2026-07-21.

## 1. Doctrine introduced

Jacob added a new architecture document, "CapriLinks Platform Consolidation and AI Worker Execution Doctrine," to his external architecture library (a separate set of Business Architecture / Customer Journey / Product Architecture / Operating Model / Website Architecture files). The doctrine established:

- **Governing principle:** CapriLinks owns Workers (product roles: responsibility, permitted tasks, knowledge access, human-control boundary, package entitlement, activation/test requirements, observability identity) as customer-facing identities. External platforms are replaceable execution infrastructure behind them — never the authoritative source of product identity. Do not build a separate stack per Worker.
- **Four shared engines** every Worker composes from: conversation/voice, knowledge/decision, stateful orchestration, action/workflow/scheduling/integration.
- **Target provider stack (smallest practical set):** HighLevel (or one comparable platform) for CRM/messaging/calendars/follow-up/workflow automation/subaccounts/operational records; Retell as primary voice-AI specialist; Telnyx for telecom infrastructure; OpenAI for custom reasoning/classification/extraction only.
- **Change-control rule:** no major overlapping provider, primary voice provider replacement, telecom provider replacement, multi-capability platform change, product-authority migration into an external system, or isolated per-Worker stack — without first documenting the limitation, alternative, business/customer/operational/cost/data-ownership impact, migration path, rollback path, and getting founder approval.

## 2. Known conflicts with the existing codebase, flagged rather than assumed

At the time the doctrine was introduced, the live codebase did not match its target stack:

- **Voice:** a Vapi pilot was already built and tested (not live). The doctrine named Retell as the intended primary.
- **Telecom:** Twilio was the live SMS provider, with an already-identified fix for its ISV-reclassification blocker. The doctrine named Telnyx as the intended telecom infrastructure.
- **Multi-capability platform:** the existing system was a custom-built Supabase/Next.js CRM-like layer (organizations/locations/memberships, notifications, conversations) rather than HighLevel-as-backend-with-subaccounts. A prior decision had treated GoHighLevel/Keap/etc. purely as *external* integration targets a customer might already run — a different concept from the doctrine's proposal to run CapriLinks' own operations on HighLevel internally.

## 3. Resolved as target state

Jacob confirmed the doctrine was the target state, not just forward-looking guidance: migrate Vapi → Retell, Twilio → Telnyx, and the custom Supabase operations layer → HighLevel, rather than treating the current build as grandfathered. Nothing was urgent or live at this point; no migration work had started. The doctrine's own change-control rule was affirmed to still apply to *how* each migration gets executed — this decision set direction, it did not waive the documentation process for each individual cutover.

## 4. Platform Consolidation Audit

A full current-state audit mapped every provider, Worker, and package against the doctrine: a provider disposition matrix, the HighLevel/Retell/Telnyx/OpenAI capability split, a Worker × engine table for all 11 registry Workers, the package → entitlement → activation pipeline, and a website vendor-exposure check. Findings included:

- Only the Standard tier's Call Intake Specialist had real, correctly-labeled runtime; the Pro tier's AI Receptionist also had real runtime, but its registry status still read `not_started` — a pre-existing, already-documented labeling gap. These were identified as the two Workers a Vapi → Retell migration would actually touch.
- Twilio and Telnyx were running concurrently for SMS (per-endpoint selection, not primary/fallback) — a literal duplication the doctrine flags.
- Two near-identical OpenAI+Anthropic provider-registry implementations existed (AI Front Desk vs. Profile Pre-Screen) — internal duplication worth collapsing regardless of the provider migration.
- The Customer Service Representative Worker's described responsibility already had working code behind it (the AI Front Desk answer engine) that had never been wired to that role.
- The homepage was still publishing superseded Worker titles ("Front Desk Worker," "Missed Call Worker," etc.) that a separate naming-correction document had already marked "do not publish" — a pre-existing bug, unrelated to vendor choice.
- The Cookie Policy page was the one place a real vendor name (Supabase) appeared in publicly routable copy — already marked draft, worth finishing alongside the migration.
- Telnyx owning phone numbers was identified as a possible way to resolve the Twilio ISV/reclassification blocker by sidestepping it rather than fixing the Twilio account classification — an open question at this stage, not yet decided.

## 5. Package and Platform Alignment Plan (Revision 1)

A follow-on planning document built a full Website → Package → Worker → Engine → Platform → Setup → Testing → Activation → Portal model. New facts surfaced at this stage:

- **Pro+ was found to have a provider-independent blocker**: its `ai_business_operations` entitlement was still modeled as organization-scoped rather than location-scoped in the database — a fix required before any production Pro+ order could be activated, regardless of HighLevel adoption.
- A migration sequence was proposed: independent fixes first (correct AI Receptionist's registry status, wire Customer Service Representative to its existing code, collapse the duplicated OpenAI+Anthropic registries, fix the homepage's superseded titles, finish the Cookie Policy page, stand up real observability), then Telnyx proof, then Retell proof behind a feature flag alongside Vapi, then cutover, then retire Twilio, then HighLevel proof starting with the Scheduling Coordinator.
- This sequence and its "first implementation slice" recommendation were later corrected — see Revision 2 below.

## 6. Revision 2 — ten founder rulings

Jacob reviewed the Alignment Plan and issued ten binding corrections, superseding parts of Revision 1:

1. **Architecture, not `currentStatus`, defines the Worker roster.** A `not_started` Worker still belongs in its package's public roster. A four-state model — Available now / Available during managed activation / Limited or preview / Planned, not yet available — replaced the prior binary "excluded until real" practice. This explicitly overrode the codebase's own documented "Reality Guardrail" practice of hiding `not_started` Workers entirely.
2. **Package-by-package build order, not horizontal migration.** Finish Standard end-to-end (Workers, setup, testing, activation, website, portal, admin, observability) before starting Pro; finish Pro before Pro+.
3. **First implementation slice is the website flow, not provider-registry cleanup:** Homepage → Packages → Worker expansion → Package comparison → Package selection → Account creation handoff, plus canonical package/Worker data sources, selection persistence, signup handoff, responsive behavior, and basic conversion analytics.
4. **Stateful Orchestration is not "Postgres."** Locked definition: CapriLinks owns stateful orchestration; PostgreSQL stores canonical state; CapriLinks application services, state machines, queues, jobs, event handlers, idempotency controls, retries, approvals, and provider adapters control state transitions and external execution.
5. **HighLevel's data boundary was narrowed** to operational-only concerns (CRM pipeline views, campaign/workflow execution, calendar availability, booking execution, operational tasks, workflow automation, provider-native delivery history), with CapriLinks staying canonical for organizations, locations, contacts, package/Worker context, conversations, message references, consent, entitlements, activation, usage summaries, Worker outcomes, and audit evidence.
6. **Retell does not automatically own reasoning.** Before locking the Knowledge/Decision engine's platform, a proof test was required to compare Retell-managed reasoning (CapriLinks prompt + knowledge, Retell runs the model) against CapriLinks-managed reasoning (Retell as speech/transport only, calling a CapriLinks-owned reasoning service per turn).
7. **Backups are rollback paths, not dual-primary systems** — one normal primary per capability; Vapi/Twilio live only during their own migration windows; Anthropic only as a narrow governed fallback; production traffic never randomly split across overlapping platforms; fallback never bypasses tenant resolution, entitlement, the approved profile, or Worker boundaries.
8. **Twilio-vs-Telnyx direction was settled**, not open — the only remaining question was whether any Twilio work was still needed to support the transition/rollback window itself. No further investment in Twilio ISV reclassification unless Telnyx proof testing finds a material gap.
9. **Anthropic was settled, no longer an open founder decision** — kept temporarily as a narrow governed fallback (OpenAI primary, Anthropic only after a defined OpenAI failure, same governed output shape, provider used recorded, dual failure fails safely, reevaluate after real reliability/cost data). No new Worker architecture built around it.
10. **The plan must not hard-code pricing.** Package dollar figures reference the application's canonical pricing catalog only, never restated as literal numbers in architecture/planning documents.

Remaining open founder decisions at this stage: which HighLevel-comparable platform to proof-test first; confirming the canonical-data split; the Pro+ organization-vs-location entitlement scope-fix priority (still unresolved, still a hard blocker independent of provider); how much residual Twilio work supports the transition window; and the priority of the provider proof/rollback sequence now that it runs parallel to, rather than ahead of, package-by-package website work.

## 7. Revision 3 — HighLevel boundary correction

Jacob tightened the canonical-data/HighLevel boundary with verbatim ownership language, superseding Revision 2's paraphrased version. This is the version carried into the current doctrine: CapriLinks will not migrate its complete Supabase/Next.js product core into HighLevel; CapriLinks retains ownership of accounts, organizations, locations, memberships, contacts, packages, Workers, entitlements, Business AI Profiles, Setup Briefs, testing, activation, consent, customer-facing conversations and references, Worker outcomes, usage summaries, audit evidence, provider mappings, customer portal, and administrative controls. HighLevel or a comparable platform is evaluated only for CRM pipeline operations, calendar availability, booking execution, follow-up execution, campaign/workflow execution, operational tasks, provider-native messaging operations, and reusable location-level operational configurations — operating strictly behind CapriLinks. Which specific platform remains subject to proof, unchanged from Revision 2.
