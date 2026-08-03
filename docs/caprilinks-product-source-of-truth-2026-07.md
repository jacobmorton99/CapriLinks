# CapriLinks Product Source of Truth — July 2026

> **Superseded 2026-07-27 where noted below.** §4 (packages/pricing/boundaries) and §5 (Worker naming) are superseded by [`caprilinks-phase0-reconciliation-2026-07.md`](./caprilinks-phase0-reconciliation-2026-07.md) §2–§3: the public package structure is now Standard/Pro/Enterprise (not Standard/Pro/Pro+), and the canonical customer-facing Worker roster is now five Workers (not eleven). Everything else in this document — the conflict-resolution precedence, tenancy model, Business AI Profile authority, telephony architecture, phone-setup foundation, onboarding model, and implementation ledger — remains current and is unaffected by that reconciliation. Read §4/§5 below as historical record of the prior state, not current truth.

> Internal engineering, product, operations, and review document. Do not publish this document or treat it as legal advice.

## 1. Purpose and status of this document

This document converts the July 2026 product, voice, naming, routing, onboarding, market, sales, and brand references into one engineering-oriented source of truth. It distinguishes three kinds of statements:

- **Locked rule:** the intended product or business behavior. Code and public copy must conform unless a higher-precedence security or database constraint requires a staged migration.
- **Implemented in the current worktree:** code or data exists in the local repository state as of July 13, 2026. This does not mean it is merged upstream, deployed, migrated to hosted Supabase, provisioned with a provider, or proven with real traffic.
- **External or deferred gate:** product intent is known, but deployment, provider approval, legal review, production data, or additional implementation is still required.

This is a repository snapshot, not a production certification. The final combined local worktree passed 1,102 application tests, 337 pgTAP assertions across 14 database suites, TypeScript, ESLint, a production build covering 89 application routes, and four Chromium end-to-end journeys. Database lint still reports the four documented pre-existing function errors and four warnings, and a clean database reset remains blocked by the pre-existing billing-foundation enum transaction. These local results do not prove hosted migrations, deployed provider configuration, live financial safety, legal approval, or real call/message traffic.

## 2. Conflict-resolution precedence

Resolve conflicts in this order:

1. Explicit locked decisions in the July 2026 brief
2. Current database constraints, entitlement rules, authorization, RLS, and other security boundaries
3. Standard vs. Pro Voice AI Experience Standard
4. AI Workforce Role Naming Standard v2
5. Current locked pricing and packaging
6. AI Missed-Call Routing and Carrier Forwarding Reference
7. Flawless Signup and Package Onboarding Strategy
8. Current production application behavior
9. Homepage HTML prototype
10. Market Expansion and Compliance Map
11. AI-Assisted Sales Operating System

The HTML prototype is a design reference, the market map is an internal planning baseline, and the sales operating system is a future internal operating strategy. None of those three sources independently authorizes a public capability, legal claim, provider purchase, or autonomous action.

## 3. Product and tenancy model

CapriLinks is a multi-tenant AI business control platform. It is not merely voicemail software. Connected AI Workers use the same approved Business AI Profile and the location's effective plan entitlements while presenting one coherent experience to the customer and caller.

The locked commercial unit is one location:

- one Business AI Profile;
- one subscription;
- one activation;
- one setup or activation fee where applicable; and
- one independently verified runtime configuration.

Multi-location organizations are supported, but access and operational data must remain location-scoped. The current database still models the legacy `ai_business_operations` plan as organization-scoped. Because Pro+ is contact-gated and inactive for self-serve billing, that mismatch is not permission to sell an organization-wide Pro+ entitlement; it must be reconciled before a production Pro+ order is activated.

The current worktree adds an additive location-scoped runtime subscription resolver, a separate exact package-identity resolver for setup, and a customer access gate that verifies location ownership, recognizes only catalog-consistent plan codes/scopes, accepts only the current location or a catalog-consistent organization scope, and fails closed on ambiguity or lookup failure. The unresolved organization-scoped legacy Pro+ plan is explicitly excluded from runtime resolution, setup identity, customer access, activation preparation, final activation, and cumulative live-service reconciliation; it cannot authorize every location merely because it belongs to the organization. The setup resolver can identify one unambiguous `pending_activation` package target—and can retain pending-payment identity for recovery—without turning either pending state into runtime authority. Runtime still requires a service-eligible `trialing`, `active`, or `past_due` subscription, the applicable entitlement, and the active per-location service. `past_due` is service-eligible only when `grace_period_ends_at` is present and in the future; the resolver and portal gate stop access at the deadline even before the suspension job runs, and suspension processing now surfaces candidate or row failures instead of silently reporting success. Customer billing likewise filters to the current location plus eligible organization scope.

