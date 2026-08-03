# CapriLinks Scope-Aware Reassessment of the Prior Due-Diligence Review

**Reassessment date:** July 21, 2026  
**Submitted scope:** Business Definition and Customer Journey only.  
**Explicitly future scope:** Product Architecture, Operating Model, package entitlement matrix, canonical state model, internal control plane, Website and Signup Architecture, and detailed Commercial/Billing Architecture.

For this reassessment, the high-level delivery, support, security, billing, and operational statements inside the submitted files are treated as **business promises and downstream design constraints**, not as the detailed Operating Model or implementation itself.

## Corrected executive conclusion

The prior review mixed three different questions:

1. Are the submitted Business Definition and Customer Journey documents internally coherent?
2. What must later architecture layers eventually specify to make their promises executable?
3. Has CapriLinks actually implemented and validated those promises?

Only the first question is a completeness test of the submitted files. The prior report was correct to identify downstream obligations, but it was too severe when it treated the absence of planned Product, Operating, Commercial, Website, and implementation artifacts as defects in the two layers supplied.

The corrected conclusion is:

- **The Business Definition is strong and substantially complete for its layer.** It clearly defines the initial market, buyers and users, core managed-service concept, per-location commercial model, packages, operating boundaries, delivery philosophy, and revenue logic.
- **The Customer Journey is unusually comprehensive for its layer.** It defines the full relationship from discovery through expansion, with strong trust, approval, testing, control, failure, and evidence principles.
- **A limited set of genuine contradictions and unresolved governing decisions remains in the submitted files.** These should be corrected now because later layers cannot safely decide them on their own.
- **Most of the prior technical, operational, website, metering, reliability, and scaling findings are valid handoff requirements—not current-layer deficiencies.**
- **Claims about actual margin, onboarding burden, scale breakpoints, customer readiness, conversion, retention, and defensibility are hypotheses.** They require repository evidence or pilot data.

The revised disposition is therefore **targeted current-file corrections, then proceed to the planned architecture layers**. The submitted files do not justify an investment decision by themselves, but neither should they receive a low investment-readiness score for artifacts that were never represented as submitted.

## Classification standard

- **A — Contradiction or defect within the submitted documents.** Two current statements conflict, a current term is undefined, or content is structurally misplaced.
- **B — Missing decision that should already exist in these layers.** A governing business or journey decision is necessary before a later layer can implement it without redefining the business.
- **C — Legitimate requirement for a future architecture layer.** The current documents properly create the obligation; the missing detail is not a present defect.
- **D — Implementation question that cannot be determined without reviewing the codebase.** The documents cannot establish whether the control already exists or works.
- **E — Operational hypothesis requiring real customer data.** The claim concerns effort, behavior, conversion, economics, failure rate, market response, or scaling and must be measured.

Each atomic finding receives one primary classification. Where the prior report combined a governing gap with a prediction, it is split—for example, the future requirement to define activation labor is **C**, while the prediction that Standard is unprofitable is **E**.

## Corrected scores for the submitted layers

| Submitted-layer dimension | Corrected score | Reason |
|---|---:|---|
| Business Definition clarity | **8.0/10** | The business, ICP, location model, managed-service concept, packages, boundaries, delivery philosophy, and revenue approach are clear. Deductions are limited to current ambiguities and contradictions. |
| Business Definition internal consistency | **7.5/10** | Strong overall, with focused issues around activation fee, absolute package promises, Pro/Pro+ scope, live-voice inclusion, shared definitions, and document precedence. |
| Customer Journey completeness | **8.0/10** | All major lifecycle stages, success conditions, failure paths, trust, testing, activation, operation, and expansion are addressed at an appropriate conceptual level. |
| Customer Journey internal logic | **7.5/10** | Deductions are limited to Trust/Experience terminology, high-intent route prerequisites, Expand routing, unmapped macro terminology, and actor-scope decisions. |
| Cross-document governance | **7.0/10** | Repetition and lack of explicit precedence create avoidable drift; the activation-fee conflict demonstrates the risk. |
| Overall quality of the submitted layers | **7.6/10** | Simple average of the five scoped dimensions above; a strong foundation requiring targeted correction, not wholesale redesign. |

The prior scores for Scalability, Operational Maturity, Website Architecture, Product Architecture, execution capability, and overall investment readiness should be treated as **not assessable from this submission**. They describe future diligence work, not completeness of the two supplied layers.

## Corrected disposition of the prior verdict

- **For the submitted files:** advance after targeted revisions.
- **For Product/Operating/Commercial/Website design:** proceed, carrying the requirements in this reassessment.
- **For implementation readiness:** undetermined until the repository and deployed environment are reviewed.
- **For scalable economics and market validation:** undetermined until pilot data exists.
- **For an investment decision:** request the missing architecture layers, repository evidence, and pilot evidence; do not interpret their absence here as a defect in Business Definition or Customer Journey.

# Master Reclassification of the Prior Findings

The prior report repeated several underlying issues in the integrity findings, journey table, scale analysis, operating review, risk register, and final verdict. The crosswalk below consolidates those repetitions into atomic findings. The coverage appendix maps every prior report section back to these classifications.

## A — Contradictions or defects within the submitted documents

These are the only findings that are unequivocally wrong inside the supplied files and should be corrected there.

| ID | Prior finding | Current-layer assessment | Why this belongs now |
|---|---|---|---|
| **A01** | Activation fee is presented differently across Architecture 05 and Choose | **Important contradiction.** Architecture 05 limits the explicit $99/$0 treatment to Standard and permits higher quoted activation for Pro/Pro+/complex scope; Choose presents $99 per location without the same qualification. | Both statements are current Business Definition/Journey customer commitments. A later billing layer may define mechanics but cannot choose which current promise is authoritative. |
| **A02** | Trust and Experience use inconsistent trust-exit terminology | **Important clarity defect, not a proven deadlock.** Experience correctly requires no unresolved **foundational** trust blocker, but Trust’s handoff says no unresolved **material** trust blocker. A capability concern may be material and still be exactly what Experience should resolve. | Narrow Trust’s exit wording so foundational prerequisites are distinguished from capability confidence. The prior Critical rating overstated the problem. |
| **A03** | Discover’s direct Experience/Choose routes do not fully reconcile later entry wording | **Important clarity defect, not proof of forced page traversal.** Discover already preserves Understand context and Trust access, showing that composition is intentional; Choose nevertheless says a meaningful Experience has occurred. | State globally that stages are logical outcomes that may be composed and satisfied inline, and say whether viewing packages may precede Experience. The prior Critical rating overstated the issue. |
| **A04** | Expand both performs and re-enters Choose/Hire | **Important journey defect.** Expand owns diagnosis, recommendation, decision summary, commercial acceptance, and payment logic, while also routing the same scope back through Choose and Hire. | Customer Journey must establish whether Expand replaces those stages for existing customers or creates artifacts those stages consume. Detailed object state can wait. |
| **A05** | Pro “handles estimates and appointments” while Pro+ owns scheduling and the customer retains final pricing | **Important package-scope contradiction.** | The Business Definition must distinguish request intake/clarification from quoting, calendar booking, rescheduling, confirmation, and coordination. The later entitlement matrix can then atomize the chosen boundary. |
| **A07** | “Capture every opportunity” / “Understand and route every opportunity” conflict with restrictions and no-guarantee rules | **Important promise contradiction.** | These are present business and customer-facing outcome claims. A later layer cannot make an absolute promise true across invalid contact data, consent limits, provider failure, customer non-response, or restricted service. |
| **A09** | Current implementation detail—“manual payment confirmation, current MVP”—appears in governing journey doctrine | **Minor structural defect.** | A target-state journey should not become stale when the implementation changes. Move current-state notes to an implementation plan or label them non-governing. |
| **A10** | Governing rules are repeated without an explicit precedence rule | **Important structural defect.** The files instruct later documents to reference governing decisions, yet package, activation, location, and commercial rules are restated. A01 demonstrates actual drift. | Add authoritative ownership and conflict precedence inside the submitted document set. Tooling may come later, but the governance rule belongs now. |

### Prior findings not retained as A defects

