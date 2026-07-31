# CapriLinks Phase 0 Source-of-Truth Reconciliation

**Status: current and authoritative.** Founder-approved amendment. Supersedes conflicting package, Worker, and provider-direction statements in every document listed in §7 below.

**Decision date:** 2026-07-27
**Founder:** Jacob Morton
**Authority:** This is a founder-approved amendment per the change-control rule in `docs/architecture/current/platform-consolidation-doctrine.md` and per `docs/caprilinks-product-source-of-truth-2026-07.md` §16. It sits above every document it supersedes in the authority order and below only explicit future founder rulings and the external Business Constitution (not present in this repository — see §8).

---

## 1. What changed and why

Three prior planning waves existed independently and had drifted out of sync:

- **July 13–14, 2026** — `caprilinks-product-source-of-truth-2026-07.md`, `caprilinks-product-backlog-2026-07.md`, `caprilinks-product-discrepancy-matrix-2026-07.md`, `caprilinks-worker-naming-authority-2026-07.md`: three public packages (Standard/Pro/Pro+), eleven canonical customer-facing Workers.
- **July 21, 2026** — `docs/architecture/current/platform-consolidation-doctrine.md`: HighLevel/Retell/Telnyx/OpenAI target provider stack. Never reconciled into the July 13–14 documents.
- **July 27, 2026** (this document) — founder decision to merge Standard+Pro into one entry package, rename Pro+ to Pro, introduce Enterprise as the custom top tier, consolidate to five canonical customer-facing Workers, drop Retell as target voice provider, and treat Telnyx and the exact HighLevel plan as provisional pending proof.

This document is the reconciliation of all three waves into one current state. It does not itself require live provider-performance proof, and it does not require the full product to be built — it requires the repository and governing documents to agree with each other and with this decision.

---

## 2. Locked package architecture

Supersedes: Standard/Pro/Pro+ as described in `product-source-of-truth` §4, `product-backlog` P0.1, `product-discrepancy-matrix` package rows, `cost-margin-model` §01–§02.

| Package | Position | Canonical Workers | Price (working, provisional) | Included voice | Overage (working, provisional) | Purchase path |
|---|---|---|---:|---:|---:|---|
| **Standard** | AI Front Desk | AI Receptionist, AI Customer Care Representative | $599/mo | 750 pooled min | ~$0.35/min | Self-serve |
| **Pro** | AI Operations Team | Everything in Standard + AI Follow-Up Representative, AI Office Manager, AI Dispatcher | $1,499/mo | 2,000 pooled min | ~$0.30/min | Self-serve |
| **Enterprise** | Custom commercial path | Contract-defined | Contact Sales | Contract-defined | Contract-defined | Contact only, no self-serve checkout |

Setup fees, SMS allowances, and final commercial terms remain provisional (see §20 of the founder handoff this document records — labeled, not treated as final).

**Setup fees:** the founder handoff leaves these explicitly provisional for both Standard and Pro. Implemented as a working assumption: new Standard ($599/mo) carries forward old Pro's setup fee ($299), and new Pro ($1,499/mo) carries forward old Pro+'s setup fee ($799) — mapped by price-point lineage, not by package name. The July 24 cost model's $100→$0 promotional setup fee was specific to the now-retired $399 tier and does **not** automatically carry forward to the repositioned Standard; if the promotional intent (a $0 launch-window entry price) should still apply to the new $599 Standard, that's a distinct decision to make explicitly, not an inherited one.

**Multi-location rule:** a corporation may purchase Standard or Pro per location. Multi-location alone does not force Enterprise. Enterprise becomes appropriate for centralized/custom/cross-location/integration-heavy needs, not merely for being a corporation or having many employees.

**Retired from the primary public ladder:** the old $399 Standard. Its underlying missed-call-only capability may continue as an unpublished pilot, founder-authorized downsell, or retention offer — not as a normal public package.

**Superseded name:** "Scale" is superseded by "Enterprise" as the public custom-tier name.

**Execution-level decision, flagged for confirmation:** the founder handoff describes Standard and Pro together as "two published repeatable packages," distinct from Enterprise's "no self-serve checkout." Implemented accordingly: **Pro is now self-serve** (`selfServe: true` in `lib/site-data.ts`), unlike the old Pro+ which was contact-gated at the same $1,499 price point. This is a real change in checkout surface at a $1,499/mo commitment level, not a copy-only update — worth the founder's explicit confirmation rather than treating it as implied.

---

## 3. Locked Worker architecture

