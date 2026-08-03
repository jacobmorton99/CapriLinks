# CapriLinks Platform Consolidation Doctrine

**Status: current and authoritative.** This document states only the active governing rules — no history, no chronology, no superseded language. For how these rules evolved, see [`docs/architecture/history/platform-consolidation-decision-history.md`](../history/platform-consolidation-decision-history.md).

## CapriLinks ownership

CapriLinks will not migrate its complete Supabase/Next.js product core into HighLevel or another external platform.

CapriLinks owns:

- Accounts
- Organizations
- Locations
- Memberships
- Contacts
- Packages
- Workers
- Entitlements
- Business AI Profiles
- Setup Briefs
- Testing
- Activation
- Consent
- Customer-facing conversations and references
- Worker outcomes
- Usage summaries
- Audit evidence
- Provider mappings
- Customer portal
- Administrative controls
- Product identity
- Tenant authority
- Customer experience
- Governance

## Shared engines

Workers compose from:

1. Conversation and voice
2. Knowledge and decision
3. Stateful orchestration
4. Action, workflow, scheduling and integration

Do not build a separate technical stack for each Worker.

Stateful orchestration is owned by CapriLinks. PostgreSQL stores canonical state. CapriLinks application services, state machines, queues, jobs, event handlers, idempotency controls, retries, approvals and provider adapters control state transitions and external execution.

## Multi-capability platform

HighLevel or one comparable platform may be selected for:

- CRM pipeline operations
- Calendar availability
- Booking execution
- Follow-up execution
- Campaign and workflow execution
- Operational tasks
- Provider-native messaging operations
- Reusable location-level operational configurations

It operates strictly behind CapriLinks. It does not replace CapriLinks as product, tenant, entitlement, activation, governance, canonical customer-data, or customer-experience authority.

HighLevel remains the leading candidate subject to proof; it is not yet an irrevocable dependency.

## Voice AI

**Amended 2026-07-27** (`docs/caprilinks-phase0-reconciliation-2026-07.md` §4): Retell is no longer the preferred voice provider and is not an active migration target. Vapi is the preferred launch voice platform — the real, tested runtime behind Standard's live capability today. This is a launch architecture decision, not a permanent lock: provider abstraction must be preserved so a future replacement doesn't redefine the Worker, package, Business AI Profile, portal, activation doctrine, or historical records. Any future voice-provider proof test (including HighLevel's own Voice AI, if evaluated) follows the same change-control rule below as any other primary-provider replacement — it is not reopened by this amendment, only redirected away from Retell specifically.

## Telecommunications

**Amended 2026-07-27, final** (`docs/caprilinks-phase0-reconciliation-2026-07.md` §4.1): Telnyx is removed from the active CapriLinks launch architecture. It is not required, transitional, preferred, or planned for launch. The working implementation is preserved as inactive/future-provider infrastructure — not deleted, not deployed. HighLevel now carries operational messaging in the active architecture (CRM, calendars, booking, workflows, messaging, contacts, pipelines, tasks, subaccounts). Twilio is deprecated and retained only for rollback during the transition window. **Known gap:** HighLevel's messaging capability is not yet proven inside CapriLinks, so there is currently no active, proven SMS/messaging provider — this is a real Phase 1 blocker, not resolved by this amendment.

## Custom intelligence

OpenAI is the primary direct provider for narrow CapriLinks-owned reasoning, classification, extraction, and structured intelligence.

Do not use OpenAI to rebuild reliable commodity capabilities already supplied by selected execution platforms.

Anthropic remains temporarily as a narrow governed fallback:

- Used only after a defined OpenAI failure
- Same governed output shape
- Provider used is recorded
- Dual failure fails safely
- No new Worker architecture is built around Anthropic

## Backup doctrine

Use one normal primary provider per major capability.

Backups are migration, rollback, or justified continuity paths — not overlapping default primary systems.

Fallback must never bypass:

- Tenant resolution
- Location resolution
- Package entitlement
- Approved Business AI Profile
- Worker boundaries
- Human-control rules
- Audit requirements

## Worker roster and availability

Architecture defines which Workers belong to each package. Implementation status controls only what may truthfully be claimed as operational.

Support four customer-facing availability states:

1. Available now
2. Available during managed activation
3. Limited or preview
4. Planned — not yet available

Do not hide an approved Worker solely because its runtime is incomplete. Do not describe an incomplete Worker as operational.

## Package implementation order

Complete packages in this order:

1. Standard
2. Pro
3. Pro+

Complete each package end to end before beginning the next package, including:

- Workers
- Setup
- Testing
- Activation
- Website
- Customer portal
- Admin controls
- Observability
- Proof evidence

Shared foundations may be implemented when required by the active package.

## Immediate implementation priority

The first implementation slice is:

Homepage → Packages → Worker expansion → Package comparison → Package selection → Account creation handoff

It includes:

- Canonical package source
- Canonical Worker source
- Package-to-Worker assignments
- Availability states
- Package-selection persistence
- Signup handoff
- Responsive behavior
- Basic conversion analytics

Provider migrations do not precede this website slice unless a specific safety requirement makes them necessary.

## Pricing

Do not copy package prices or setup fees into this doctrine. Reference the canonical pricing source used by the application.

## Change control

Founder approval is required before:

- Adding an overlapping major provider
- Replacing the primary voice provider
- Replacing the telecom provider
- Selecting or replacing the multi-capability platform
- Moving CapriLinks product authority into an external platform
- Changing package composition
- Changing Worker names or responsibilities
- Changing pricing
- Changing data ownership
- Building an isolated stack for a Worker

For any proposed exception, document:

1. Current limitation
2. Proposed alternative
3. Business impact
4. Customer impact
5. Operational impact
6. Cost impact
7. Data-ownership impact
8. Migration path
9. Rollback path
10. Founder approval
