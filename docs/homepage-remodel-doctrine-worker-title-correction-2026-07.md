# Homepage Remodel Doctrine — Worker-title correction (2026-07-14)

## Why this file exists

The "CapriLinks Homepage Remodel Doctrine, Second Edition" (private working PDF, filed 2026-07-13) includes a
"NAMING CORRECTION" table (page 14) proposing replacement Worker titles for the homepage. That table was written
without cross-referencing the product's existing naming authority and conflicts with it in several places.

**`lib/workers/registry.ts` and `docs/caprilinks-product-source-of-truth-2026-07.md` §5 remain the canonical
naming authority.** They predate the Doctrine, are enforced by tests (including the live Vapi voice-agent name —
see `tests/ai-voice-pilot.test.mjs:341,387` and `tests/e2e/worker-operating-foundation.spec.ts`), and are rendered
directly in the customer and admin portals. The Doctrine is corrected to match them, not the other way around.

This file is the durable, repo-tracked record of that correction. If the Doctrine PDF is revised, its naming table
should be replaced with the table below rather than re-derived.

> **Superseded in part, 2026-07-14.** The "do not rename" framing below is no longer the rule. Per
> `docs/caprilinks-worker-naming-authority-2026-07.md`, the registry is authoritative for which roles *exist* and
> their build status, but not for what they are *called* — the business may rename a role whenever a stronger
> professional title is found via the naming test. Three titles changed as a result: **Customer Response
> Specialist → Customer Response Coordinator**, **Follow-Up Specialist → Follow-Up Coordinator**, **Operations
> Coordinator → Workflow Coordinator**. What remains true from this file: the specific rejections below
> (fabricated roles, "CRM Administrator" overstating authority) and the reality-guardrail logic in the last
> section still hold — only the three titles above changed.

## Canonical Worker vocabulary (current, as of 2026-07-14)

| Package | Caller-facing role | Supporting roles |
|---|---|---|
| Standard | Call Intake Specialist | Customer Response Coordinator; Lead Coordinator |
| Pro | AI Receptionist | Customer Service Representative; Lead Specialist; Dispatcher |
| Pro+ | AI Receptionist (during the live conversation) | Scheduling Coordinator; Follow-Up Coordinator; CRM Specialist; Workflow Coordinator |

Source: `lib/workers/registry.ts` (`publicTitle` per `roleId`), mirrored in
`docs/caprilinks-product-source-of-truth-2026-07.md` §5.

## Doctrine titles rejected or superseded

| Doctrine title (PDF, p.14) | Disposition | Reason |
|---|---|---|
| Missed Call Worker → Customer Response Coordinator | Superseded | Real title is **Customer Response Specialist**. The Doctrine also collapsed this with Follow-Up Worker below, merging two distinct real roles from two different package tiers into one label. |
| Follow-Up Worker → Customer Response Coordinator | Superseded | Real title is **Follow-Up Specialist** (Pro+), a distinct role from Standard's Customer Response Specialist. Do not merge. |
| Qualification Worker → Lead Qualification Specialist | Superseded | Real title is **Lead Specialist** (Pro). |
| Routing Worker → Dispatch Coordinator | Superseded | Real title is **Dispatcher** (Pro) — already a recognized job-title convention used elsewhere in the product (see `components/profile-editor.tsx` team-role list). |
| CRM Worker → **CRM Administrator** | **Rejected** | Overstates authority. Pro+ CRM capability is scoped "approved support within an agreed process" (`docs/caprilinks-product-source-of-truth-2026-07.md` §4.3), not full CRM administration (configuration, deletion, governance rights). Real title **CRM Specialist** stays. |
| Message Worker → Client Intake Coordinator | **Do not publish** | No backing `roleId` exists. The real system covers this responsibility jointly through `standard.call_intake_specialist` and `standard.lead_coordinator`. |
| Workflow Worker → Workflow Automation Specialist | **Do not publish** | No backing `roleId` exists. |
| Front Desk Worker → AI Receptionist | Confirmed | Matches the canonical registry exactly. No change. |
| Lead Worker → Lead Coordinator | Confirmed | Matches the canonical registry exactly. No change. |
| Knowledge Worker → Customer Service Representative | Confirmed | Matches the canonical registry exactly. No change. |
| Task Worker → Operations Coordinator | Superseded | The role now carries the title **Workflow Coordinator** (2026-07-14) — "Operations" was judged too unbounded (implies authority over scheduling, inventory, payroll, compliance) where "Workflow" precisely names what the role moves. |
| Scheduling Worker → Scheduling Coordinator | Confirmed | Matches the canonical registry exactly. No change. |

## What the public homepage actually shows

Of the 11 canonical roles, only two are currently customer-facing anywhere else in the live product (onboarding
form, profile editor, customer portal nav, activation checklist, live Vapi assistant name):

- **Call Intake Specialist** (Standard) — `currentStatus: "ready_for_testing"` in the registry, the only role with
  active build/evidence work.
- **AI Receptionist** (Pro & Pro+) — registry status is `"not_started"` in the newer Worker Operating Foundation
  tracking, but the role is already sold, configured, and named throughout onboarding, the profile editor, and
  customer navigation today. Excluding it from the homepage while every purchase-facing surface confidently sells
  it would create a *new* inconsistency, not fix one. Treated as real for homepage purposes on that basis.

The remaining 9 supporting roles (Customer Response Coordinator, Lead Coordinator, Customer Service Representative,
Lead Specialist, Dispatcher, Scheduling Coordinator, Follow-Up Coordinator, CRM Specialist, Workflow Coordinator)
are `not_started` and appear nowhere in customer-facing copy outside the admin registry table. They are **excluded
from the public homepage** until their `currentStatus` changes, per the Doctrine's own Reality Guardrail — not
badged as "coming soon," to avoid turning the page into a roadmap.

`app/page.tsx` derives its `representativeRoles` from `workerRegistry` / `CALL_INTAKE_ROLE_ID` directly (see the
`roleCopy` map and `representativeRoles` constant), so the title strings themselves cannot drift from the registry
again. Only the one-line homepage description text is hand-written per role, matching the existing pattern already
used for plan copy (`planHighlights` in the same file).
