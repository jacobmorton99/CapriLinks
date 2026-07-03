# Customer AI Assistant Roadmap

## Status

Architecture and roadmap only. No model provider, inference call, prompt execution, autonomous action, or customer-facing assistant UI is authorized by this document.

The Customer AI Assistant is separate from AI Front Desk. It is a portal copilot for authenticated customer users. Its purpose is to explain platform state and propose safe administrative actions without receiving authority to mutate approved or live data.

## Product Outcome

The assistant should eventually help a customer understand and manage:

- Business AI Profile working revisions and review status.
- Communication Hub conversations, assignments, reply drafts, and follow-up needs.
- Tasks and operational follow-up.
- Location-scoped settings and service configuration.

The assistant produces explanations and structured proposals. Deterministic application services, not the model, decide whether a proposal may be confirmed, saved as a draft, submitted for approval, or rejected.

## Non-Negotiable Safety Model

1. Every request is bound to one authenticated user, organization, and selected location.
2. Context retrieval uses the user's existing RLS session and explicit application query services.
3. The model never receives a Supabase service-role credential or direct database client.
4. The model never emits executable SQL or invokes unrestricted tools.
5. Model output is untrusted data and must validate against a versioned action schema.
6. A proposal record may be persisted for audit before confirmation, but no customer domain data changes until the customer confirms.
7. Confirmation does not bypass authorization. Permissions and current state are re-evaluated at application time.
8. Approved profile revisions, active runtime revisions, delivered messages, audit logs, and other immutable history are never edited in place.
9. Sensitive proposals enter an approval workflow. Confirmation alone is not approval.
10. Every lifecycle transition is append-only audited: proposed, viewed, edited, confirmed, rejected, approval requested, approved, denied, applied, failed, expired, or superseded.

## Trust Boundaries

### Assistant Experience

Accepts the user's request, displays cited context, explains a proposed change, and collects explicit confirmation. It has no mutation credentials.

### Context Gateway

Provides allowlisted, tenant-scoped read models. It returns only fields required for the requested capability and records which source records and versions were used.

Initial future context sources:

- Business AI Profile: working revision, approved revision metadata, health, and activation status.
- Communication Hub: conversation metadata, assignment, consent state, and message excerpts permitted by policy.
- Tasks: open tasks, ownership, due dates, and status.
- Settings: allowlisted location and service settings, excluding secrets.

Secrets, provider credentials, service-role keys, raw auth tokens, and unrestricted audit payloads are never assistant context.

### Proposal Engine

Converts validated model output into typed proposals. It computes a human-readable diff, risk classification, required permission, confirmation requirements, approval requirements, expiry, and idempotency key.

### Policy Engine

Uses deterministic code and database checks to decide whether an action is:

- `explain_only`: no mutation is possible.
- `confirmable_draft`: an authorized user may confirm creation of a non-live draft.
- `approval_required`: confirmation creates an approval request, not a live change.
- `forbidden`: the action cannot be proposed to this user or scope.

The policy engine must default to deny when an action type, role, scope, or target state is unknown.

### Application Gateway

The only component allowed to invoke domain commands. It accepts a confirmed and authorized proposal ID, locks it, revalidates scope and target versions, and calls a named allowlisted command. It never accepts arbitrary model-generated function names, table names, or arguments.

### Approval Workflow

Routes sensitive proposals to the existing profile review/activation workflow or a future generalized approval queue. The assistant cannot approve its own proposal and cannot act as the confirming user.

### Provider Gateway

A future server-only boundary for model providers. Business services depend on an internal provider-neutral interface, not OpenAI, Anthropic, model names, or provider response formats.

```ts
interface AssistantModelProvider {
  readonly key: string;
  generateProposal(request: AssistantModelRequest): Promise<AssistantModelResult>;
}
```

The provider gateway will own credential resolution, timeouts, retries, model selection, token limits, redaction, response parsing, usage accounting, and provider telemetry. No provider adapter is implemented yet.

## Proposal Lifecycle

```text
requested
  -> proposed
  -> awaiting_confirmation
  -> confirmed
  -> awaiting_approval (sensitive actions only)
  -> approved
  -> applying
  -> applied
```