`202607130004_billing_commitment_authorization.sql` and both Checkout actions restrict subscription/payment commitment creation and resume to active organization owners/admins; a location-scoped plan resolves the organization from the exact active location rather than an arbitrary membership. `202607130005_cumulative_package_entitlements.sql` makes the internal entitlement templates cumulative—Standard grants the communication layer, Pro includes Standard plus the receptionist layer, and the inactive Pro+ template includes both plus the scoped operations layer—and repairs catalog-backed Standard/Pro existing rows without deleting unrelated entitlement metadata. It also reconciles missing cumulative service rows for already-live activations from one exact, unambiguous subscription per service; it may repair bindings on existing active rows but never reactivates paused, cancelled, or setup rows, and it deliberately does not mutate the legacy organization-scoped Pro+ commitments.

`202607130006_activation_setup_subscription_binding.sql` separates setup authority from runtime authority. Approval binds `managed_activations.target_subscription_id` to one exact canonical package subscription and prepares cumulative `activated_services` rows with `status = 'setup'`; those rows can drive provisioning but cannot satisfy runtime entitlement helpers. Final activation revalidates that exact bound subscription, catalog identity, location scope, cumulative entitlement shape, bounded grace, candidate revision, exact phone destination, and fresh evidence. It then promotes only eligible setup/active rows and advances the activation/profile runtime pointers in the same transaction. Existing paused or cancelled services are not resurrected. During an additive Standard-to-Pro transition, the target Pro subscription owns the Pro setup while each cumulative service is still bound at go-live to the independently resolved canonical subscription for that service. A billing-identity trigger re-resolves active layer bindings when eligibility changes, so retiring Standard moves Communication Hub to Pro's cumulative entitlement and restoring Standard moves it back; absent or ambiguous replacements still fail closed, and non-active service rows are untouched. This supports a safe additive transition shape, but it does not yet enforce the locked one-commercial-subscription-per-location invariant.

The local seed subscription now derives `scope`, `plan_code`, and `billing_plan_id` from the same Pro billing-plan row, so the development fixture no longer creates internally conflicting subscription identity. That fixture alignment does not reconcile hosted rows, prevent additive subscriptions, or make Pro+ operational.

Public package names are **Standard**, **Pro**, and **Pro+**. The legacy identifiers `communication_hub`, `ai_front_desk`, and `ai_business_operations` may remain inside migrations, enums, plan codes, and routes until an intentional migration is safe. They must not be used as public package names.

## 4. Packages, prices, purchase paths, and behavior — SUPERSEDED 2026-07-27

> See [`caprilinks-phase0-reconciliation-2026-07.md`](./caprilinks-phase0-reconciliation-2026-07.md) §2 for the current package structure (Standard/Pro/Enterprise). The table and boundaries below describe the prior Standard/Pro/Pro+ state and are retained for historical record only.

| Package | Current public price | Current setup fee | Purchase path | Caller-facing role | Locked responsibility |
|---|---:|---:|---|---|---|
| Standard | $399/month | $0 | Self-serve setup path when public signup is enabled | Call Intake Specialist | Answer only after the team misses the call, collect callback essentials, create organized lead context, and notify the team. |
| Pro | $599/month | $299 one time | Self-serve setup path when public signup is enabled | AI Receptionist | Answer live or under approved overflow rules, handle approved questions and service intake, qualify, route, and hand off to a person. |
| Pro+ | **From $1,499/month** | $799 one time in the current catalog | Contact and scoping only; no self-serve checkout | AI Receptionist during the call | Continue approved work after the conversation through scoped follow-up, reminders, scheduling support, CRM support, updates, tasks, and coordinated handoffs. |

The public presentation catalog is `lib/site-data.ts` through `pricingPlans` and `getPricingPlan`. Public package pages, setup, recommendation, and the current-worktree homepage consume that catalog. It is presentation data only. Runtime authority remains the database subscription, exact activated profile revision, active service, verified endpoint route, and capability/entitlement checks.

The monthly and setup prices above match the current catalog and `202607090002_update_standard_pro_pricing.sql`. Pro+ remains inactive in the database's self-serve billing list. Any pricing exception, custom-integration cost, cancellation, credit, or refund outcome must follow a confirmed order and the applicable governing terms; public UI must not invent those policies.

Stripe is a **test-key-only implementation foundation**, not production financial authority. Every client and webhook path rejects a missing key or any key that does not begin with `sk_test_`; manual billing remains the safe fallback. When the complete test-ID catalog is configured, a cancelled session or transient Checkout-creation failure leaves the tenant-owned `pending_payment` subscription visible in Billing and the resume action can create another hosted session. Begin and resume require an active owner/admin; resume also verifies organization ownership and pending status. The webhook returns a retryable server failure when a billing RPC fails, and matching repeated paid-Checkout or failed-invoice deliveries inspect current internal state before repeating deduplicated notifications or respecting a legitimate later state.