Supersedes: the eleven-Worker model locked in `caprilinks-worker-naming-authority-2026-07.md` (2026-07-14) and mirrored in `product-source-of-truth` §5.

**The five canonical customer-facing Workers:**

| # | Canonical Worker | Package | Responsibility |
|---|---|---|---|
| 1 | AI Receptionist | Standard | Answers calls/messages, identifies reason for contact, answers approved questions, collects information, qualifies, creates/updates records and leads, checks availability, books supported appointments, routes/transfers, notifies staff, escalates to a human when judgment is required. |
| 2 | AI Customer Care Representative | Standard | Supports customers already in the business within approved boundaries — appointment questions, rescheduling, approved status updates, preparation instructions, post-service communication, review requests, complaint escalation. |
| 3 | AI Follow-Up Representative | Pro | Lead/customer follow-up, reactivation outreach, no-response and no-show recovery, membership/maintenance reminders. |
| 4 | AI Office Manager | Pro | CRM record maintenance, pipeline advancement, task creation/tracking, reminder coordination, staff exception alerts. |
| 5 | AI Dispatcher | Pro | Applies dispatch/urgency rules, routes work to the correct person/location/department, sends assignment notifications, escalates emergencies. |

One Worker is one complete, believable business responsibility — not one technical action or workflow module. The Worker does not need a separate customer-facing identity merely because a capability has its own code path.

### 3.1 Canonical ↔ legacy Worker mapping (execution-level addition, not in the founder handoff verbatim — recorded here so the mapping has one home)

| Canonical Worker | Absorbs legacy `roleId`(s) | Legacy status carried forward |
|---|---|---|
| AI Receptionist (Standard) | `standard.call_intake_specialist`, `pro.ai_receptionist`, `pro.customer_service_representative`, `pro.lead_specialist` | Inherits the **real** Vapi runtime and `ready_for_testing`/`available_during_managed_activation` status from `standard.call_intake_specialist` — this is the same underlying capability, now correctly scoped as one responsibility instead of four. |
| AI Customer Care Representative (Standard) | `standard.customer_response_specialist`, `standard.lead_coordinator` | `not_started` — no real runtime behind either legacy entry today. |
| AI Follow-Up Representative (Pro) | `pro_plus.follow_up_specialist` | `not_started`. |
| AI Office Manager (Pro) | `pro_plus.crm_specialist`, `pro_plus.operations_coordinator` | `not_started`. |
| AI Dispatcher (Pro) | `pro.dispatcher` | `not_started`. |
| *(unmapped)* | `pro_plus.scheduling_coordinator` | Its booking responsibility is distributed: initial booking is now part of AI Receptionist; appointment changes are part of AI Customer Care Representative. No canonical Worker owns "Scheduling Coordinator" as a standalone identity — this is intentional per the founder's shared-engine doctrine (§9 of the handoff), not an oversight. |

**Why the legacy `roleId`s are not deleted:** `lib/workers/queries.ts` keys real `role_lab_runs` and incident data to exact `role_id` strings, including via `CALL_INTAKE_ROLE_ID` in direct Supabase `.eq()` queries. `app/(customer)/(product)/my-ai-workers/page.tsx` and its `call-intake-specialist/page.tsx` route key off `standard.call_intake_specialist` by exact string. Deleting or renaming these would break real, tested, database-integrated code and a live customer-facing route, which the founder handoff's migration-safety rules explicitly prohibit. The legacy entries remain in `workerRegistry` for exactly this reason; they are marked `isCanonical: false` and excluded from the public package-roster function (`getWorkerDefinitionsForPackage`), which now serves canonical entries only.

---

## 4. Provider responsibility matrix

Supersedes: the target-stack section of `docs/architecture/current/platform-consolidation-doctrine.md` (2026-07-21) where it conflicts below.