Terminal or alternate states:

```text
rejected | denied | failed | expired | cancelled | superseded
```

Required concurrency rules:

- Proposals include target record IDs and expected version/update timestamps.
- Application fails safely if the target changed after the proposal was generated.
- Confirmation and application use idempotency keys.
- Expired proposals must be regenerated from current context.
- Partial multi-action application is prohibited unless the action schema explicitly defines compensating behavior.

## Future Schema

Implement in an additive migration only after roadmap approval. Suggested tables:

### `assistant_sessions`

Tenant/location scope, requesting user, status, purpose, and timestamps. Sessions must not grant permissions beyond the initiating user's current membership.

### `assistant_interactions`

User request, assistant explanation, redacted context manifest, provider-neutral execution metadata, and safety classification. Store rendered text separately from authoritative structured proposals.

### `assistant_context_snapshots`

Source entity type, entity ID, version marker, field allowlist version, content digest, and retrieval timestamp. Prefer references and hashes over duplicating sensitive communication content.

### `assistant_action_proposals`

Action type, schema version, organization/location/user scope, target references, structured arguments, rendered summary, risk level, required role, state, expiry, idempotency key, and optimistic concurrency markers.

### `assistant_proposal_items`

Ordered atomic changes and before/after values. Sensitive values require redaction rules. Items make diffs reviewable without parsing model prose.

### `assistant_confirmations`

Proposal ID, confirming user, confirmed proposal digest, confirmation method, timestamp, IP address, and user agent. Confirmation applies only to the exact reviewed digest.

### `assistant_approval_requests`

Proposal ID, required approver role, status, reviewer, decision reason, and timestamps. Profile changes should reference existing profile revision review records rather than duplicate their authority.

### `assistant_action_events`

Append-only lifecycle ledger containing actor type, actor user, event type, proposal digest, safe metadata, correlation ID, and timestamp. This supplements `audit_logs`; it does not replace platform audit history.

### `assistant_provider_runs`

Future operational metadata only: provider key, model alias, policy version, prompt-template version, latency, token counts, status, and redacted error classification. Provider secrets and raw credentials are prohibited.

## RLS And Authorization

All assistant tables must have RLS at creation.

- Users may read sessions and proposals only for locations they can access.
- A user may confirm only their own visible proposal and only while their membership remains active.
- Required role checks use database-backed organization/location memberships, never signup metadata or model claims.
- Staff should initially receive explain-only access and may propose personal task drafts where policy allows.
- Managers may confirm low-risk location-scoped drafts.
- Owners/admins may confirm broader organization or settings proposals.
- Platform operators remain responsible for platform approval and activation actions already reserved to them.
- Provider runs and internal safety diagnostics are not directly tenant-readable.
- Direct authenticated inserts or updates to proposal state, approvals, or application events are revoked; transitions occur through security-definer RPCs with explicit checks.

## Initial Action Catalog

### Business AI Profile

Allowed future proposals:

- Explain profile health or differences between working and approved revisions.
- Create a new working revision from the current approved revision.
- Propose field changes with a structured diff.
- Save confirmed changes only to a working draft.
- Submit a confirmed draft into the existing review workflow.

Never allowed:

- Editing approved or active revisions in place.
- Approving or activating a revision through model authority.
- Skipping the current profile review and activation controls.

### Communication Hub

Allowed future proposals:

- Summarize a conversation using permitted excerpts.
- Propose a human reply draft.
- Propose assignment, follow-up, or task creation.

Never allowed initially:

- Sending a message automatically.
- Overriding consent or opt-out.
- Changing delivery history, provider events, or message records.

Sending a proposed reply should remain a distinct user-confirmed Communication Hub command with current entitlement, consent, endpoint, and role checks.

### Tasks

Allowed future proposals:

- Create a task draft.
- Propose due date, priority, assignee, or status changes.

Application requires confirmation and current permission checks. Reassignment outside the selected tenant/location is forbidden.

### Settings

Allowed future proposals must use a field allowlist and typed setting commands. Security, billing, authentication, integration credentials, external webhooks, service activation, and destructive settings are always approval-required or forbidden.

## Sensitive Action Classification

Always approval-required:

- Profile submission, approval, activation, or changes affecting runtime behavior.
- Service activation, pause, cancellation, or entitlement-affecting settings.
- Organization-wide settings and user/role changes.
- Communication consent changes.
- Integration, webhook, credential, billing, retention, or deletion changes.
- Bulk operations or changes affecting multiple locations.

Initially forbidden:

- Permanent deletion.
- Secret rotation or credential display.
- Direct payment or subscription changes.
- User impersonation.
- Automatic outbound communication.
- Executing arbitrary SQL, HTTP requests, or user-supplied code.

## Services And Routes

Future server-only services:

- `AssistantContextGateway`
- `AssistantPolicyEngine`
- `AssistantProposalService`
- `AssistantApprovalService`
- `AssistantApplicationGateway`
- `AssistantProviderRegistry`
- `AssistantAuditService`

Future routes should be narrow and resource-oriented:

- `POST /api/assistant/sessions`
- `POST /api/assistant/sessions/:id/proposals`
- `GET /api/assistant/proposals/:id`
- `POST /api/assistant/proposals/:id/confirm`
- `POST /api/assistant/proposals/:id/reject`
- `POST /api/assistant/proposals/:id/request-approval`
- `POST /api/assistant/approvals/:id/decide`

There should be no generic `execute-tool` or arbitrary mutation endpoint.

## Delivery Sequence

### Phase 0: Contracts And Threat Model

- Finalize action taxonomy, risk levels, role matrix, context field allowlists, retention rules, and provider-neutral interfaces.
- Threat-model prompt injection, cross-tenant context leakage, confused-deputy attacks, stale proposals, replay, over-broad tool execution, and sensitive-data disclosure.
- No model provider.

### Phase 1: Proposal Ledger Without AI

- Add RLS-protected proposal, confirmation, approval, event, and context-manifest tables.
- Implement deterministic sample proposals created by application code.
- Prove confirmation digest binding, expiry, idempotency, optimistic concurrency, and audit completeness.

### Phase 2: One Safe Vertical Slice

- Start with Business AI Profile working-draft suggestions.
- The assistant may create a proposed diff; confirmation may create or update only a working revision.
- Existing submission, review, approval, and activation workflows remain authoritative.

### Phase 3: Provider Gateway

- Add the first provider adapter behind `AssistantModelProvider`.
- Use structured-output validation, redacted context, strict timeouts, no provider tools, and no mutation capability.
- Add a second fake or alternate adapter contract test to prove provider neutrality.

### Phase 4: Additional Proposal Types

- Communication reply drafts and follow-up proposals.
- Task drafts and task-change proposals.
- Allowlisted settings proposals.
- Expand only after production telemetry and security review of the profile slice.

## Required Tests Before Any Provider

- Cross-organization and cross-location RLS denial.
- Role downgrade or membership removal between proposal and confirmation.
- Target version changed between proposal and application.
- Confirmation digest mismatch and replay rejection.
- Proposal expiry and idempotent retry.
- Approved/live profile rows remain unchanged.
- Sensitive actions cannot bypass approval.
- Rejected and failed proposals remain auditable.
- Provider output cannot select an unregistered action or inject arbitrary arguments.
- Context allowlists exclude secrets and unauthorized Communication Hub content.
- Every lifecycle transition produces an assistant event and platform audit entry where applicable.

## Operational Requirements

- Feature flag by environment, organization, and location.
- Per-user and per-tenant rate limits.
- Request, proposal, confirmation, approval, and application correlation IDs.
- Metrics for proposal acceptance, rejection, stale conflicts, approval latency, failures, and policy denials.
- Kill switch that disables proposal generation and application independently.
- Configurable retention and redaction for interaction content.
- No model training or provider data retention without an explicit customer-facing policy and contractual review.

## Launch Gate

The Customer AI Assistant is not ready for implementation or customer exposure until Hosted SMS Operational Validation is complete and the following are approved:

- Action and permission matrix.
- Data retention and privacy policy.
- Threat model and security review.
- Proposal/approval schema migration.
- One non-AI deterministic vertical slice.
- Provider procurement and data-processing review.

The architectural invariant is simple: models may recommend; deterministic, tenant-aware platform services decide and apply.
