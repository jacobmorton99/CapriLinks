# CapriLinks Worker Naming Authority (Locked, 2026-07-14)

> **Superseded 2026-07-27** by [`caprilinks-phase0-reconciliation-2026-07.md`](./caprilinks-phase0-reconciliation-2026-07.md) §3: the founder locked a five-Worker canonical roster (AI Receptionist, AI Customer Care Representative, AI Follow-Up Representative, AI Office Manager, AI Dispatcher), superseding the eleven-role model this document locks below. **The naming test in §"The naming test" and the "what to avoid" list remain current and apply to the five canonical Workers** — only the specific eleven-role roster and their individual "no, not a duplicate" justifications are superseded. The legacy role names below are retained in `lib/workers/registry.ts` as internal capability identifiers for real database/route coupling; see the reconciliation doc §3.1 for the canonical↔legacy mapping.

## The authority model

The registry (`lib/workers/registry.ts`) is authoritative for which Workers **exist**, their build status
(`currentStatus`), and their entitlement/package boundaries. It is **not** the final authority on what a Worker
is **called**.

The registry represents implementation. The business defines the workforce.

Worker display names (`publicTitle`) may be renamed, consolidated, or replaced whenever a stronger professional
title more accurately represents the responsibility. A title is not preserved just because it already shipped.

Boundaries that do not move with this authority:

- Never invent a capability that isn't real.
- Never publish an unfinished Worker as active (see `docs/homepage-remodel-doctrine-worker-title-correction-2026-07.md`
  for what "unfinished" excludes from customer-facing surfaces today).
- Never create two Workers for one responsibility. **One responsibility equals one Worker.**

## The naming test

Every Worker title must pass all five questions:

1. If someone worked at a 500-person company, would this sound like an actual employee?
2. Can someone immediately understand what they own?
3. Could a manager assign work to them?
4. Would a customer understand the title on first read?
5. Could the company still use the title in ten years?

If any answer is no, rename it. We are naming employees, not software — ask "what would HR call this
department?", not "what sounds AI?"

## Category system

Every Worker belongs to one category. This is what lets the roster grow from 4 Workers to 30+ without titles
becoming interchangeable or losing legibility:

| Category | Owns | Example |
|---|---|---|
| Customer Communication | Customer conversations | AI Receptionist, Customer Response Coordinator |
| Customer Intake | Gathering information | Call Intake Specialist |
| Lead Management | Leads | Lead Coordinator, Lead Specialist |
| Scheduling | Booking and availability | Scheduling Coordinator |
| Customer Continuation | Follow-up | Follow-Up Coordinator |
| Operations | Moving approved work through systems | Workflow Coordinator |

Not every role should end in "Coordinator." Real organizations use different titles for different levels and
kinds of ownership — Receptionist, Specialist, Coordinator, Administrator, Dispatcher — and CapriLinks' roster
should too. A workforce where every title is interchangeable stops being believable as a workforce.

## Locked titles (current registry)

| Internal `roleId` | Locked public title | Category | Changed 2026-07-14? |
|---|---|---|---|
| `standard.call_intake_specialist` | Call Intake Specialist | Customer Intake | No — passes the test outright |
| `standard.customer_response_specialist` | **Customer Response Coordinator** | Customer Communication | **Yes**, was "Customer Response Specialist" |
| `standard.lead_coordinator` | Lead Coordinator | Lead Management | No |
| `pro.ai_receptionist` | AI Receptionist | Customer Communication | No — strongest title in the system |
| `pro.customer_service_representative` | Customer Service Representative | (answers approved customer questions) | No |
| `pro.lead_specialist` | Lead Specialist | Lead Management | No — distinct responsibility from Lead Coordinator (qualifies/assesses fit vs. organizes/records), not a duplicate |
| `pro.dispatcher` | Dispatcher | (routes work to person/location) | No — already a real, durable trade-industry title |
| `pro_plus.scheduling_coordinator` | Scheduling Coordinator | Scheduling | No |
| `pro_plus.follow_up_specialist` | **Follow-Up Coordinator** | Customer Continuation | **Yes**, was "Follow-Up Specialist". Not "Follow-Through Coordinator" — business owners say "follow up," not "follow through." |
| `pro_plus.crm_specialist` | CRM Specialist | (approved CRM support within an agreed process) | No — "CRM Administrator" was considered and rejected; Pro+ CRM capability does not carry system-administration authority, and the title must not claim more than the Worker can do |
| `pro_plus.operations_coordinator` | **Workflow Coordinator** | Operations | **Yes**, was "Operations Coordinator" |

### Decided: Workflow Coordinator over Operations Coordinator

"Operations" is nearly impossible to bound — a business owner's first read is "does it run my business:
scheduling, inventory, payroll, dispatch, compliance?" "Workflow" names exactly what the role does instead:
receive lead → create task → update CRM → notify technician → schedule appointment → close workflow. It is also
established, well-understood terminology in both consumer and enterprise software, which "Operations" is not.
Locked 2026-07-14.

## What to avoid

Automation Manager, Conversation AI, Client Intake Coordinator, CRM Administrator, AI Assistant, Virtual
Employee, Workflow Agent, AI Operator, AI Representative — these read as either software, buzzwords, or too
generic to assign real ownership to.

## Future direction: formal Worker identity

A locked title is not the same as a locked job. As the roster grows, each Worker should eventually get a full
identity record — the internal source of truth a name alone can't carry:

```
Worker Name
Purpose
Responsibilities
Inputs
Outputs
Never Does
Escalates When
Available In
Status
Owner
Metrics
```

Not built out for all 11 roles yet — this is scaffolding for when it's needed, not a retroactive requirement.
One worked example, using the only Worker with real runtime today:

### Call Intake Specialist

- **Purpose** — Captures customer information accurately after a missed call.
- **Responsibilities** — Identify the caller; capture the service request; determine urgency; record notes;
  create the intake record.
- **Inputs** — The customer conversation (voice, via the missed-call route).
- **Outputs** — A structured intake record (call session, transcript, intake artifact).
- **Never does** — Promise pricing, schedule outside policy, invent answers, or perform live-answering/FAQ
  behavior reserved for Pro's AI Receptionist.
- **Escalates when** — Emergency request, request outside the approved scope, or the customer asks for a
  manager.
- **Available in** — Standard.
- **Status** — `ready_for_testing` (`lib/workers/registry.ts`).
- **Owner** — Voice Platform.
- **Metrics** — Not yet instrumented.

When a role's `currentStatus` moves off `not_started`, writing its identity record is a reasonable part of
"done" — it's what keeps `plainDescription` in the registry from drifting into either marketing copy or
engineering shorthand.

## Where this is enforced

- `lib/workers/registry.ts` — the only place `publicTitle` strings are defined; every surface (admin registry,
  customer "My AI Workers," the homepage, onboarding, portal nav) reads from here so a rename here is a rename
  everywhere.
- `tests/e2e/worker-operating-foundation.spec.ts` and `tests/worker-operating-foundation.test.mjs` — assert
  against these titles; update in the same change whenever a title changes.
- `docs/caprilinks-product-source-of-truth-2026-07.md` §5 — mirrors the table above; keep in sync.