Those safeguards are not financially activation-safe. Checkout session creation has no persisted attempt/session record or idempotency key, so concurrent begin/resume requests can create multiple Stripe subscriptions or charges. Configuration checks prove that Price IDs exist in environment variables, not that Stripe's amount, currency, recurrence, product, or one-time setup economics match the locked catalog. Stripe starts its recurring subscription at Checkout while the internal billing model starts `current_period_start` and creates a recurring invoice at activation; payment confirmation also creates an internal open activation-fee invoice even though Stripe Checkout may already have collected that fee. Until one system is designated financial authority and those duplicate clocks/invoices are reconciled, production keys must remain impossible. A durable event ledger, transactional outbox, replay, dunning deduplication, reconciliation, complete lifecycle handling, and finance-owned exception process also remain P0 blockers.

### 4.1 Standard boundary

Standard's public framing is:

> Answers after the team misses the call, collects callback essentials, and creates an organized lead.

Standard may collect the caller's name, callback number, reason for calling, service need, service location, basic urgency, and optional callback timing. It may summarize the request, preserve conversation history, notify the team, and provide an approved acknowledgment or follow-up when that channel is enabled.

Standard must not independently answer detailed FAQs, provide detailed service guidance, quote or estimate prices, promise arrival times, diagnose, schedule or confirm appointments, deeply qualify, or conduct a full front-desk conversation.

### 4.2 Pro boundary

Pro acts as the live AI Receptionist according to approved answering, overflow, and routing rules. It may use the approved Business AI Profile to answer approved questions, handle service intake, collect deeper structured context, assess urgency and fit, and move the caller toward the correct next step.

Human transfer is part of the target Pro behavior only when the transfer destination and tool path are implemented, entitled, configured, and verified. The current voice compiler deliberately advertises no action tools and instructs the assistant not to claim a transfer occurred. Public copy may describe routing and human-handoff **support**, but production activation must not promise a live transfer until the executable path passes verification.

### 4.3 Pro+ boundary

Pro+ is a scoped operating engagement, not unlimited automation. Scheduling and CRM language means approved support within an agreed process; it does not mean every calendar, CRM, or workflow provider is generally connected. Custom integration work is reviewed and priced separately. Manual Tasks are a Pro+ operation: customer task routes and actions fail closed outside Pro+, and a database trigger requires the exact location's `ai_business_operations` entitlement for inserts, updates, and deletes. That write gate does not make the broader Pro+ workflow runtime operational. Commitment-producing actions require human approval, entitlement checks, auditability, and a sandbox or test path before live use.

## 5. AI Workforce naming and one-voice rule — SUPERSEDED 2026-07-27

> See [`caprilinks-phase0-reconciliation-2026-07.md`](./caprilinks-phase0-reconciliation-2026-07.md) §3 for the current five-Worker canonical roster. The eleven-role table below is retained for historical record and for the mapping in the reconciliation doc §3.1, which references these exact legacy role names.

“AI Workers” is the umbrella term. Individual Workers use familiar business job titles and a short plain-language description. Do not append “Worker” to every title and do not publish software-style labels such as Knowledge Worker, Message Worker, Task Worker, Routing Worker, Workflow Worker, CRM Worker, Lead Worker, Qualification Worker, Front Desk Worker, or Missed Call Worker.

| Package | Caller-facing role | Supporting roles behind the conversation |
|---|---|---|
| Standard | Call Intake Specialist | Customer Response Coordinator; Lead Coordinator |
| Pro | AI Receptionist | Customer Service Representative; Lead Specialist; Dispatcher |
| Pro+ | AI Receptionist during the live conversation | Scheduling Coordinator; Follow-Up Coordinator; CRM Specialist; Workflow Coordinator |

Naming authority: the registry (`lib/workers/registry.ts`) is the source of truth for which roles exist,
their build status, and their entitlement boundaries — it is not the final authority on what a role is
*called*. Display titles are a business/org-design decision; see
`docs/caprilinks-worker-naming-authority-2026-07.md` for the naming test and the reasoning behind each
locked title.

The caller hears one consistent front-line voice. Supporting roles represent responsibilities and ownership inside the system; they do not take turns speaking to the caller. The Performance Analyst role remains withheld until real Worker-performance reporting exists.

## 6. Business AI Profile and runtime authority

The Business AI Profile is the reviewed source of truth for approved business identity, services, hours, service areas, FAQs, policies, communication rules, escalation rules, lead qualification rules, and never-promise boundaries. The approved revision must remain immutable; changes move through a new draft and review cycle. Website imports, vertical templates, and AI pre-screening may suggest drafts, but the business and CapriLinks must confirm facts before runtime use.

Customer-facing framing should increasingly use **Teach Your AI** while retaining the Business AI Profile as the durable data model. Generated or imported material must be labeled as draft unless a real analysis/import job completed and the source evidence is preserved.

The current repository includes profile revisions, approval and activation gates, source/provenance foundations, AI pre-screening, and internal guidance for Restoration, HVAC, and Plumbing. The structured setup templates are intentionally not wired directly into runtime knowledge; this protects against treating a generic template as customer fact. The current-worktree editor is package-aware: Standard is limited to callback essentials and does not expose FAQ/policy, workflow, scheduling, or CRM preparation; Pro adds approved answers, policies, qualification, and handoff preparation; Pro+ alone exposes scoped workflow, scheduling, and CRM preparation. Newly added policy prompts start empty rather than inventing warranties, licensing, insurance, refund, emergency, or availability claims.