- **“One activation state” versus partial capability readiness:** reclassified as **C-P02**. The submitted layer can legitimately express one aggregate location activation while a future canonical state model defines component states.
- **“Explore” is undefined:** the prior wording was too strong. Architecture 03 defines Explore as a macro stage. The real issue is the missing macro-to-detailed journey mapping, classified **B01**.
- **“Location lacks any test”:** the prior wording was too strong. Architecture 05 already says separate branches, offices, franchises, or independently operated service areas normally become separate locations when rules, hours, staff, routing, numbers, integrations, reporting, or accountability differ. The remaining need is a unified governing definition, classified **B03**, and a future quoting decision tree, **C-C07**.
- **“Product decisions leak into the revenue branch”:** reclassified as **C-P07**. Architecture 05 labels the additional examples as potential add-ons only “when formally productized.” That is a valid future-product handoff, not a present sold entitlement.

## B — Missing decisions that should already exist in Business Definition or Customer Journey

These are not detailed Product or Operating specifications. They are decisions later layers need as inputs.

| ID | Prior finding | Decision required in the current files | What may wait |
|---|---|---|---|
| **B01** | Five-stage macro lifecycle and eleven-stage detailed journey are not explicitly related | Add a short authoritative mapping: Explore = Discover/Understand/Trust; Experience = Experience/Choose as applicable; Hire & Activate = Hire/Configure/Test/Activate; Operate & Verify = Operate; Improve & Expand = controlled change/Expand. State that stages are outcome gates, not necessarily separate pages or meetings. | CRM schema, state instances, transition events, and automation belong to the canonical state model and Product Architecture. |
| **B03** | “Location” is foundational but phrased differently across the files | Consolidate the existing BA05 criteria into one authoritative Business Definition of a separately governed/billed location and have other documents reference it. Clarify treatment of service areas, branches, brands, and shared numbers at the policy level. | Detailed quoting decision tree, database representation, and multi-location inheritance belong to Commercial and Product Architecture. |
| **B04** | “United States; California first” does not say whether initial eligibility is California-only | Decide whether non-California customers are unavailable, exception-reviewed, or generally eligible during the initial phase. | State-by-state readiness controls, tax, consent, contracting, and rollout procedures belong to Commercial/Compliance and the Operating Model. |
| **B05** | Customer readiness is both a prerequisite and something managed activation may help establish | State which readiness conditions are hard pre-Hire gates and which may be completed during paid activation. | Readiness scoring, assisted setup limits, reminders, and labor budgets belong to the Operating Model and Commercial policies. Whether the target market can meet the criteria is **E04**. |
| **B06** | Frontline employees are named as end users but their place in the journey is not declared | State whether the Customer Journey governs only the economic buyer/account administrator or also employee readiness/adoption. If a companion employee journey is planned, explicitly hand it off. | Training, enablement, role validation, adoption metrics, and support processes belong to the Operating Model. |
| **B07** | Homeowners/callers directly interact with CapriLinks but their journey ownership is not declared | State whether their external interaction journey is part of this layer or a required companion artifact. Preserve the current human-choice, consent, escalation, and safety principles. | Channel behavior, disclosure mechanics, accessibility, consent evidence, complaint handling, and privacy workflows belong to Product, Operating, Website, and compliance design. |
| **B08** | Commercial inclusion of live voice is not explicit | Decide whether purchasing Pro includes a live-voice entitlement subject to provider/consent/test readiness, or whether live voice is separately purchased. | Rates, provisioning, channel conditions, usage treatment, and runtime permissions belong to Commercial and Product Architecture. |
| **B09** | Responsibility-led packaging versus channel gating is not explicitly explained | State that the ladder is responsibility-led **with deliberate channel/tier boundaries**, if that is the intended business rule. | Exact channel permissions and attach rules belong to the entitlement matrix. |
| **B10** | The implementation burden is not a required pre-payment disclosure | Require Choose/Hire to present the then-approved setup responsibilities, material dependencies, and evidence-based effort/timing range before acceptance. Do not invent values now. | Forms, progressive disclosure, assistance limits, target clocks, and the actual ranges belong to Website/Signup, Operating, and pilot evidence. |

### Matters that do not require another current-layer decision

The following were previously described as missing Business Definition decisions but are already adequate at this abstraction level:

- The three packages are cumulative and responsibility-led.
- Standard excludes live AI reception.
- Customers retain pricing, professional, emergency, safety, and high-risk authority.
- One subscription/profile/activation boundary per governed location is an intentional model.
- Full production configuration follows purchase, and payment does not equal activation.
- Enterprise/custom is an exception path, not a fourth standardized package or a safety bypass.
- Conditional capability activation is intentional.

Their exact enforcement belongs downstream.

## C — Legitimate requirements for future architecture layers

These findings remain valid. They should become acceptance criteria for the named future layer, not deductions from the current layer’s completeness.

### Product Architecture, entitlement matrix, canonical state model, and control plane

| ID | Requirement carried forward | Prior findings covered |
|---|---|---|
| **C-P01** | Define the canonical entity/control dictionary for organization, account, location, order, subscription, package, add-on, Worker, capability, channel, integration, profile revision, interaction, lead, task, test, activation, case, incident, usage event, and invoice reference. | “No internal control plane,” fragmented records, ambiguous lifecycle objects. |
| **C-P02** | Define a composite state architecture separating commercial/order, payment, profile, configuration, test, activation, component readiness, service health, restriction, suspension, and offboarding. Derive an aggregate customer-visible location status without hiding partial availability. | Multiple state models; one activation state versus component states; Operate and Expand simultaneously. |
| **C-P03** | Define immutable profile revisions and the distinctions among draft, reviewed, approved candidate, tested, deployed, active production, superseded, and rolled back. | Profile approval/deployment/production authority. |
| **C-P04** | Define the system of record for each object/field plus event identity, idempotency, duplicate handling, correction precedence, retries, late events, reconciliation, and audit linkage. | Lead/CRM overlap; distributed actions; provider/customer record conflicts. |
| **C-P05** | Implement the authoritative package → Worker → responsibility → action → channel → integration → dependency → usage-unit entitlement model and runtime enforcement. | No entitlement graph; Standard/Pro behavioral details; higher-tier permissions. |
| **C-P06** | Atomize the high-level package boundaries after A05/B08/B09 are resolved: initial response versus ongoing follow-up, intake versus qualification, handoff versus dispatch, CapriLinks lead record versus CRM write, request handling versus calendar action, and customer pricing authority. | All Part 3 overlap findings. |
| **C-P07** | Define permitted add-ons and require formal productization before sale; prevent an add-on from silently granting an unapproved higher-tier core responsibility. | Add-ons bypassing the ladder; potential reporting/support/migration/workflow items; Pro+/enterprise envelope. |
| **C-P08** | Define channel/integration readiness, provisioned/conditional/restricted states, permissions, dependency gates, and the relationship between commercial entitlement and technical activation. | Live voice, SMS, scheduling, CRM, conditional capability, current capability catalog. |
| **C-P09** | Define customer control semantics and authorization for approve, change, pause, restrict, disable, stop, override, and rollback—including which are immediate versus support-mediated. | “Business stays in control”; pause/restrict/change/stop ambiguity. |
| **C-P10** | Define exact test binding, automated scenario execution, evidence storage, affected-dependency analysis, invalidation, fleet regression, canaries, staged release, and rollback. | Unbounded testing/retest; shared-change fleet risk; exact tested revision promise. |
| **C-P11** | Define tenant/location isolation, roles, access, audit events, quotas, concurrency, spend limits, backpressure, bulkheads, and runaway-workflow controls. | Location isolation, noisy-neighbor, authorization, scaling technical risk. |
| **C-P12** | Define provider adapters, webhook recovery, retries, circuit breaking, fallback, portability, and provider-state visibility. | Provider abstraction, provider outage, continuity, recovery. |
| **C-P13** | Define trace/observability data, recordings/transcripts/prompts/tool events, redaction, retention tiers, archive, search, legal hold, deletion, and cost controls. | Evidence estate, privacy/cost risk, traceability promise. |
| **C-P14** | Define multi-location templates, inherited fields, local overlays, parent-change propagation, bulk rollout, wave limits, and proof requirements. | Multi-location reuse and enterprise rollout concerns. |
| **C-P15** | Define the external caller/homeowner interaction contract: identity/disclosure, consent, recording/transcription, human request, opt-out, accessibility, complaint, privacy, and safe fallback behavior. | Customer’s customer journey. |
| **C-P16** | Define backup, restore, queue replay, regional/platform failure, disaster recovery, and data recovery architecture. | Disaster-recovery and platform-continuity findings. |
| **C-P17** | Define suspension/offboarding automation for access, numbers, credentials, webhooks, integrations, data, providers, exports, deletion, and evidence. | Orphan assets and offboarding scale risk. |
| **C-P18** | Define the customer/admin surfaces needed to make state, actions, exceptions, usage, billing references, support, and controls authoritative and comprehensible. | Implied portal/control-plane scope. |