| Provider | Role | Status |
|---|---|---|
| **CapriLinks** | Product, governance, control plane. Owns organizations, locations, package assignments, Worker entitlements, Business AI Profile, Setup Brief, knowledge approval, configuration versions, permissions, restrictions, escalation rules, readiness scoring, testing requirements, activation decisions, customer portal, admin review, audit evidence, usage visibility, provider mapping, package switching, historical records, provider portability. | Locked, unconditional. |
| **HighLevel** | Preferred operating execution platform: CRM, contacts, opportunities/pipelines, calendars, booking, tasks, workflow automation, follow-up sequencing, operational messaging, customer subaccounts, staff assignment. Not the source of truth for package/Worker doctrine, approvals, readiness, or governance. Not "the MCP" — an operating platform that may expose MCP tools. | Preferred, not yet purchased. Exact plan (Unlimited / Agency Pro / SaaS Mode / API tier / automated rebilling) is **provisional** until real requirements are proven — do not hard-code a commercial assumption as permanent doctrine. `cost-margin-model.md`'s current $497/mo assumption is one candidate, not locked; a $297/mo Unlimited-tier alternative was raised 2026-07-27 and remains open pending proof. |
| **Vapi** | Preferred launch voice platform: live AI calls, voice orchestration, speech recognition/synthesis, turn-taking, call transfers, call events, call-level tool execution. Launch architecture decision, not a permanent lock — provider abstraction must be preserved so a replacement doesn't redefine the Worker, package, Business AI Profile, portal, activation doctrine, or historical records. | Current target. Real, tested runtime exists today (Standard's missed-call path). |
| **Retell** | No longer the preferred voice provider. | **Demoted.** Existing references must be classified historical/deprecated/experimental/migration-related. Must not remain described as current target anywhere. `platform-consolidation-doctrine.md`'s "Retell is the leading primary voice-AI candidate" language is superseded by this document. |
| **Telnyx** | **Removed from the active launch architecture (final, 2026-07-27).** Not required, transitional, preferred, or planned for launch. | **Inactive/future-provider infrastructure — see §4.1.** |
| **Twilio** | Legacy/transitional SMS and voice-transport provider. | Deprecated, retained only for rollback during the transition window, per the pre-existing platform-consolidation doctrine's own backup rule (rollback path, not dual-primary). |
| **OpenAI** | Primary direct provider for narrow CapriLinks-owned reasoning, classification, extraction. | Unchanged from the 2026-07-21 doctrine — not addressed by the founder handoff, so it remains in force. |
| **Anthropic** | Narrow governed fallback after a defined OpenAI failure. | Unchanged, not addressed by the founder handoff, remains in force. |

### 4.1 Telnyx classification — FINAL (2026-07-27, `claude-phase0-final-direction.md`)

Founder ruling, superseding the "still required" recommendation this document originally made: **Telnyx is removed from the active CapriLinks launch architecture.** The active provider architecture is CapriLinks (governance/control plane) + HighLevel (CRM, calendars, booking, workflows, **messaging**, contacts, pipelines, tasks, subaccounts, operational execution) + Vapi (live voice, call handling, transfers, voice tools, call events).

Execution rules for existing Telnyx code (`lib/communications/providers/telnyx.ts`, `telnyx-webhooks.ts`, `telnyx-signature.mjs`, `telnyx-messages.mjs`, and its entries in `lib/communications/providers/registry.ts`/`readiness.ts`/`readiness-policy.mjs`):

- Do not delete the working implementation.
- Remove it from active provider selection and launch paths.
- Mark it inactive / future-provider infrastructure.
- Prevent new product logic from depending on it.
- Do not present it as required, transitional, preferred, or planned for launch, anywhere (docs, doctrine, package logic, implementation plan).
- Keep the adapter-pattern shape intact — it demonstrates real provider portability and should not be structurally dismantled, only deactivated.

**Real consequence, not previously true:** with Telnyx inactive and HighLevel's messaging capability unproven, **there is currently no active, proven SMS/messaging provider** behind Standard's "respond to supported inbound messages" responsibility. This is a genuine open runtime gap, not a documentation nit — see §9a and the final report format this document now feeds.

---

## 5. Locked location doctrine

Supersedes nothing directly (this is new, not previously codified as explicitly) — recorded here as canonical per the founder handoff §10.

> One location is one independently configured business operating unit with one Business AI Profile, primary routing model, approved knowledge set, operating hours, service area, calendars, escalation rules, workflow configuration, tests, activation, usage record, and margin record.

Employees, users, devices, technicians, managers, app logins, and notification/forwarding recipients do **not** create additional locations. A second location exists only when a branch requires materially separate configuration (separate phone routing, address/service hub, service area, hours, services, prices/policies, calendars/staff pool, dispatch logic, escalation contacts, knowledge, or reporting responsibility).

**Commercial rule:** one active location equals one subscription, one package assignment, one Business AI Profile, one activation record, one usage record, one margin record. This directly governs the pre-existing organization-scoped `ai_business_operations` entitlement bug (`caprilinks-product-discrepancy-matrix-2026-07.md`, "One location equals one profile, subscription, activation, and fee" row) — that bug remains open and is now explicitly in scope of this doctrine, not a separate concern.

---

## 6. Open items flagged, not blocking

Per the founder handoff §29 and §28, these do not block Phase 0 but are recorded so they aren't lost:

1. ~~Telnyx's exact classification~~ — **resolved 2026-07-27**, see §4.1: removed from active architecture, preserved inactive.
2. **"Business Constitution"** is named in the founder handoff §21 as the top of the authority hierarchy, above founder-approved amendments. No document by that name exists in this repository. If it lives in the external architecture library referenced elsewhere in this project's history, this document defers to it wherever it exists; if it needs to be created, that's a separate, later decision — not part of Phase 0 as scoped here.
3. **HighLevel exact plan** — provisional per §4 above; `cost-margin-model.md`'s $497/mo assumption is flagged, not corrected, pending real proof.
4. **Enterprise pricing/scope** — intentionally left as "Contact Sales," no fixed floor price or committed feature list, per the founder handoff's own warning against pretending a complete Enterprise product exists.

---

## 7. Superseded decision register

| Previous decision | Previous source | Superseded by | Effective date |
|---|---|---|---|
| Standard/Pro/Pro+ as the three public packages | `product-source-of-truth` §4, `product-backlog` P0.1 | §2 above | 2026-07-27 |
| Eleven canonical customer-facing Workers | `worker-naming-authority-2026-07.md` (locked 2026-07-14) | §3 above | 2026-07-27 |
| "Scale" as the public custom-tier name | Discussion 2026-07-27 (earlier this session) | §2 above ("Enterprise") | 2026-07-27 |
| Retell as leading primary voice-AI candidate | `platform-consolidation-doctrine.md` (2026-07-21) | §4 above | 2026-07-27 |
| Telnyx as unconditional target telecom infrastructure | `platform-consolidation-doctrine.md` (2026-07-21) | §4/§4.1 above | 2026-07-27 |
| Telnyx as "still required" pending HighLevel messaging proof (this document's own earlier position, same day) | `caprilinks-phase0-reconciliation-2026-07.md` (earlier revision, 2026-07-27) | §4.1 above — removed from active architecture per founder final direction | 2026-07-27 |
| HighLevel scope limited to CRM/calendar/booking/workflow only (excluding any voice/conversation ambiguity) | `platform-consolidation-doctrine.md` (2026-07-21) | §4 above (materially unchanged — reaffirmed, not reopened) | 2026-07-27 |
| $497/mo HighLevel Agency Pro/SaaS as the assumed cost | `cost-margin-model-2026-07.md` (2026-07-24) | §4 above (marked provisional, not replaced with a specific number) | 2026-07-27 |

Historical documents remain in the repository and readable; they are no longer current for the items listed above. Each document listed retains its own content unmodified except for a superseded-notice pointer added at the top (see §8).

---

## 8. Documents updated to point here

- `docs/caprilinks-product-source-of-truth-2026-07.md` — §4, §5, §14 package/Worker rows now point here.
- `docs/caprilinks-product-backlog-2026-07.md` — P0.1 acceptance criteria annotated.
- `docs/caprilinks-product-discrepancy-matrix-2026-07.md` — package/Worker rows annotated.
- `docs/caprilinks-worker-naming-authority-2026-07.md` — marked superseded at the top; kept in full for its naming-test methodology, which still applies to the five canonical Workers.
- `docs/caprilinks-cost-margin-model-2026-07.md` — pricing table and HighLevel line annotated provisional.
- `docs/architecture/current/platform-consolidation-doctrine.md` — Retell/Telnyx provider-direction language annotated.
- `lib/site-data.ts`, `lib/workers/registry.ts` — updated to the new canonical shape (see §3.1 for the registry approach).

## 9a. Confirmed remaining "Pro+" / legacy references outside the two data files

A repo-wide check (2026-07-27) found **21 more files** with live "Pro+"/`pro_plus` references beyond `lib/site-data.ts` and `lib/workers/registry.ts`, none touched by this pass:

`app/onboarding/page.tsx`, `app/page.tsx`, `app/(customer)/activation/page.tsx`, `app/(customer)/billing/page.tsx`, `app/signup/page.tsx`, `app/get-started/page.tsx`, `app/(customer)/(product)/dashboard/page.tsx`, `app/terms/page.tsx`, `app/solutions/page.tsx`, `app/industries/[slug]/page.tsx`, `app/(customer)/(product)/tasks/[taskId]/page.tsx`, `app/(customer)/(product)/tasks/page.tsx`, `app/(customer)/(product)/my-ai-workers/call-intake-specialist/page.tsx`, `app/(customer)/(product)/integrations/page.tsx`, `app/(customer)/(product)/ai-business-operations/page.tsx`, `app/(admin)/admin/role-lab/page.tsx`, `components/package-onboarding-experience.tsx`, `components/customer-shell.tsx`, `components/homepage-request-experience.tsx`, `components/package-demo-explorer.tsx`, `components/profile-editor.tsx`.

This is real P0.1-scope work (per the amended backlog item), not optional — the public site will show "Pro+" in these 21 places until they're updated. Each needs individual review, not blind find-replace, since some references may be legitimate (e.g. `ai-business-operations/page.tsx` may correctly describe the still-real `ai_business_operations` database entitlement identifier, which is intentionally retained per §4 of this document).

## 9b. Phase 1 pre-activation blockers (registered, not resolved, 2026-07-27)

Per `claude-phase0-final-direction.md`, these are explicitly logged as blockers Phase 1 interface development must account for, not resolved in Phase 0:

1. **The Vapi compiler/package boundary is stale against the new package shape.** `lib/ai-voice/config-compiler.mjs` and `STANDARD_PROHIBITIONS` in `lib/workers/registry.ts` still enforce the *old* narrow Standard boundary (no live answering, FAQs, scheduling, transfer, lead creation, or notification) and the `ai_front_desk` entitlement gate still separates "Standard" from "Pro" behavior along the old line. The canonical AI Receptionist Worker's real capability today is exactly what the old Standard compiler allows — nothing more — regardless of what the doctrine now claims Standard includes. **Public claims must track the compiler's real behavior, not the doctrine's target behavior, until this is rewritten.**
2. **No active, proven SMS/messaging provider** (§4.1) — Telnyx is now inactive, HighLevel's messaging is unproven, and Standard's public responsibility includes "respond to supported inbound messages." This is a real capability gap, not a documentation gap.
3. **Database entitlement/plan-code layer is entirely unmigrated.** Every real access-control gate found during the 21-file reconciliation (`app/(customer)/activation/page.tsx`'s `planSlugFromCode`, `app/(customer)/(product)/tasks/**`'s `!== "pro_plus"` checks, `components/customer-shell.tsx`'s nav `packages` filters, `components/profile-editor.tsx`'s `normalizeSetupPackage`, `app/(customer)/billing/page.tsx`'s `PACKAGE_TO_BILLING_PACKAGE` map) still gates real customer access against the legacy `standard`/`pro`/`pro_plus` database plan codes and the legacy `communication_hub`/`ai_front_desk`/`ai_business_operations` entitlement identifiers — deliberately left untouched this pass, since renaming them without a corresponding database migration would misrepresent which real customers get access to what. **Until this migrates, real entitlements (what a paying customer can actually do/see) do not match the new public package doctrine (what the pricing page says they're buying.)** This is the single largest gap between "the doctrine is reconciled" and "the product is reconciled."

## 9. Explicitly deferred beyond this pass

Not attempted in this reconciliation pass — real code/data work, sequenced after this document per the founder handoff's own build order (Phase 1 control plane before Phase 2 provider implementation):

- Database entitlement/migration changes (the location-scope fix itself, beyond documenting that it's now governed by §5 above).
- Admin surfaces (`/admin/workers`, `/admin/business-profiles/[revisionId]`, `/admin/activations`) — already mid-edit in the working tree; not touched further here.
- Customer-facing consumers beyond the two data files: `components/worker-expand-details.tsx`, `components/package-worker-roster.tsx`, `components/package-onboarding-experience.tsx`, `app/(customer)/(product)/my-ai-workers/**`, `app/actions/role-lab.ts`, `lib/workers/queries.ts` — all confirmed to consume `workerRegistry` directly; none rewritten this pass, all remain functional against the legacy entries which are preserved unchanged.
- `tests/worker-operating-foundation.test.mjs`, `tests/standard-pro-pricing.test.mjs`, `tests/customer-activation-approval-ui.test.mjs`, `tests/caprilinks-package-boundaries.test.mjs` — not run or updated this pass; likely need updates once the canonical layer is actually consumed by the pages above.
- The Vapi compiler's Standard/Pro boundary logic (`lib/ai-voice/config-compiler.mjs`, `lib/ai-voice/capabilities.mjs`, the `STANDARD_PROHIBITIONS` list, the `ai_front_desk` entitlement gate) — this is real, tested, entitlement-enforced runtime behavior, not copy. Merging Standard+Pro's actual call-handling boundary is Phase 2 work, not Phase 0.
- Full Business AI Profile canonical field list, Profile Compiler architecture, and canonical activation/state authority (founder handoff §14–§19 as literal new artifacts) — recorded conceptually in the founder handoff itself (preserved as the source), not yet split into separate dedicated documents.
