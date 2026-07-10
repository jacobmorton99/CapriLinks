# Integrations Webhook Spec

> **Status: Future / spec-only / not currently implemented.**
> No migrations, outbox changes, UI, workers, or tests exist for this yet. This document
> captures the shape of a future generic outbound webhook layer so the design isn't
> re-derived from scratch later. Do not build against this doc until a real customer or
> internal GTM need justifies it (see "When to build" below).

## Why generic outbound webhooks, not bespoke CRM/FSM integrations

Prospective customers already run field service management (Service Fusion, Jobber,
Housecall Pro, ServiceTitan) or marketing/CRM platforms (GoHighLevel, Keap) for their own
operations. Those are integration targets, not competitors, and not current roadmap
dependencies. Building a bespoke connector per platform before any customer has asked
for one bets engineering time on a specific vendor's data model with no signal it's the
right one.

A generic outbound webhook (Zapier/Make "Catch Hook" compatible) reaches all of them
through one implementation: the customer points their own Zap/Make scenario at the
event, no per-platform code required on our side. It defers the "which CRM do we
support" question indefinitely instead of answering it prematurely.

## Proposed delivery mechanism

Reuse the existing `communication_outbox` pattern rather than building a parallel
system. `communication_outbox` already provides: `aggregate_type`/`aggregate_id`,
`event_type`, `payload` (jsonb), `idempotency_key`, and a claim/retry/backoff lifecycle
via `attempt_count`/`max_attempts`/`locked_at`/`locked_by`/`status`
(`claim_communication_outbox`, `complete_communication_outbox`, `fail_communication_outbox`,
`quarantine_communication_outbox`).

Proposed extension: new `event_type` values (e.g. `webhook.lead_captured`) inserted into
the same outbox. A new dispatcher worker claims rows destined for webhook delivery, signs
and POSTs the envelope to the subscribed URL, and completes/fails/quarantines the row
through the existing functions. No new retry or idempotency machinery — just a new
consumer of the outbox.

## Proposed `location_webhook_subscriptions` config

One row per location:

| column | notes |
|---|---|
| `location_id` | FK to `locations` |
| `target_url` | customer's Zapier/Make Catch Hook URL |
| `secret` | per-subscription signing secret, server-only |
| `subscribed_events` | `text[]` of event names the customer opted into |
| `is_active` | boolean kill switch |

Managed from the customer portal's [Integrations page](../app/(customer)/(product)/integrations/page.tsx)
(currently a "Coming Soon" placeholder) once built.

## Event envelope shape

```json
{
  "event": "lead.captured",
  "version": 1,
  "occurred_at": "2026-07-09T14:32:00Z",
  "organization_id": "...",
  "location_id": "...",
  "data": { }
}
```

`event`/`version` at the top level let a customer's Zap filter without parsing into
`data`. New fields should be additive so existing Zaps don't break; only bump `version`
on a breaking change.

## Tier mapping

- **Pro:** `lead.captured`, `conversation.qualified`, `conversation.handoff_requested`
- **Pro+:** `appointment.requested`, `conversation.closed`

**Standard does not depend on this layer.** Standard remains missed-call follow-up, SMS
conversations, lead capture, and notifications, with no third-party webhook push at that
tier.

## HMAC signing

Every delivery signed with two headers:

- `X-CapriLinks-Signature`: `sha256=<hmac(secret, raw_body)>`
- `X-CapriLinks-Timestamp`: request time, to allow the receiver to reject stale/replayed
  deliveries

## Retry / idempotency expectations

Inherited from `communication_outbox`: bounded retry with backoff via `attempt_count` /
`max_attempts`, permanent failures land in `quarantined` for manual review, and each
delivery carries an `idempotency_key` so a customer's downstream Zap can safely dedupe
retried deliveries.

## When to build

Only when a real paying customer or an internal GTM workflow specifically needs it — not
speculatively. Until then this stays a reference doc.