### Operating Model

| ID | Requirement carried forward | Prior findings covered |
|---|---|---|
| **C-O01** | Define capacity units, work forecasts, package/location labor budgets, queue limits, admission control, concurrency, staffing ratios, and hiring triggers. | “Capacity before sales,” linear delivery risk, founder-led pilot concern. |
| **C-O02** | Define package-proportionate onboarding: evidence minimums, assistance boundary, customer and CapriLinks responsibilities, reminders, target clocks, readiness review, and credential/dependency handling. | Fourteen-domain setup, onboarding effort, ICP readiness execution. |
| **C-O03** | Define activation roles, launch-calendar capacity, non-overridable gates, independent approval conditions, restricted launch, first-live method, low-volume verification, finite Launch Watch exit, rollback, and handoff. | Activation bottleneck, first-live ambiguity, indefinite Launch Watch. |
| **C-O04** | Define support routes, coverage hours, severity, acknowledgement/update/restoration objectives, escalation timers, closure/reopen, case ownership, entitlement handoff, and surge staffing. | Support is included but not operationally defined. |
| **C-O05** | Define incident on-call, backup authority, detection, containment, communication cadence, RTO/RPO, problem management, postmortem/corrective-action deadlines, and exercises. | Incident and disaster-operating findings. |
| **C-O06** | Define QA sampling, scoring rubric, acceptance thresholds, reviewer calibration/certification, defect aging, risk-based review, and incident-to-test closure. | QA consistency and human-review scaling findings. |
| **C-O07** | Define provider selection, SLAs, escalation, quotas/balances, concentration limits, capacity forecasts, contract accountability, continuity exercises, and replacement objectives. | Provider-management and correlated-outage findings. |
| **C-O08** | Define RACI, separation of duties, delegated/backup authority, exception approvals, non-overridable rules, role competency, training, and continuity beyond the founder. | Founder bottleneck/override/absence risks. |
| **C-O09** | Define knowledge ownership, source recertification, expiry, seasonal review, stale-source restriction, runbook lifecycle, template governance, and incident-to-knowledge closure. | Knowledge freshness and founder-memory concerns. |
| **C-O10** | Define customer health, frontline adoption/readiness, handoff acceptance, review cadence, renewal ownership, intervention, churn classification, and expansion readiness. | Employee adoption, customer success, value cadence. Targets initially depend on E data. |
| **C-O11** | Define customer/provider blocker aging, reminders, stale-case disposition, pause, closure, re-entry, and work-in-progress ownership. | Open Configure/Test/support/expansion work. |
| **C-O12** | Define suspension and offboarding sequence, deadlines, retries, evidence, export, number/credential disposition, provider cleanup, and final ownership. | Offboarding checklist without orchestration. |
| **C-O13** | Define security/privacy operations: access review, joiner/mover/leaver, vendor review, vulnerability handling, incident/breach response, data-request execution, and control evidence. | Security/compliance program findings. |
| **C-O14** | Define the demo service operation: qualification, reusable versus tailored demo, ownership, response target, scheduling, rescheduling/no-show, data rules, and handoff. | Tailored demo logistics and labor. |
| **C-O15** | Define controlled-change intake, impact assessment, approvals, scheduling, customer communication, regression, release, monitoring, and closure. | Ongoing change and fleet-change operating findings. |

### Commercial and Billing Architecture

| ID | Requirement carried forward | Prior findings covered |
|---|---|---|
| **C-C01** | Publish exact included usage categories, units, quantities, rate schedule, provider pass-through treatment, taxes/surcharges, and customer-visible examples. | Missing usage schedule; heterogeneous “billable unit.” |
| **C-C02** | Define the permitted billing-commencement choices or one governing default, and require the executed order to record it. | Billing commencement. The current journey already requires disclosure; this is not a present contradiction. |
| **C-C03** | After A01 is reconciled, define activation fees by package, complexity, additional location, reactivation, rebuild, migration, and promotion. | Activation-fee schedule. |
| **C-C04** | Define treatment for customer-caused, CapriLinks-caused, provider-caused, compliance-caused, and technical infeasibility or delay: rescope, restricted delivery, billing pause, credit, refund, cancellation, and termination. | Paid-before-full-feasibility concerns. |
| **C-C05** | Define proration and credits for partial activation, restriction, degradation, suspension, staged rollout, and unavailable purchased capability. | Active-restricted billing and customer-treatment findings. |
| **C-C06** | Define base support entitlement, premium support if approved, included controlled-change allowance, fair-use/labor limits, and the boundary between support, configuration, consulting, and separately priced work. | Unbounded managed labor and support ambiguity. |
| **C-C07** | Turn the B03 location definition into a quoting decision tree for service areas, branches, brands, departments, numbers, centralized dispatch, franchises, and consolidated billing. | Location pricing concerns. |
| **C-C08** | Define add-on eligibility, Pro+ standard envelope, enterprise/custom triggers, minimums, maintenance treatment, and deviation economics. | Add-on bypass and Pro+/enterprise overlap. |
| **C-C09** | Define metering/rating semantics: event identity, deduplication, rounding, time zone, cutoff, late events, corrections, invoice close, provider reconciliation, disputes, and audit evidence. | Billing accuracy/reproducibility findings. |
| **C-C10** | Define dunning, renewal, downgrade, suspension, restoration, cancellation, final usage, refunds/credits, and offboarding financial treatment. | Billing/service-state and exit findings. |
| **C-C11** | Establish target contribution/gross-margin rules, exception authority, activation recovery, and thresholds for repricing, narrowing, automating, or declining scope. | Economic-control requirements. Actual values must be validated under E01/E02. |

### Website and Signup Architecture

| ID | Requirement carried forward | Prior findings covered |
|---|---|---|
| **C-W01** | Define a canonical sitemap, page-to-customer-question map, primary/secondary navigation, authenticated boundary, page owner, and canonical source. | “No sitemap/page-to-stage matrix.” |
| **C-W02** | Compose the Trust requirements into a governed public route covering identity, accountability, maturity labels, controls, limitations, security/privacy, provider accountability, reliability/support, and commercial honesty. | “No canonical Trust route.” |
| **C-W03** | Define the package/pricing presentation from the approved entitlement and commercial sources, including location, activation, usage, support, conditional capabilities, exclusions, and Pro+ scope. | Pricing page cannot yet answer purchase decision. |
| **C-W04** | Define a current capability/channel/integration catalog with live, conditional, custom, planned, restricted, and unavailable labels plus owner/review date. | No current capability/integration source. |
| **C-W05** | Define the demo request flow: minimal intake, acknowledgment, expected response, scheduling, ownership, rescheduling/no-show, status, and data handling. | Demo conversion stops at request. |
| **C-W06** | Define the public-to-authenticated transition, identity creation, prospect-context carryover, organization/location attachment, authorization, recovery, and duplicate/merge behavior. | Prospect record and public/auth continuity. |
| **C-W07** | Place privacy, tracking, communications consent, recording/transcription, terms, data terms, provider/subprocessor, cancellation, refund, and data-request notices before the relevant collection or commitment. | Legal/privacy content placement. |
| **C-W08** | Define a claim/evidence publishing lifecycle with evidence, maturity, owner, page, effective/review date, expiry, and withdrawal. | Stale claims and trust evidence floor. |
| **C-W09** | Establish accessibility requirements for public pages, signup/payment, Setup Brief, activation workspace, portal, transcripts/recordings, support, and human alternatives. | Accessibility finding. |
| **C-W10** | Provide reachable support, general inquiry, security/privacy reporting, and non-customer routes without requiring an active account. | External reporting and non-customer inquiry findings. |
| **C-W11** | Define signup/order authority, accepted documents, payment status, post-payment orientation, recovery, and handoff into Configure. | Hire implementation and transaction continuity. |
| **C-W12** | Implement the journey as composable customer questions and outcomes rather than eleven mandatory top-level pages or meetings. | Prior “over-prescriptive eleven-stage funnel” concern. Actual conversion effect is E05. |
| **C-W13** | Present the approved setup responsibilities, dependencies, evidence-based effort/timing range, activation status, and post-payment remedies at the correct decision moments. | Invisible setup burden and trust moments. |

## D — Implementation questions requiring repository review