Approval is not runtime promotion. A newly approved candidate revision becomes the managed activation target, while `business_ai_profiles.current_revision_id`, `managed_activations.active_profile_revision_id`, active service bindings, voice sessions, grounded answer retrieval, and queued AI messages continue to use the previously activated revision. Only the final managed activation transaction advances those runtime pointers. `202607130008_active_ai_message_revision_guard.sql` adds a database trigger that rejects AI-authored message inserts unless the conversation, tenant, profile, exact current/active revision, active Pro service, and runtime entitlement agree; it also makes AI-message provenance immutable on update. This closes forged or stale revision IDs at the storage boundary. A dedicated operator candidate preview that evaluates the approved candidate without changing live runtime is still missing; the current answer harness intentionally follows the active revision.

## 7. Telephony and voice architecture

The normal model keeps the business's existing public number:

`existing business number → conditional/no-answer, cloud-phone, PBX, or SIP routing → hidden CapriLinks-controlled receiving destination → telephony transport → Vapi assistant → CapriLinks conversations, leads, notifications, handoffs, and entitlements`

Responsibilities are separate:

- the business continues advertising its existing number;
- Twilio or another carrier/telephony provider supplies transport, number connectivity, or SIP;
- Vapi runs the approved voice conversation and, when implemented, its tools and transfer behavior;
- CapriLinks remains the application system of record for tenancy, approved knowledge, entitlements, conversations, leads, notifications, audit, and handoff state.

Do not claim that Vapi removes the need for telephony transport or that a “Vapi number” proves Vapi is the underlying carrier.

Two modes must stay distinct:

1. **Missed-call AI:** the business phone rings first; the AI answers only after no answer or another approved condition. Standard primarily maps here.
2. **AI front desk:** the AI answers first or under an approved overflow rule and routes or hands off when appropriate. Pro primarily maps here.

### 7.1 Current-worktree voice state

- The Twilio missed-call webhook verifies the request, records a missed-call conversation/message, may queue a consent-gated SMS acknowledgment, and creates a notification. Its current TwiML only acknowledges receipt and hangs up; it is **not** yet the conversational Standard intake described by the locked standard.
- The Vapi compiler now produces distinct Standard and Pro/Pro+ prompts from the exact active profile revision and effective capabilities. A newer approved candidate remains preparation-only until final activation. Standard is constrained to callback essentials; Pro may handle approved live questions and qualification. Annual and monthly plan codes are recognized consistently, `past_due` remains eligible only before its stored grace deadline, and entitlement overrides are removal-only: they can remove a package capability but cannot add a higher-tier capability. Every compiled experience must retain the mandatory intake baseline—`answer_call`, `take_message`, `capture_lead`, and `notify_team`; if an override removes any baseline capability, compilation fails closed instead of prompting the model to perform unsupported work. The current Vapi resolution RPC still requires the `ai_front_desk` entitlement, so the Standard prompt is not yet reachable for a Standard-only subscription through that pilot route.
- The compiler presents one caller-facing role and currently exposes no external action tools. It explicitly forbids claiming a transfer, booking, CRM update, workflow, notification, or follow-up occurred.
- Explicit negative routing, entitlement, missing-profile, missing-plan, and no-capability outcomes fail closed with the same generic unavailable response. Unparseable identity, RPC/database failures, and broad-catch failures also fail closed until the protected endpoint, tenant, location, plan, capability, verified route, and exact active profile boundary has been positively resolved. The safe fallback assistant is permitted only after that boundary is established. This is implemented locally but still requires signed real-traffic and hosted-schema verification.
- Vapi remains a feature-flagged pilot with external provisioning and real-traffic verification gates. Non-assistant post-call events are still logged as a stub; they do not yet create the required conversation, lead, and notification records.
- Neither the Twilio missed-call path nor the Vapi post-call stub currently creates a durable row in `leads`. Live transfer is not implemented.
- Pro+ remains a contact-gated commercial concept, not an operational runtime tier. Its legacy entitlement/scope shape and inactive billing state do not establish executable post-call workflows, scheduling, CRM work, or an independently verified Pro+ voice/runtime path.

## 8. Phone-system setup and verification

Do not show one universal forwarding instruction. Detect one of these phone environments first:

- mobile phone;
- traditional landline;
- cable or fiber business voice;
- cloud business phone;
- on-premise PBX or call center; or
- other/not sure.

Use conditional/no-answer, provider portal, PBX, or SIP routing appropriate to that environment. Never treat `*72` as the default missed-call instruction; it commonly forwards every call immediately.

Provider instructions are versioned operational data. A record must be able to carry provider/environment, method, source and version, customer instructions, rollback instructions, review state, and required verification scenarios. Setup is not verified because a customer saw a confirmation screen.

