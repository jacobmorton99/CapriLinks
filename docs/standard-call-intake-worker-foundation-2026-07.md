# Standard Call Intake Specialist — Worker Foundation

Date: 2026-07-13  
Status: **Ready for provider-backed testing; not complete**

## Scope and precedence

This implementation follows the Worker-Based Operating System handoff and advances only `standard.call_intake_specialist`. The Customer Response Specialist, Lead Coordinator, every Pro role, every Pro+ role, and the Business Systems Supervisor remain `not_started` and have no new runtime authority.

The Worker is the business responsibility boundary. Vapi, models, database tables, provider adapters, and UI routes are implementation components, not public Workers.

## Baseline

Before implementation:

- user-owned worktree changes were preserved;
- commits `dddf6e5`, `e9b07db`, `1ef9e5c`, and the current visual-system commit were reviewed;
- the product source of truth, discrepancy matrix, backlog, and all supplied Worker/Supervisor blueprints were reviewed;
- `npm run check` passed with 1,102 tests;
- local Supabase was running, but its migration ledger was behind its existing schema, so the new additive migration was applied directly for verification without resetting or destroying local data.

## Existing architecture reused

- Vapi HMAC and timestamp verification;
- dynamic assistant-request route and transient assistant compiler;
- location-scoped package resolution and activated services;
- current/active Business AI Profile revision boundary;
- verified phone-routing setup and evidence;
- provider-event and call-session idempotency;
- contacts, conversations, messages, and message parts;
- existing reliability events and admin capability middleware;
- customer workspace resolution and package identity.

No parallel voice stack, provider adapter, conversation model, lead engine, notification engine, or Supervisor runtime was created.

## Conflicts resolved

1. **Standard compiler was unreachable.** The existing resolver required `ai_front_desk`, which is Pro-only. A service-role wrapper preserves the Pro resolver exactly and invokes a separate Standard resolver only after a genuine `not_entitled` result.
2. **Approval could not equal runtime authority.** Standard resolution joins the exact active activation revision, active `communication_hub` service, selected subscription, profile `current_revision_id`, organization, and location.
3. **Post-call events were only logged.** End-of-call reports now idempotently create a conversation transcript and `call_intake_records` artifact and link them to the call and Role Lab run.
4. **Lead/notification ownership was ambiguous.** This Worker records intake only. It does not insert into `leads` or `notifications`; those actions remain owned by later Workers.
5. **Incidents lacked Worker identity.** Existing `reliability_events` now supports the locked trace fields, failure taxonomy, owner, customer impact, recovery state, and Role Lab run.

## Permanent foundations

### Typed Worker Registry

`lib/workers/registry.ts` is the centralized presentation/ownership catalog. Runtime authority remains in database subscriptions, activated services, profile activation, and verified routing.

The registry supplies package, role ID, public title, description, order, caller-facing flag, runtime component, agent, model policy, prompt version, tool policy, prohibitions, owner, build state, required setup, test route, and completion requirements.

Only the Call Intake Specialist is `ready_for_testing`. Every later role is explicitly `not_started`.

### Trace and evidence model

`role_lab_runs` contains package, role, runtime identity, correlation ID, tenant, owner, deployment, exact profile revision, scenario, expected/actual result, entitlement/provider evidence, failure, reviewer decision, and expiry. `role_lab_events` is the ordered evidence timeline. Calls, intake records, conversations, and reliability events link back to the run. Authenticated assistant requests also capture server-side selection latency on their call session.

Model, prompt, and tool values remain null where they genuinely do not apply.

### Incident ownership

Failures use provider, application, model, tool, configuration, entitlement, data, human setup, or expected external block. The existing reliability system remains authoritative; this phase extends it instead of creating a second incident platform.

## Runtime behavior

The Standard resolver requires the exact provider account/receiving number, one active endpoint, verified missed-call routing, an unambiguous Standard plan, current `communication_hub` service eligibility, and an active activation revision matching the runtime profile/service pointers.

The compiled assistant has no executable tools and is prohibited from live reception, FAQ answers, pricing, diagnosis, scheduling, deep qualification, transfer claims, or claims that another action completed.

The assistant request remains latency-sensitive. The end-of-call report performs durable transcript/intake normalization after the call rather than delaying assistant selection.

## Product surfaces

Admin:

- `/admin/workers` — Worker, package, status, owner, runtime, open incidents, next proof;
- `/admin/role-lab` — location/scenario selection, readiness, synthetic/provider-backed modes, expected versus actual, timeline, entitlement/provider evidence, authenticated-webhook latency, trace detail, reviewer acceptance/rejection, history, replay, expiry release, and safe cancellation.

Customer:

- `/my-ai-workers` — only the package’s Workers;
- `/my-ai-workers/call-intake-specialist` — exactly five default sections: what it does, status, Teach This Worker, recent work, and test Worker.

The customer never receives raw models, prompts, provider IDs, tool arguments, engineering logs, or internal trace IDs. Shared business facts remain in Teach Your AI; the Worker page explains role-specific intake focus without copying those facts into another store.

## Verification

Automated evidence covers registry consistency, package visibility, injected-Pro boundary behavior, Vapi end-of-call parsing, failure classification, trusted tenant route keys, exact Standard plan/service/revision binding, trace/incident fields, service-role-only RPCs, RLS, idempotency, customer workspace derivation, admin authorization, the five-section customer page, and explicit absence of lead/notification writes.

## External verification gates

The Worker must not be marked complete until:

1. migrations are applied to the hosted database;
2. Vapi secret/account/feature flag and public HTTPS endpoint are configured;
3. a signed real assistant-request confirms the multi-path identity parser;
4. the original business number rings first and forwards only after no answer;
5. the real call uses the selected tenant and exact active revision;
6. the caller experiences only Standard behavior;
7. the end-of-call report creates linked transcript, conversation, and intake evidence visible to customer and admin;
8. recording/transcription disclosure and retention are approved;
9. latency and provider failure alerts are observed under realistic traffic.

Synthetic Role Lab success is useful readiness evidence, but it is never live completion evidence.

## Current Worker status and next mission

Current Worker: **Call Intake Specialist — Ready for provider-backed testing**.  
Completion claim: **No**.

Exact next Worker mission after genuine live proof: **Standard Customer Response Specialist — own the approved acknowledgment after intake, including consent, delivery, retries, customer-visible result, incidents, and Role Lab evidence.** No implementation for that mission begins in this phase.

## Provider references

- Vapi server events: <https://docs.vapi.ai/server-url/events>
- Vapi server URL overview: <https://docs.vapi.ai/server-url>