No repository or deployed environment was reviewed in the original due diligence. The following must be asked as questions. They must not be stated as implementation defects based on the submitted documents.

| ID | Repository / infrastructure question | Prior conclusion that must be withheld |
|---|---|---|
| **D01** | What canonical entities and transition models already exist for account, organization, location, order, subscription, profile revision, configuration, test, activation, capability, service health, billing, and expansion/change? | “The company has no canonical state model.” |
| **D02** | Are package and add-on entitlements enforced at every runtime action boundary, or are they only sales/configuration metadata? | “Entitlement leakage will occur.” |
| **D03** | Can a location remain active while individual capabilities/channels are pending, restricted, degraded, or disabled, and is the aggregate status derived consistently? | “A component failure will incorrectly disable or misrepresent a location.” |
| **D04** | Are profile/configuration revisions immutable, approval- and test-bound, attributable, safely deployed, traceable to every interaction, and reversible? | “The wrong revision will launch.” |
| **D05** | Which system is authoritative for customer, location, lead, appointment, task, CRM state, subscription, payment, usage, invoice, and service state? Are writes, retries, webhooks, notifications, and corrections idempotent and reconciled? | “Duplicate or conflicting records are inevitable.” |
| **D06** | Are scenarios automated and reproducible? Is evidence tied to the exact revision? Do dependency impact, invalidation, regression, canary, release, and rollback controls exist? | “Fleet regression cannot be controlled.” |
| **D07** | Are tenant/location isolation, role checks, per-tenant concurrency, rate limits, spend limits, backpressure, bulkheads, and runaway-action stops implemented and tested? | “Noisy neighbors will affect other customers.” |
| **D08** | What provider adapters, retries, webhooks, fallback, circuit breakers, portability, balances/quotas, and failover paths exist, and have they been exercised? | “Provider continuity is only aspirational.” |
| **D09** | Is usage captured through a reproducible event ledger and reconciled with provider evidence, rating, invoice items, corrections, and customer-visible totals? | “Billing cannot close accurately.” |
| **D10** | Is ordinary payment confirmation automated? Is manual confirmation limited to the documented exception/offline path? What reconciliation and dual-control safeguards exist? | “Payment is generally manual and unscalable.” |
| **D11** | How are recordings, transcripts, prompts, tool traces, test evidence, and provider events redacted, retained, searched, archived, placed on hold, exported, and deleted? | “The evidence estate is already unmanaged.” |
| **D12** | Are identity, access, audit, consent evidence, opt-out/suppression, recording disclosure, data isolation, key/secret handling, and security incident controls implemented and tested? | “Security/compliance controls do not exist.” |
| **D13** | Are backups, restore verification, queue replay, dead-letter recovery, regional/platform failure handling, RTO/RPO, and disaster exercises implemented? | “Disaster recovery will fail.” |
| **D14** | Do alerting, case/incident correlation, customer notices, audit logs, provider status, service status, and operational dashboards use authoritative production data? | “The control plane is absent.” |
| **D15** | What public website, signup/payment, activation workspace, operating portal, support route, and customer controls actually exist? Are they accessible and consistent with the journey? | Any assertion that the current website or signup implementation is missing or defective. |
| **D16** | Can multi-location inheritance, local override, bulk change, controlled rollout, suspension, export, deletion, provider cleanup, and offboarding be executed safely? | “Multi-location and offboarding cannot scale.” |
| **D17** | Which Workers, channels, integrations, provider paths, reports, and workflows are implemented, production-ready, conditional, simulated, or planned? What proof exists? | Any assertion that current capability/integration claims are accurate or inaccurate. |
| **D18** | Does pre-account context persist with appropriate consent and identity resolution, and can an operating account run a separate expansion/change journey without corrupting account state? | “Customers will necessarily repeat information” or “Operate and Expand cannot coexist.” |

## E — Operational hypotheses requiring pilot or real customer data

These are diligence hypotheses, not defects. The earlier probability labels—such as “high,” “almost certain by 100,” and “unworkable at 1,000”—should be withdrawn until measured.

| ID | Hypothesis to test | Evidence required |
|---|---|---|
| **E01** | Standard, Pro, or Pro+ may be unprofitable because managed labor exceeds price. | Activation hours, recurring human minutes, provider cost, payment cost, incident/support/QA burden, collected revenue, credits, churn, and gross margin by package/location. |
| **E02** | Free or $99 Standard activation may not recover enough launch cost. | Actual activation work, rework, customer assistance, provider charges, and conversion/retention lift from the promotion. |
| **E03** | Operations may break near 100 locations, become unworkable near 1,000, and be unsupported at 10,000. | Workload, queue, staffing, automation, incident, provider, database, event, and load-test data at increasing location/interaction volumes. Exact breakpoints cannot come from prose. |
| **E04** | High-pain SMBs may lack the authoritative rules and owners required to qualify. | Fit rate, readiness failure reason, time to resolve, assisted-consulting minutes, not-fit rate, activation rate, and vertical cohort differences. |
| **E05** | Eleven logical stages may feel like eleven customer hurdles. | Actual visible step count, funnel progression, abandonment, time in stage, repetition, customer interviews, and route-specific conversion after Website/Signup design exists. |
| **E06** | Tailored demonstrations may be too labor-intensive or slow. | Request volume, preparation/delivery minutes, scheduling delay, no-show rate, reusable-template rate, conversion, and sales value. |
| **E07** | Setup may be disproportionate for $399/$599 SMB customers. | Customer hours, elapsed time, form completion, corrections, assistance, post-payment cancellation, satisfaction, and package-specific completion rate. |
| **E08** | Configure/Test blockers and first-live requirements may leave customers inactive too long. | Blocker frequency/cause/duration, rework, restricted launch rate, Launch Watch duration, low-volume incidence, first-live success, refunds, and churn. |
| **E09** | Support, QA, incident, change, and customer-success load may grow too quickly. | Tickets/interactions per location, severity mix, handling time, QA samples, defects, changes, reviews, staffing, and cohort trend. |
| **E10** | A provider incident may create a correlated surge beyond fallback capacity. | Provider incident frequency, affected locations/interactions, failover success, manual recovery minutes, customer communications, restoration, and loss. |
| **E11** | Included usage or provider repricing may destroy margin or create overage disputes. | Usage distributions by unit/package, provider invoices, rate changes, high-volume tails, overage frequency, customer disputes, credits, and contribution margin. |
| **E12** | Recordings/traces/evidence may become a material storage, search, privacy, or support cost. | Events and bytes per interaction, retention volume, query frequency/latency, review labor, deletion requests, security events, and storage/processing cost. |
| **E13** | Customer staff may fail to accept handoffs or act on tasks even when CapriLinks performs correctly. | Handoff acceptance/time-to-owner, unanswered alerts, downstream completion, employee adoption, hours/coverage, and lost-opportunity reasons. |
| **E14** | CapriLinks may prove activity without proving customer value, weakening renewal and expansion. | Pre/post baselines, capture and completion outcomes, customer-defined success, retention, expansion, churn reasons, willingness to pay, and review feedback. |
| **E15** | Per-location pricing may create disputes for mobile, centralized-dispatch, franchise, or multi-brand businesses. | Quote objections, sales exceptions, win/loss, location configurations, support burden, margin, and renewal by organizational form. |
| **E16** | Three launch verticals may dilute depth, or restoration urgency may conflict with the safety boundary. | Template reuse, exception/defect rate, activation time, conversion, not-fit reasons, emergency-language frequency, escalation quality, and outcomes by vertical. |
| **E17** | Enterprise/custom work may become disproportionate and fragment delivery. | Custom request frequency, revenue, delivery/maintenance hours, code/config divergence, provider/integration count, margin, and conversion to standardized scope. |
| **E18** | A new-company trust deficit may materially suppress conversion. | Trust concerns, evidence viewed, demo requests, sales objections, funnel drop-off, security questionnaires, time-to-close, and win/loss interviews. |
| **E19** | Incumbent feature overlap may materially weaken differentiation and win rate. | Competitive win/loss, reasons, integration objections, switching behavior, activation time, outcome evidence, and retention. Official competitor pages prove overlap, not CapriLinks’ inability to win. |
| **E20** | The $200 Standard→Pro increment may be underpriced or the $900+ Pro→Pro+ increment may feel punitive. | Provider/labor cost, conversion, attach/upgrade/downgrade behavior, willingness to pay, discounts, churn, and gross margin. |
| **E21** | Founder approval and expertise may become a throughput or continuity bottleneck. | Decision volume, wait time, override frequency, delegated decisions, incidents, absence tests, employee competency, and queue aging. |
| **E22** | Multi-location delivery may remain nearly linear despite templates and overlays. | First-location versus incremental-location labor, inherited-data accuracy, local-delta rate, test reuse, rollout defects, support load, and portfolio margin. |