The current worktree adds and wires a phone-routing foundation:

- `lib/phone-setup/catalog.mjs` defines the six environments, allowed methods, evidence scenarios, and a versioned provider-record shape covering service/network type, conditional/busy/unreachable/full-forward/deactivation paths, setup channels, source/review state, internal notes, customer instructions, required tests, and rollback. It currently includes one representative RingCentral path whose official source is login-gated and therefore still requires operator review;
- `202607130002_phone_routing_setup_foundation.sql` defines tenant-bound setup and verification tables, RLS, customer selection, operator-only instruction configuration, operator-only evidence recording, audit events, and verification state transitions; and
- customer selection actions and forms persist phone environment/provider choices through the tenant-bound RPCs;
- activation, dashboard, profile, and admin surfaces consume phone setup/evidence state rather than treating any conversation as sufficient proof; and
- `lib/activation/capability-status.mjs` separates call, notification, lead-capture, and outbound-SMS states, while manual database type shapes cover the new RPCs locally.

Active phone routes are uniquely constrained by provider, provider account, and normalized address, and the Vapi resolver fails closed if a route is ambiguous. Changing the selected environment/provider clears its approved instruction snapshot and evidence. Reconfiguring instructions always deletes prior verification rows. Changing the configured endpoint's status deletes its evidence and moves the setup back to verification; changing its number, provider/account identity, or channel also clears the routing method, versioned instruction snapshot, and rollback configuration. Customer changes to an already-live location are blocked for managed review, with activation/setup rows locked in a consistent order to prevent a go-live race. Activation, dashboard, admin readiness, and the voice resolver use the exact configured active destination rather than an arbitrary phone endpoint; voice also refuses an endpoint whose route is no longer verified.

Verification cannot mark a setup ready, and activation cannot proceed, unless the setup has a non-`unknown` forwarding method, a nonempty instruction version and structured snapshot, rollback instructions, and an active phone destination belonging to the same organization and location. Passed/failed verification requires nonempty structured evidence. No answer, caller ID, team notification, lead creation, and rollback are must-pass scenarios; they cannot use `not_applicable`. Of the fixed baseline scenarios, only voicemail conflict may be `not_applicable`, and only with a meaningful reason. Final activation and admin readiness require each satisfied baseline evidence row to be timestamped no earlier than both the bound target subscription's last update and the candidate revision's approval. Readiness is derived from the exact activation location/candidate revision/`target_subscription_id`, a catalog-consistent service-eligible target with cumulative entitlements and a matching setup or active target service row, the exact configured destination, complete routing configuration, and the required fresh evidence. It is actionable only while the activation is `activation_pending`; an organization-wide “best” subscription, legacy organization-scoped Pro+ row, unrelated endpoint, or unrelated conversation cannot make it ready.

This foundation is not yet a production-certified product flow. The migrations have not been established as applied to hosted environments, generated Supabase types still need a clean authoritative regeneration, the repository/hosted migration history is drifted, and the provider catalog contains only the representative RingCentral path. The remaining policy gaps include dynamic applicability—busy, unreachable, recording disclosure, and transfer must become required when the selected environment, recording policy, or package configuration makes them applicable—and durable binding of every evidence row to a canonical full-configuration fingerprint. Timestamp freshness plus explicit invalidation covers the implemented mutation paths, but it is not the same as storing and comparing a hash of the provider, endpoint, instruction version/snapshot, method, rollback, package, and revision that was actually tested.

Required verification includes, as applicable: no answer, busy, unreachable, caller ID, voicemail conflict, recording disclosure, human transfer, team notification, lead creation, and rollback. A scenario can be marked not applicable only through the reviewed evidence path, not as a shortcut around a missing capability.

## 9. A2P, SMS, and capability status

Outbound SMS approval is a capability dependency, not the status of CapriLinks as a whole. Keep separate states for AI voice, inbound calling, inbound SMS, outbound SMS, app/email/team notifications, phone routing, profile review, test-call readiness, managed activation, and final go-live.

Customer-facing state vocabulary should use plain labels such as Ready, Ready for testing, Processing, Waiting on customer, Waiting on CapriLinks, Waiting on carrier, In review, Live, and Action required.

Production outbound SMS remains fail-closed unless all of the following are true: the provider endpoint is active, the service and entitlement are active, consent permits the message, the application is in production outbound mode, and the specific client's A2P campaign is approved. Controlled testing uses a separate allowlist mode and endpoint capability. Queued messages may wait for carrier approval. Login and non-SMS voice/profile work do not depend on A2P: the current worktree separates customer login from the public-signup launch gate, and the signup gate is a launch-readiness control rather than an A2P switch.

CapriLinks is an ISV/SaaS platform. Each client business requires its own applicable A2P registration; a CapriLinks campaign cannot be reused across unrelated customers. Twilio ISV/account structure, client subaccounts or equivalent provider isolation, per-client campaign approval, number provisioning, credentials, public webhook deployment, and smoke testing remain external go-live gates. Telnyx exists as an additive SMS adapter but is not an automatic failover.