# Current Promises That Depend on Later Layers

The submitted files may define intended responsibilities before implementation exists. However, public or contractual present-tense claims must not imply proven delivery until the named downstream layer and evidence exist.

| Current promise or commitment | Downstream layer that must resolve it | Responsible claim condition |
|---|---|---|
| Standard captures; Pro understands/routes; Pro+ coordinates | Product Architecture + entitlement matrix | Every included/excluded action, channel, integration, and dependency is authoritative and enforced. A05/A07/B08/B09 must first be corrected. |
| Workers operate only within purchased and approved authority | Entitlement matrix + control plane + repository verification | Runtime checks exist at the action boundary, not only in UI or employee procedure. |
| Live voice is available under Pro | B08 current decision + Product + Commercial + Operating | Commercial inclusion, usage, provider/consent readiness, testing, activation, fallback, and support are all explicit. |
| The customer approves, sees, changes, pauses, restricts, or stops behavior | Product state/permissions + control plane + Operating Model | Authorized controls have defined scope, response time, safe state, audit record, and support fallback. |
| One location is isolated in profile, subscription, activation, usage, and service | B03 + Product/state/control plane + repository evidence | Tenant/location boundaries and multi-location inheritance are implemented and tested consistently with the commercial definition. |
| The exact tested revision is launched and traceable | Product revision/state/test architecture + Operating release model | Immutable revision identity, evidence binding, deployment authorization, trace linkage, and rollback work in production. |
| Managed setup, proof testing, and controlled activation are included | Operating Model + Product tooling + Commercial boundaries + pilot data | Package-specific responsibilities, effort, timing, capacity, exception policy, and evidence are defined and economically supportable. |
| Ongoing monitoring and support are included | Operating Model + Commercial support entitlement + tooling | Coverage, severity, service objectives, ownership, staffing, escalation, and customer channels are approved and operating. |
| Human handoff is safe, visible, and owned | Product routing/fallback + Operating Model + customer responsibility terms | Destination readiness, response obligation, failure path, alerting, acceptance, escalation, and measurement exist. |
| Provider failures are contained and CapriLinks remains accountable | Product reliability + provider Operating Model + contracts + exercises | Monitoring, quotas, fallback/failover, escalation, customer communication, recovery, and evidence have been tested. |
| Usage is understandable, measurable, and billed without surprise | Commercial schedule + Product metering + repository reconciliation | Units, allowances, rates, event identity, correction, invoice evidence, and customer visibility reconcile to providers. |
| Data is isolated, access-controlled, retained, exported, and deleted appropriately | Product/security architecture + Operating/compliance model + Website notices | Data maps, roles, access, consent, retention, provider obligations, requests, deletion verification, and incident controls exist. |
| Voice/SMS/recording/AI behavior follows consent and jurisdictional limits | Product enforcement + Operating/compliance matrices + Website/Signup notices | The channel/purpose/jurisdiction rules are approved by counsel, captured as evidence, and enforced at runtime. |
| Customers see accurate active, pending, restricted, degraded, and billing status | Canonical state model + control plane + portal implementation | Displayed state is derived from authoritative production/commercial data and reconciled after failure. |
| Controlled changes are safely retested and released | Product dependency/regression architecture + Operating change model | Impact analysis, invalidation, evidence, canary, approval, release, monitoring, and rollback are repeatable. |
| Expansion occurs only from healthy, proven value | Operating Model + outcome data + pilot evidence | Health, baseline, outcome, adoption, readiness, review cadence, and incremental economics are defined and measured. |
| Suspension/offboarding is controlled and complete | Product orchestration + Operating Model + Commercial closure | Service, access, numbers, providers, billing, export, retention/deletion, and evidence close in a governed sequence. |
| “Every opportunity” is captured or understood/routed | **Must be corrected in the current files** | A later layer cannot cure this absolute. It needs a bounded definition or non-absolute outcome claim before external use. |

If a later architecture cannot make one of these promises reliable or economic, it must return the conflict to Business Definition for a deliberate scope change. A later layer may not silently reinterpret the promise.

# Findings That Must Be Fixed in the Current Files

This is the complete current-file correction set after scope adjustment.

1. **Reconcile activation-fee language (A01).** Choose and Architecture 05 must communicate the same package-qualified rule.
2. **Repair Trust’s exit wording (A02).** Use “foundational” blockers for Experience entry and distinguish capability proof that Experience may resolve.
3. **Declare journey composition explicitly (A03/B01).** The numbered stages are logical outcome gates, not mandatory pages, meetings, or strictly sequential visits; reconcile the direct Choose path with its Experience prerequisite.
4. **Choose one Expand commercial path (A04).** Decide whether Expand subsumes Choose/Hire for existing customers or creates an expansion decision/order that those stages consume.
5. **Clarify Pro estimate/appointment meaning (A05).** Separate request intake/qualification/routing from customer pricing authority and Pro+ calendar actions.
6. **Decide live-voice inclusion (B08).** State whether Pro includes the entitlement subject to readiness or whether voice is separately purchased.
7. **Correct or rigorously bound the two “every opportunity” promises (A07).** They cannot conflict with the explicit no-guarantee, restriction, provider, consent, and customer-dependency rules.
8. **Remove or relabel current-MVP implementation detail (A09).** Keep the governing journey target-state.
9. **Add document authority and precedence (A10).** Each governing decision should have one owning source and a rule for resolving conflict.
10. **Map macro lifecycle terms to detailed journey terms (B01).** This also resolves the apparent Explore terminology issue.
11. **Consolidate the existing location criteria (B03).** Use one referenced definition across Business Definition and Journey.
12. **Clarify “California first” (B04).** State whether it is an eligibility boundary or rollout priority.
13. **Separate hard readiness gates from paid-activation work (B05).** A later Operating Model may score and execute them, but the business must decide which category each governing condition belongs to.
14. **Declare employee journey ownership (B06).** State whether this journey includes frontline adoption or requires a companion employee journey.
15. **Declare caller/homeowner journey ownership (B07).** State which future artifact governs the person directly interacting with CapriLinks.
16. **Explain responsibility-led packages with channel boundaries (B09).** Avoid implying the package recommendation ignores channels when voice is tier-gated.
17. **Require pre-payment disclosure of approved setup burden (B10).** The current layer should require the disclosure; future layers and pilot evidence supply the values.

These are focused corrections. They do not justify rewriting the business or restructuring all sixteen documents.

# Requirements That Should Be Carried Into Product Architecture

The full Product handoff is **C-P01 through C-P18**. The highest-order dependencies are:

1. Canonical entities and object ownership (**C-P01/C-P04**).
2. Composite state and transition model, including aggregate versus component state (**C-P02**).
3. Profile revision, approval, test, deployment, trace, and rollback lifecycle (**C-P03**).
4. Package/action/channel/integration/add-on entitlement enforcement (**C-P05–C-P08**).
5. Customer control and authorization semantics (**C-P09**).
6. Exact-revision testing, impact analysis, fleet regression, canaries, and rollback (**C-P10**).
7. Tenant/location isolation, roles, quotas, concurrency, budgets, and safe-stop controls (**C-P11**).
8. Provider adapter, recovery, fallback, and portability behavior (**C-P12**).
9. Observability and the evidence-data lifecycle (**C-P13**).
10. Multi-location inheritance, overlays, and controlled bulk operations (**C-P14**).
11. Caller/homeowner interaction contract (**C-P15**).
12. Backup/disaster recovery, offboarding orchestration, and authoritative customer/admin surfaces (**C-P16–C-P18**).

The Product Architecture should treat the present Business Definition and Customer Journey as inputs. If an action cannot be implemented safely or economically, Product must raise a formal business-definition conflict rather than quietly narrowing behavior.

# Requirements That Should Be Carried Into the Operating Model

The full Operating handoff is **C-O01 through C-O15**:

1. Capacity, labor, queue, admission, staffing, and hiring model.
2. Package-proportionate onboarding and readiness operations.
3. Activation authority, first-live verification, finite Launch Watch, and handoff.
4. Support channels, coverage, severity, service objectives, escalation, and surge model.
5. Incident/on-call, customer communication, recovery, problem management, and exercises.
6. QA sampling, scoring, calibration, acceptance, and defect governance.
7. Provider SLA, quota, concentration, escalation, continuity, and replacement management.
8. RACI, backup authority, segregation, exceptions, competency, and founder continuity.
9. Knowledge/source recertification, runbooks, templates, and learning closure.
10. Employee adoption, customer health, handoff acceptance, value review, renewal, and expansion readiness.
11. Blocker aging, reminders, pause/closure, and re-entry.
12. Suspension/offboarding sequencing and verification.
13. Security/privacy operations and vendor governance.
14. Demo qualification, scheduling, delivery ownership, and data handling.
15. Controlled-change intake through release and closure.

The Operating Model supplies mechanisms and service clocks. Actual thresholds and staffing ratios must begin as controlled assumptions and then be revised from **E** evidence.

# Requirements That Should Be Carried Into Commercial/Billing Architecture

The full Commercial handoff is **C-C01 through C-C11**:

1. Exact allowance units, quantities, rates, examples, provider pass-throughs, taxes, and surcharges.
2. Billing commencement and accepted-order treatment.
3. Package/complexity activation-fee schedule after A01 is corrected.
4. Delay/infeasibility outcomes by responsible party.
5. Partial activation, restriction, suspension, degradation, proration, and credit treatment.
6. Support and controlled-change entitlements; consulting/custom-labor boundary.
7. Location quoting decision tree derived from B03.
8. Add-on, Pro+ standard envelope, and enterprise/custom rules.
9. Metering, rating, correction, reconciliation, invoice close, dispute, and audit evidence.
10. Dunning, renewal, downgrade, restoration, cancellation, refund, and final-close rules.
11. Margin/contribution targets, exception authority, and reprice/narrow/decline triggers.

This layer must be approved before taking payment. The current Customer Journey is correct to require order-specific disclosure; it is not required to contain the whole price schedule itself.

# Requirements That Should Be Carried Into Website and Signup Architecture

The full Website/Signup handoff is **C-W01 through C-W13**:

1. Canonical sitemap, navigation, page ownership, authenticated boundary, and customer-question map.
2. Trust route and evidence presentation.
3. Package/pricing page driven by approved entitlement and commercial sources.
4. Current capability/channel/integration catalog and maturity labels.
5. Demo request and scheduling flow.
6. Prospect context, identity, organization/location attachment, merge/recovery, and public-to-authenticated continuity.
7. Legal/privacy/consent/cancellation/refund/data notices at the correct event.
8. Claim/evidence publishing lifecycle.
9. Accessibility requirements.
10. Support, general inquiry, and security/privacy reporting routes.
11. Order authority, agreements, payment state, recovery, confirmation, and Configure handoff.
12. A composable implementation of journey outcomes—not eleven mandatory pages.
13. Pre-payment presentation of setup responsibilities, dependencies, evidence-based timing/effort, activation state, and failure remedies.

The prior website findings are therefore a design brief for this future layer, not evidence that the submitted Customer Journey is incomplete.

# Questions That Require Repository Review

The complete repository checklist is **D01 through D18**. It covers:

- Entity/state implementation and aggregate/component status.
- Runtime entitlement enforcement.
- Revision integrity and deployed-version traceability.
- Systems of record, idempotency, retries, reconciliation, and distributed actions.
- Automated testing, dependency impact, canaries, releases, and rollback.
- Tenant isolation, authorization, capacity controls, and safe stops.
- Provider adapters, failover, webhook/queue recovery, and portability.
- Usage ledger, rating, provider reconciliation, invoice linkage, and payment automation.
- Evidence retention/redaction/search/deletion and security/privacy controls.
- Backup/restore, disaster recovery, observability, incident tooling, and audit logs.
- Current public website, signup, portal, customer controls, accessibility, and authoritative status.
- Multi-location, expansion, suspension, offboarding, and actual implemented capability/integration maturity.

Until that review occurs, none of these may be described as implemented defects or accomplishments.

# Questions That Cannot Be Answered Until Pilot Data Exists

The complete empirical checklist is **E01 through E22**. The decisive questions are:

1. What are activation and recurring human minutes, provider cost, support/QA/incident burden, and gross margin by package?
2. Does the activation promotion improve conversion/retention enough to justify its cost?
3. At what measured volume does each queue, provider, system, or role actually saturate?
4. What percentage of the target ICP meets the readiness requirements without consulting?
5. How many visible steps does the implemented journey create, and where do customers abandon?
6. What does a tailored demo cost and how much does it improve conversion?
7. How much customer effort and elapsed time does setup require by package?
8. How often do configuration, test, provider, consent, or first-live blockers delay activation?
9. What support, QA, incident, change, and success load does each active location create?
10. How frequent and correlated are provider failures, and how much fallback labor is required?
11. What are the usage/cost distributions and overage-dispute rates?
12. What does the evidence estate cost and how often is it operationally valuable?
13. Do customer employees accept handoffs and complete downstream work?
14. Which measurable outcomes drive customer value, renewal, expansion, and churn?
15. Is per-location pricing accepted across the launch market’s operating structures?
16. Do the three verticals produce reusable depth or dilute it?
17. Does custom work become a controlled learning path or a fragmented services business?
18. Which trust gaps suppress conversion?
19. Does incumbent feature overlap actually reduce win rate, and where does CapriLinks win?
20. Are the package price increments economically and perceptually sound?
21. Does founder authority become a measured bottleneck?
22. Does each additional location become materially cheaper and faster to deliver?

These questions should become pilot instrumentation and review criteria. They should not be answered through confidence, pessimism, or architecture prose.

# Appendix — Coverage Map of Every Prior Finding

This appendix demonstrates how each numbered finding and repeated risk claim in the original report was disposed. Where one prior finding combined a future requirement and a prediction, both classifications are shown.

## Original Part 1 — Business Architecture Integrity

| Prior no. | Prior finding | Correct classification |
|---:|---|---|
| 1 | No canonical entitlement graph | **C-P05–C-P08** |
| 2 | Multiple state models unreconciled | **C-P02** |
| 3 | One location state conflicts with partial activation | **C-P02**; direct contradiction withdrawn |
| 4 | Activation pricing contradicts itself | **A01** |
| 5 | Usage schedule does not exist | **C-C01/C-C09** |
| 6 | Billing commencement undecided | **C-C02**; current-layer defect withdrawn |
| 7 | Managed-service labor unbounded | **C-O01/C-C06/C-C11** plus **E01/E02/E09** |
| 8 | Unplanned internal control plane | **C-P01–C-P18**; whether it exists is **D01–D18**; “unplanned” withdrawn |
| 9 | Payment may precede full feasibility | **C-C04/C-W13** plus **E08** |
| 10 | Trust/Experience loop | **A02**, reduced from Critical to Important wording defect |
| 11 | ICP readiness paradox | **B05** plus **E04**; “contradiction” withdrawn |
| 12 | Discover skips required stages | **A03/C-W12**, reduced from Critical to Important clarity issue |
| 13 | Macro and detailed journey not mapped | **B01** |
| 14 | Expand duplicates Choose/Hire | **A04** plus future scoped-state **C-P02** |
| 15 | Location lacks deterministic test | **B03/C-C07**; “no test exists” withdrawn because BA05 supplies substantive criteria |
| 16 | California-first is not a gate | **B04**, with detailed rollout in **C-O13/C-W07/Commercial** |
| 17 | Document governance invites drift | **A10** |
| 18 | Product decisions leak into revenue | **C-P07/C-C08**; present defect withdrawn because BA05 labels them potential and subject to formal productization |
| 19 | Profile approval/deployment/production conflated | **C-P03**, implementation **D04** |
| 20 | System-of-record/reconciliation incomplete | **C-P04**, implementation **D05** |
| 21 | Founder exceptions weaken gates | **C-O08**, actual bottleneck/override effect **E21** |
| 22 | Three industries dilute focus | **E16** |
| 23 | Enterprise/custom is an economic escape hatch | **C-C08/C-C11** plus **E17** |
| 24 | Absolute outcome language exceeds scope | **A07** |
| 25 | Current MVP detail in locked doctrine | **A09**, actual payment implementation **D10** |

## Original Part 2 — Customer Logic

### Stage table

| Prior stage finding | Correct classification |
|---|---|
| Discover direct routes / backtracking | **A03/C-W12/E05** |
| Understand comprehension/context assumption | **C-W06/D18**; actual repetition/conversion **E05** |
| Trust evidence loop / minimum evidence | **A02/C-W02/C-W08**; conversion effect **E18** |
| Experience tailored-demo logistics and labor | **C-W05/C-O14** plus **E06** |
| Choose lacks exact entitlements/commercial data | **A05/B08/B09/C-P05–C-P08/C-C01–C-C08/C-W03** |
| Hire lacks blocked-account remedy | **C-C04/C-W11/C-W13** plus **E08** |
| Configure effort/path/timing | **C-O02/C-W13** plus **E04/E07/E08** |
| Test iteration, evidence, and retest | **C-P10/C-O06** plus **E08/E09** |
| Activate first-live / Launch Watch | **C-O03/C-P10** plus **E08**; current document already requires finite, owned watch |
| Operate support/health/value cadence | **C-O04/C-O10** plus **E09/E14** |
| Expand stage/object conflict | **A04/C-P02/D18** |

### Cross-journey findings

| Prior no. | Prior finding | Correct classification |
|---:|---|---|
| 1 | Buyer journey omits employees | **B06/C-O10** plus **E13** |
| 2 | Customer’s customer has no coherent contract | **B07/C-P15/C-W07/C-O13** |
| 3 | Prospect context has no authoritative record | **C-W06/C-P01**, implementation **D18** |
| 4 | Setup burden invisible before purchase | **B10/C-W13/C-O02** plus **E07** |
| 5 | Human handoff lacks customer obligation | **C-P15/C-O10/C-C06** plus **E13** |
| 6 | Long-term success not economic | **C-O10** plus **E14** |
| 7 | Pause/restrict/change/stop not unified | **C-P02/C-P09/C-O15**, implementation **D03** |
| 8 | No aging/abandonment rules | **C-O11/C-C04/C-C10** plus **E08** |

The prior “missing trust moments” map to **C-W02–C-W13**, **C-C01–C-C10**, **C-O03–C-O05**, and **C-O10–C-O12**. The only current-file changes among them are **A02/A03, B08, and B10**. The unanswered customer questions similarly become downstream product/commercial/website acceptance criteria rather than current-layer completeness defects.

## Original Part 3 — Product Logic

| Prior no. | Prior finding | Correct classification |
|---:|---|---|
| 1 | Standard/Pro not behaviorally deterministic | **C-P05/C-P06**; current responsibility ladder is adequate at Business Definition level |
| 2 | Pro crosses scheduling/pricing boundary | **A05**, later atomized in **C-P06** |
| 3 | Standard and Pro+ both claim follow-up | **C-P06**; exact behavior intentionally deferred |
| 4 | Lead/routing/dispatch/CRM/workflow overlap | **C-P04/C-P06** |
| 5 | Live voice inclusion unclear | **B08**, then **C-P08/C-C01/C-C08** |
| 6 | Responsibility-led packaging conflicts with channel gating | **B09**, then **C-P08** |
| 7 | Add-ons can bypass ladder | **C-P07/C-C08**; actual entitlements **D02/D17** |
| 8 | Price progression unexplained | **E01/E20**, governed later by **C-C11** |
| 9 | Pro+ and Enterprise overlap | **C-C08/C-P07** plus **E17** |
| 10 | Package promise exceeds controlled performance | **A07** |

## Original Part 4 — Scalability

The prior 10/100/1,000/10,000 breakpoints are all **E03 scenarios**, not findings established by the submitted layers. They remain useful stress-test cases for Product Architecture, the Operating Model, repository/load review, and pilots.

| Prior bottleneck row | Correct classification |
|---|---|
| Sales-to-delivery capacity | **C-O01** plus **E03/E21** |
| Onboarding | **C-O02** plus **E04/E07** |
| Configuration reuse/bulk governance | **C-P14/C-O02** plus **E22** |
| Testing | **C-P10/C-O06** plus **E08/E09** |
| Fleet change | **C-P10/C-O15** plus **E03/E09** |
| Activation | **C-O03/C-O01** plus **E08** |
| QA | **C-O06** plus **E09** |
| Support | **C-O04/C-C06** plus **E09** |
| Incidents | **C-O05/C-P12/C-P16** plus **E09/E10** |
| Provider management | **C-O07/C-P12** plus **E10** |
| Billing and usage | **C-C01/C-C09/C-P04** plus **E11**, implementation **D09** |
| Customer success | **C-O10** plus **E13/E14** |
| Knowledge freshness | **C-O09** plus repository/operating evidence |
| Security/privacy | **C-O13/C-P11/C-P13/C-P15/C-W07**, implementation **D11/D12** |
| Observability | **C-P13/C-P18**, implementation **D11/D14**, cost **E12** |
| Offboarding | **C-P17/C-O12/C-C10**, implementation **D16** |
| Employee knowledge | **C-O08/C-O09**, actual founder dependence **E21** |

## Original Part 5 — Operational Architecture

Every domain review in Part 5 is retained as a future Operating/Product/Commercial acceptance criterion, not a score against submitted-layer completeness:

| Prior domain | Correct classification |
|---|---|
| Customer onboarding | **C-O02/C-O11/C-W13**, empirical values **E04/E07/E08** |
| Activation | **C-O03/C-P10**, empirical performance **E08** |
| Support | **C-O04/C-C06**, empirical load **E09** |
| Incident response/continuity | **C-O05/C-O07/C-P12/C-P16**, implementation **D08/D13/D14**, empirical incidents **E10** |
| Quality assurance | **C-O06/C-P10**, empirical quality/load **E08/E09** |
| Billing/usage | **C-C01–C-C11/C-P04**, implementation **D09/D10**, empirical economics **E01/E02/E11/E20** |
| Employee responsibilities/control | **C-O01/C-O08**, empirical bottleneck **E21** |
| Knowledge/continuous improvement | **C-O09/C-O15**, learning effectiveness requires operating evidence |
| Provider management | **C-O07/C-P12**, implementation **D08**, empirical performance **E10** |
| Customer success | **C-O10**, empirical value **E13/E14** |
| Suspension/offboarding | **C-O12/C-P17/C-C10**, implementation **D16** |

The prior twelve-item “minimum executable operating specification” maps directly to **C-P01–C-P18, C-O01–C-O15, C-C01–C-C11**, and repository questions **D01–D18**. It remains a valid next-layer checklist, not evidence that Business Definition or Customer Journey is incomplete.

## Original Part 6 — Website Architecture

| Prior no. | Prior finding | Correct classification |
|---:|---|---|
| 1 | No canonical sitemap/page-to-question map | **C-W01/C-W12** |
| 2 | No coherent Trust route | **C-W02/C-W08** |
| 3 | Pricing cannot answer purchase decision | **C-W03/C-C01–C-C08**, with current defects **A01/A05/A07/B08/B09** |
| 4 | No capability/integration source of truth | **C-W04/C-P07/C-P08**, actual state **D17** |
| 5 | Demo conversion stops at request | **C-W05/C-O14**, empirical effect **E06** |
| 6 | Public-to-auth continuity unmapped | **C-W06/C-W11**, implementation **D15/D18** |
| 7 | Legal/privacy content lacks placement/timing | **C-W07/C-O13/C-P15** |
| 8 | No claim/evidence publishing control | **C-W08/C-O09**, conversion effect **E18** |
| 9 | Accessibility absent | **C-W09/C-P15**, actual implementation **D15** |
| 10 | External security/privacy route absent | **C-W10/C-O13**, actual implementation **D15** |

The prior warnings against eleven journey pages, eleven standalone Worker products, provider-led pages, a fourth standardized Enterprise package, duplicated trust claims, and premature sensitive-data collection are retained as **C-W01/C-W02/C-W07/C-W12 design constraints**, not current defects.

## Original Part 7 — Risk Analysis

### Business risks

| Prior risk | Correct classification |
|---|---|
| Managed-service gross margin below SaaS expectations | **E01/E02/E09**, with future controls **C-O01/C-C06/C-C11** |
| Package/pricing disputes | Current **A01/A05/A07/B08/B09** plus **C-C01–C-C10**; actual dispute rate **E11/E15/E20** |
| Paid demand exceeds delivery capacity | **C-O01** plus **E03/E21** |
| Custom/enterprise becomes a second business | **C-C08/C-C11** plus **E17** |
| Provider-dependent concentration | **C-P12/C-O07** plus **E10** |

### Operational risks