## 10. Onboarding, activation, and ownership

The canonical public journey is:

1. **Choose a Package** — review purpose, Workers, monthly price, activation fee, usage disclosure, limitations, and the per-location rule;
2. **Experience CapriLinks** — run a bounded business-context preview and confirm industry, channels, systems, location count, and package fit;
3. **Create Your Account** — create the login, select the location, review the order, and complete payment where self-serve is allowed;
4. **Complete Your Business Setup** — provide the Setup Brief and allow CapriLinks to configure the included Workers;
5. **Review and Test Your Workers** — review responsibilities, responses, escalation, and handoff behavior, run applicable scenarios, and complete internal verification;
6. **Approve Activation** — authorize the verified configuration for the selected location; and
7. **Go Live** — activate the verified Workers and unlock the operating portal.

The detailed internal workflow may contain more operational checkpoints, but public copy must preserve these seven stages and must not imply that payment itself activates a Worker.

Ownership labels are mandatory:

- **Your Step** — customer-provided information or action;
- **CapriLinks Review** — configuration, safety, entitlement, and quality review;
- **Carrier Processing** — A2P, number, routing, or provider approval outside CapriLinks' control; and
- **Shared Verification** — a live scenario requiring both the customer environment and CapriLinks evidence.

Managed activation remains authoritative. The application must not display a fake success, readiness score, import, call result, or provider approval.

The current-worktree dashboard, activation workspace, customer shell, billing page, launch confirmation, and Business AI Profile are package-aware and consume the location-scoped package/evidence foundation. One unambiguous pending setup subscription can supply package-specific preparation before activation without granting runtime access. Standard and Pro remain the only self-serve choices; query-string or forged Pro+ onboarding is redirected or rejected in favor of contact scoping. Customer login is independently configurable and is not disabled merely because public signup is closed or A2P is pending. Navigation hides higher-tier preparation: AI Receptionist is Pro/Pro+ only, manual Tasks and automated workflow preparation are Pro+ only, and unimplemented future product routes fail closed.

`202607130007_atomic_customer_onboarding.sql` makes the first customer workspace/profile draft one transaction. `complete_customer_onboarding_setup` takes a per-user transaction advisory lock, rejects an unconfirmed account or an existing active organization membership, validates Standard/Pro package fields and enumerated preferences, creates the organization, memberships, location, profile, revision, package-aware draft, audit event, and durable completion record together, and returns the same IDs on retry. The former multi-step `create_customer_foundation` browser entry point is service-role-only. The onboarding page redirects an account that already has a workspace instead of creating another. Self-serve category validation exists in both the server action and the database RPC and is intentionally limited to exactly **Restoration, HVAC, and Plumbing**; a forged Roofing, medical, legal, financial, or other category is rejected rather than silently converted into a launchable tenant. This is idempotent first-workspace creation, not proof that concurrent billing, provider provisioning, or the later activation journey is complete.

Profile approval starts managed preparation rather than runtime. The approved candidate is bound to one exact target subscription, and cumulative service rows are created in non-runtime `setup` status so operator/provider work can begin. Final activation alone rechecks payment/runtime eligibility, bounded grace, catalog/cumulative entitlement shape, exact route, evidence freshness, and candidate revision before advancing runtime. A currently live revision and service continue serving while a replacement candidate is prepared.

This is still an onboarding foundation rather than a completed first-success journey. An immediate isolated real voice test, automatically materialized call/lead/notification outcomes, a fully evidence-grounded readiness model, dynamic provider verification, and a Pro+ workflow sandbox remain unfinished. Managed activation stays authoritative.

## 11. Market order and compliance boundaries

The California-first expansion order is:

1. Restoration
2. HVAC
3. Plumbing
4. Electrical
5. Roofing
6. Pest control
7. Garage-door and appliance repair
8. Property management
9. Automotive service
10. General field-service businesses

The first internal templates and the current self-serve onboarding allowlist are exactly Restoration, HVAC, and Plumbing. The database—not only the dropdown—enforces that limit. Do not add hundreds of planning-map business types to signup. Electrical and later ordinary field-service categories require an intentional allowlist/template review, while healthcare, education, financial services, legal services, employment decisions, and government each require a separate compliance launch program before becoming selectable categories.

CapriLinks may handle communication, approved information, intake, organization, routing, scheduling support, approved system updates, and controlled workflows. The business remains responsible for professional advice, diagnosis, pricing commitments, eligibility and underwriting decisions, emergency decisions, legal/medical/financial conclusions, employment decisions, and final service delivery.

Apply this boundary in prompts, profile review, entitlements, vertical rules, escalation, human approval, audit logs, contracts, recording/transcription consent, retention, privacy operations, and incident response. California call recording/transcription and other state consent requirements need qualified legal review; the planning map is not a legal guarantee.

## 12. Internal human-controlled sales scope

The sales operating system remains internal and human-controlled:

- AI may assist with research, organization, drafting, fit scoring, reminders, CRM administration, and meeting preparation.
- Jacob owns discovery, demos, judgment, objections, package recommendations, negotiation, pricing exceptions, contract decisions, regulatory suitability, and closing.
- Early outreach requires human approval. Do not build an unsupervised AI SDR, mass generic outreach, invented personalization, autonomous negotiation, or promises of unapproved custom integrations.

HubSpot, Apollo, OpenAI or Claude, n8n, scheduling tools, and later Clay are candidate components, not approved dependencies. No dedicated sales-system integration exists in the current application, which is the correct state until selection, budget, data governance, and human-approval controls are authorized.

## 13. Brand and public experience

The visual implementation rules, official logo assignments, page hierarchy, tokens, responsive behavior, and visual QA requirements are locked in [CapriLinks Design Source of Truth - July 2026](./caprilinks-design-source-of-truth-2026-07.md). Product truth in this document remains authoritative for claims, package boundaries, entitlements, and operational readiness.

The public direction is premium and restrained: black or near-black surfaces, cream text, limited gold accent, structured cards, large confident typography, generous spacing, minimal gradients, and business-focused copy. The category remains managed AI Workers built around approved business context. The homepage now leads with the explicit product offer “AI Workers for customer calls, messages, and follow-through,” immediately defines the purchase as a location-specific AI Worker package for customer communication, and names the Standard, Pro, and Pro+ coverage differences above the fold. Claims must remain bounded by package, entitlement, scoping, and verified capability.

The current worktree adapts the standalone prototype into the existing Next.js site rather than copying it wholesale. The responsive homepage now leads with the AI Worker category and concrete customer-communication responsibilities, names the Call Intake Specialist and AI Receptionist before the abstract system architecture, includes an explicitly illustrative keyboard-operable package-depth experience, centralized catalog pricing, explicit boundaries, eligibility and system requirements, per-location and nonnumeric usage disclosures, the seven-stage approval journey, reduced-motion handling, and real route targets.

The supplied July 2026 CapriLinks identity board is the official design direction. Exact approved PNG renderers and the shared `BrandLogo` selector implement the primary, horizontal, and standalone assignments by page context. Earlier reconstructed SVG assets and the former `public/images/caprilinks-logo-mark.png` are archival and must not be used by active application surfaces.

## 14. Implementation ledger as of July 13, 2026

| Area | Current-worktree state | Production or external gate |
|---|---|---|
| Central package catalog and public package pages | Implemented in current worktree; Standard/Pro/Pro+ copy, roles, prices, Pro+ “From,” and CTA gates are centralized, and the final local application/build/E2E suite is green. | Merge/deploy review remains; runtime still follows database entitlements. |
| Homepage and public shell | Founder-approved AI Worker clarity revision implemented in current worktree with official logo assignments, explicit product-category hierarchy, named customer-communication Worker responsibilities, illustrative package-depth tabs, centralized commercial facts, explicit fit/boundary copy, seven-stage approval journey, responsive structure, real links, and accessible navigation. | Deployment review and dedicated external accessibility review remain gates. |
| Standard/Pro voice prompt boundary | Implemented in current worktree in the Vapi compiler, with one voice, no action tools, removal-only overrides, and a mandatory answer/message/lead/notification baseline that fails compilation if stripped. | Pilot flag, Vapi number, endpoint provisioning, credentials, hosted migration, and live payload verification remain open. |
| Fail-closed Vapi routing | Implemented in current worktree for explicit negatives and unknown failures before positive endpoint/tenant/location/entitlement/profile resolution; fallback is post-boundary only. | Validate the exact provider payload, signature, timing, failure telemetry, and hosted RPC with real signed traffic. |
| Standard missed-call transport | Existing Twilio signed webhook, missed-call persistence, notification, and optional consent-gated SMS queue. | Caller intake is not conversational and no durable lead is created. |
| Location-scoped subscription and billing authorization | Runtime and setup package resolution are separate; pending setup identity and `setup` service rows do not grant runtime. Exact target-subscription activation binding, bounded `past_due` deadlines, cumulative templates, additive Standard/Pro service resolution, existing-live reconciliation, legacy organization-scoped Pro+ fail-closed behavior, customer access, exact-location creation, and owner/admin commitment checks are implemented locally. | Enforce one active commercial subscription per location, migrate Pro+ to explicit per-location scope, regenerate/apply schema, and verify hosted data. |
| Phone setup foundation | Implemented in current worktree as versioned data, schema/RPC/RLS foundation, active-route uniqueness, customer selection and live-edit controls, configuration/evidence invalidation, exact-destination voice/activation/admin/dashboard integration, target subscription/revision evidence freshness, must-pass baseline evidence, type shapes, and capability-state helper. | Authoritative type regeneration, hosted apply, dynamic busy/unreachable/disclosure/transfer applicability, a full configuration fingerprint, provider catalog, and live evidence remain open. |
| A2P safety | Existing provider-neutral SMS path, disabled-by-default outbound policy, test allowlist, consent/STOP controls, and per-client approval model. | ISV/provider account structure, each client campaign, credentials, public deployment, and smoke testing remain open. |
| Package-aware onboarding and activation | Transactional/idempotent first-workspace setup, a three-category database allowlist, Standard/Pro self-serve boundaries, Pro+ contact gate, pending/setup identity without runtime authority, exact target-subscription binding, package-aware profile/navigation/billing/activation copy, Pro+-only task mutations, and exact evidence-based activation/admin readiness are implemented locally. | Immediate real voice test, complete outcome materialization, explainable customer readiness, hosted evidence, dedicated candidate-revision preview, and Pro+ sandbox remain open. |
| Active revision and AI-message authority | Approval leaves the live revision serving; voice, grounded answer retrieval, and outbound AI-message linkage follow the exact current/active revision. A database trigger rejects stale/forged AI message provenance and requires the active Pro service and entitlement. | Hosted migration proof and a safe operator-only candidate-preview path remain open. |
| Pro transfer and Vapi post-call processing | Not implemented; voice config deliberately avoids claiming these actions. | Requires executable, entitlement-checked tools and real event processing. |
| Stripe | Test-key-only lazy provider, stable plan-code mapping, required recurring/setup Price IDs, owner/admin begin and tenant-owned resume authorization, paid-only completion, retryable RPC failures, and limited state-aware retry handling exist; manual billing remains the safe fallback. | Not production-financially-safe: choose one financial authority; eliminate duplicate Stripe/internal clocks and invoices; verify Price economics; persist/idempotently reuse attempts and sessions; add a durable event ledger, transactional outbox, dunning dedupe, replay/reconciliation, and complete lifecycle proof before any live-key decision. |
| Pro+ runtime | Publicly scoped and contact-gated; higher-tier UI is hidden from Standard/Pro, task routes/actions/table mutations require the exact Pro+ entitlement, and entitlement overrides cannot add capabilities. | The task gate is only a boundary: legacy scope/entitlement shape, active workflow runtime, sandbox, integrations, approvals, and verification are not operational. |
| Vertical readiness | Internal guidance/pre-screen rules and the self-serve database allowlist are limited to Restoration, HVAC, and Plumbing. | Structured template confirmation UI and reviewed expansion/compliance programs for every later vertical remain open. |
| Sales operating system | No customer-facing or autonomous sales system added. | Entirely future/internal and subject to explicit tool, budget, privacy, and human-control approval. |