| Prior risk | Correct classification |
|---|---|
| Linear delivery overwhelms team | **E03/E07/E09/E22**, mitigated by **C-O01/C-P10/C-P14** |
| Support/incidents handled inconsistently | **C-O04/C-O05**; actual performance **D14/E09** |
| Blockers create permanent work in progress | **C-O11/C-C04/C-C10** plus **E08** |
| Knowledge remains approved after stale | **C-O09**, implementation/actual incidence to inspect |
| Offboarding leaves assets/cost | **C-P17/C-O12/C-C10**, implementation **D16** |
| Provider incident exhausts fallback | **C-P12/C-O05/C-O07** plus **E10** |

### Technical risks

| Prior risk | Correct classification |
|---|---|
| Wrong profile/entitlement/service/billing state | **C-P02–C-P05**, implementation **D01–D05** |
| Shared change causes fleet regression | **C-P10/C-O15**, implementation **D06**, empirical frequency **E09** |
| Control plane becomes a late build | **C-P01–C-P18**; current existence/sequence **D01–D18**; the word “unplanned” withdrawn |
| Noisy neighbor/provider quota degradation | **C-P11/C-O07**, implementation **D07/D08**, empirical saturation **E03/E11** |
| Evidence data becomes privacy/cost liability | **C-P13/C-O13**, implementation **D11/D12**, empirical cost **E12** |
| Disaster recovery fails | **C-P16/C-O05**, implementation **D13**; failure cannot be asserted now |

### Legal/compliance risks

All nine prior legal risk rows are **C future compliance/Product/Operating/Website requirements** unless a repository review shows a defect:

- Outbound AI voice, telemarketing, DNC, calling-time, opt-out, SMS, sender registration, recording/transcription, and consent → **C-P15/C-O13/C-W07**, implementation **D12**.
- Privacy roles, contracts, provider obligations, retention, export, deletion, requests, and legal hold → **C-P13/C-O13/C-W07**, implementation **D11/D12/D16**.
- Unsupported claims → current **A07**, plus publishing control **C-W08**.
- Professional/emergency/regulated-action leakage → **C-P05/C-P15/C-O06/C-O13**, actual behavior **D02/D06/D12** and pilot incidents.
- Pre-activation billing/refund disputes → **C-C04/C-W13**, empirical dispute rate **E08/E11**.

The legal probabilities in the original report were risk scenarios, not findings that the submitted documents are legally defective.

### Customer-experience risks

| Prior risk | Correct classification |
|---|---|
| Funnel loops/backtracking | **A02/A03/C-W12**, actual effect **E05** |
| Customers abandon after paying | **C-C04/C-W13/C-O02**, actual rate **E07/E08** |
| Frontline staff resist/ignore | **B06/C-O10**, actual behavior **E13** |
| Partial activation mistaken for full delivery | **C-P02/C-P08/C-C05/C-W03**, implementation **D03/D15** |
| Handoffs fail despite correct AI | **C-P15/C-O10**, actual behavior **E13** |
| Value unproven before renewal | **C-O10**, empirical value **E14** |

### Market risks

| Prior risk | Correct classification |
|---|---|
| Serviceable ICP smaller than stated | **E04** |
| Restoration conflicts with emergency boundaries | **E16**; no inherent document contradiction |
| SMB rejects setup burden | **E07** |
| Native platforms neutralize positioning | Public feature overlap is factual; business effect **E19** |
| New-company trust suppresses conversion | **E18** |
| Per-location pricing disputes | **E15**, with clarity **B03/C-C07** |

### Founder risks

| Prior risk | Correct classification |
|---|---|
| Founder is decision/throughput bottleneck | **C-O08** plus **E21** |
| Founder judgment is actual operating system | **C-O08/C-O09**, repository/operating evidence required |
| Overrides undermine gates | **C-O08**, actual override behavior **E21** |
| Three verticals spread scope too early | **E16** |
| Founder absence creates continuity failure | **C-O08**, actual continuity test/evidence required |

### Scaling risks

| Prior risk | Correct classification |
|---|---|
| Per-location labor grows linearly | **E03/E22**, with design **C-P14/C-O01** |
| Provider failure creates correlated surge | **C-P12/C-O05/C-O07** plus **E10** |
| Fleet regression outgrows release capacity | **C-P10/C-O15** plus **D06/E03/E09** |
| Metering/billing cannot close | **C-C09/C-P04**, implementation **D09**, actual errors **E11** |
| Privacy operations do not scale | **C-P13/C-O13**, implementation **D11/D12**, scale evidence **E03/E12** |
| Enterprise rollout remains linear | **C-P14/C-O01** plus **E22** |

## Original Part 8 — Competitive Analysis

- Official competitor claims demonstrate **feature overlap**, but the conclusion that CapriLinks lacks defensibility is **E19**, not a defect in the submitted layers.
- Native data position and distribution disadvantages are market diligence considerations; their effect belongs to **E19**.
- Absence or existence of current integrations, proprietary corpus, proof library, telemetry, provider adapters, and production evidence requires **D06/D08/D17**.
- Vertical corpus, proof/regression, time-to-safe-activation, provider-independent reliability, multi-location discipline, business-outcome traceability, cross-platform control, and operational trust map to **C-P04/C-P10/C-P12–C-P14, C-O03/C-O06/C-O07/C-O09/C-O10, and C-W08**, with value established only through **E14/E16/E19/E22**.

## Original Part 9 — Hidden Opportunities

The ten opportunities were not defects and remain legitimate strategy hypotheses:

| Prior opportunity | Classification / dependency |
|---|---|
| Exception-to-template flywheel | **C-O09/C-O15**, value measured in **E07/E09/E16** |
| Multi-location land-and-expand | **C-P14/C-O10**, economics **E14/E15/E22** |
| Evidence-led upgrades | **C-O10/C-C08**, effectiveness **E14/E20** |
| Vertical benchmarks | **C-P13/C-O13**, customer value and claim validity require pilot data |
| Business AI Profile as durable asset | **C-P03/C-P13**, customer value/portability require evidence |
| Provider cost/quality optimization | **C-P12/C-O07**, performance **E10/E11** |
| Custom-to-product conversion | **C-P07/C-O09/C-C08**, effectiveness **E17** |
| Multi-industry governance foundation | **C-P15/C-O13**, readiness **E16** |
| Activation operating advantage | **C-P10/C-O02/C-O03**, performance **E07/E08/E19** |
| Cross-platform leverage | **C-P04/C-P12**, implementation **D05/D08/D17**, market value **E19** |

## Original Part 10 — Scores and Investment Verdict

- Business clarity/definition is corrected upward to approximately **8/10**.
- Architecture quality is replaced by scoped scores: Business Definition internal consistency **7.5/10**, Customer Journey completeness **8/10**, Customer Journey logic **7.5/10**, and cross-document governance **7/10**.
- Customer Experience **5/10** is withdrawn as an actual experience score; no implemented experience or customer data was reviewed.
- Scalability **3/10**, Operational Maturity **3/10**, execution risk, and overall investment readiness **4/10** are marked **Not Yet Assessable from the submitted scope**.
- Product differentiation/competitive positioning are provisional **E19 market hypotheses**, not layer-completeness scores.
- The former “Request revisions” verdict is narrowed to: **make the focused A/B corrections, proceed to future architecture, then conduct repository and pilot diligence before an investment decision.**

# Final Scope-Aware Verdict

After consolidating repeated findings, the reassessment contains:

- **8 A findings:** actual contradictions or structural defects in the submitted files.
- **9 B findings:** governing decisions or declarations that belong in Business Definition/Customer Journey now.
- **57 C requirements:** legitimate handoffs to Product, Operating, Commercial/Billing, and Website/Signup architecture.
- **18 D questions:** implementation matters requiring repository/infrastructure review.
- **22 E hypotheses:** economic, operational, customer, market, and scaling questions requiring pilot evidence.

The central correction to the prior report is that the 57 future-layer requirements are **not 57 missing pieces of the submitted layers**. They are evidence that the current Business Definition and Customer Journey create substantial downstream obligations.

The submitted layers are strong enough to proceed after the focused A/B correction pass. The next diligence question is not “why did these files omit the control plane?” It is “does the future Product Architecture faithfully implement the promises these files create, does the Operating/Commercial/Website architecture make them executable and understandable, does the repository actually enforce them, and does pilot data prove they work economically?”

An investment decision remains premature—not because Business Definition and Customer Journey are poor, but because investment readiness is an end-to-end conclusion requiring the later architecture layers, implementation evidence, and operating data.