## 15. Deferred work and non-negotiable gates

The following must remain explicit until completed:

- durable lead creation from Standard conversational intake and Vapi post-call results;
- an executable, entitled Standard conversational call path after the business misses the call;
- real Pro transfer/handoff and scenario-specific routing;
- Vapi real-traffic verification, provider terms, number strategy, and production observability;
- generated Supabase type synchronization, clean migration-reset repair, and hosted schema-drift reconciliation;
- database enforcement of one active subscription per location and reconciliation of organization-scoped Pro+;
- Stripe production financial-authority design; elimination of duplicate Stripe/internal billing clocks and invoices; provider Price economics verification; persisted/idempotent Checkout attempts and session reuse; durable event ledger, transactional outbox, dunning deduplication, replay/reconciliation, full subscription/invoice/refund/dispute lifecycle, and hosted test-mode proof;
- full, reviewed, externally verified, versioned phone-provider instruction coverage;
- dynamic phone-evidence applicability for busy, unreachable, disclosure, and transfer; a canonical full-configuration evidence fingerprint; and live proof of every required scenario;
- automatic call outcome, lead, notification, and handoff materialization;
- immediate voice-first testing and a fully grounded readiness model;
- Teach Your AI draft/import confirmation and provenance UX, including a dedicated operator path to preview an approved candidate revision without changing the active runtime revision;
- operational Pro+ entitlements, per-location scope, sandbox, approval gates, and scoped integrations;
- provider account/isolation work and per-client A2P registration;
- delivery of professionally mastered source artwork if required for print or trademark production beyond the application SVG set;
- separate compliance programs for high-risk markets;
- legal/contract, recording-consent, privacy, retention, incident, and assurance work; and
- any internal sales stack or outreach automation.

The prioritized implementation sequence and acceptance criteria are maintained in [caprilinks-product-backlog-2026-07.md](./caprilinks-product-backlog-2026-07.md). Requirement-by-requirement gaps are maintained in [caprilinks-product-discrepancy-matrix-2026-07.md](./caprilinks-product-discrepancy-matrix-2026-07.md).

## 16. Change control

Changes to public pricing, package responsibilities, caller-facing roles, one-voice behavior, professional/commitment boundaries, self-serve eligibility, activation evidence, or high-risk market availability require an explicit product decision and corresponding updates to this document, the central presentation catalog, database entitlements, tests, operational runbooks, and customer terms where applicable. A public label or UI state must never be used to bypass runtime authorization, RLS, managed review, provider approval, or evidence-based activation.
