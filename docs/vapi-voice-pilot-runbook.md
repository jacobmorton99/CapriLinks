# Vapi Voice Pilot Runbook

## Scope

This runbook governs the Vapi-provider voice pilot: a feature-flagged,
single-location, internal-only validation of the inbound voice architecture
(tenant resolution by receiving number, approved-profile-only content,
plan-gated capabilities, transient assistant compilation, safe fallback).

It does **not** authorize general customer rollout, production voice traffic
for real customers, outbound voice, or any change to the existing SMS/missed-call
paths (`ingest_inbound_sms`, `ingest_missed_call`, `queue_ai_sms_reply`,
`app/api/webhooks/communications/{twilio,telnyx}/**`), all of which remain
completely untouched by this work. See "Production Rollout Gates" below for
what has to be true before this graduates past pilot status.

This work is a narrow, dated exception to
`docs/communications-future-channel-roadmap.md`'s Sequencing Rule (see that
file's "Narrow override (2026-07-10)" note) — it does not relax that rule for
any other deferred channel (voicemail, transcription, web chat, email,
WhatsApp, MMS).

## Architecture Decisions

Built 2026-07-10 after a full codebase architecture review, cross-checked
against a second independent review, with disputed claims verified directly
against live Vapi documentation rather than trusted from either source. Key
decisions, in case they need to be revisited:

1. **Vapi-managed numbers for the pilot, not Twilio-owned ones.** Vapi
   directly provisions US numbers (up to 10 free per wallet), so the pilot
   does not depend on resolving CapriLinks' Twilio account's Direct→ISV
   reclassification status. That reclassification remains a real,
   independent production dependency for later (see
   `twilio_isv_reclassification_needed` in project memory) — it governs
   whether CapriLinks can hand out *Twilio-owned* numbers at scale, which is
   a separate question from whether this pilot can run today.
2. **Tenant resolution keys off the receiving E.164 number, not a
   Vapi-specific phone-number ID.** Mirrors exactly how
   `ingest_inbound_sms`/`ingest_missed_call` already resolve
   `communication_endpoints` for SMS and missed-call voice. Chosen over
   keying off `phoneNumberId` because the exact JSON path for that ID inside
   Vapi's `assistant-request` payload could not be fully confirmed from their
   docs (see "Known Unverified Payload Fields"), while the receiving number
   itself is far more likely to be present at a predictable path in any
   telephony webhook.
3. **`channel = 'phone'` is reused, not a new channel value.** A missed call
   and a live AI-answered call are the same communication medium; they
   differ in outcome. That distinction lives in the new
   `call_sessions.call_type`/`call_sessions.status` enums instead of a
   second channel value.
4. **`ingestInboundMessage` (SMS ingestion) is deliberately untouched.**
   Voice call sessions have different lifecycle/retry/transfer semantics
   than SMS messages; forcing voice through the message-ingestion
   abstraction would have been the wrong shape. Voice gets its own service
   (`lib/ai-voice/inbound-call.ts`) that reuses shared helpers
   (`communication_endpoints` lookup pattern, `provider_events` idempotency,
   `has_active_communication_entitlement`/`check_entitlement`) without
   routing through the SMS-specific function.
5. **Capability gating is a code-defined matrix
   (`lib/ai-voice/capabilities.mjs`), checked fresh at tool-execution time,
   never trusted from a cached assistant config.** The existing
   `activated_service_type` entitlement enum (`communication_hub`,
   `ai_front_desk`, `ai_business_operations`) is coarse — one boolean per
   tier — and does not distinguish "Pro+ is active" from "scheduling
   specifically is active." Rather than adding new entitlement schema before
   the pilot has proven anything, capabilities are derived from
   `plan_code`/`subscription_status` in code, with an escape hatch
   (`entitlements.voice_capability_overrides`) for later per-org exceptions
   without a schema change.
6. **The compiled CapriLinks runtime contract is a cache, never an authority.**
   It is fingerprinted on every input that should invalidate it — profile
   revision, resolved package, subscription status, effective capabilities,
   transfer destination, CapriLinks configuration version, model-policy
   decision, and temporary transport-compatibility version — not just
   profile approval. Executable tools remain disabled in Phase 1.
7. **CapriLinks owns the runtime contract and projects it to Vapi.** The
   approved profile, package-independent Worker identity, package,
   capabilities, configuration version, and resolved model policy are
   compiled into `caprilinks.voice_runtime`. A narrow adapter derives the
   transient Vapi assistant JSON from that contract. A saved Vapi assistant
   or its UUID may be retained as external metadata, but neither is the
   runtime source of truth or CapriLinks configuration-version identifier.
8. **Routing and authorization failures fail closed; only internal failures
   degrade to the minimal message-taking assistant.** `endpoint_not_found`,
   `not_entitled`, and missing required voice configuration all return the
   same generic 404 without an assistant body, so an unknown or unauthorized
   number never receives a live fallback assistant. An assistant request whose
   call identity cannot be parsed returns 400. After routing and authorization
   succeed, transient profile-fetch/compiler failures may still use
   the canonical fallback runtime from `lib/ai-voice/config-compiler.mjs`.
9. **Post-call event processing is a deliberate stub for this phase.**
   `processVapiCallEvent` only logs non-`assistant-request` server messages
   (end-of-call-report, status-update, etc.) into `provider_events` for
   later inspection. Full conversation/lead/notification wiring is phased in
   after the inbound assistant-request path is proven against real call
   traffic, not built simultaneously with it.

## Current Status (2026-07-10)

- Code-complete, not live. No Vapi API credentials exist in any environment
  configuration this repository has access to.
- Migration `202607100002_ai_voice_pilot_foundation.sql` applied and
  verified against the local dev database only. Not yet applied to hosted
  Supabase.
- No Vapi phone number has been provisioned. The previously inspected saved
  Vapi assistant exists but has no phone number attached and is not the
  CapriLinks runtime source of truth.
- `VAPI_VOICE_PILOT_ENABLED` is unset/false everywhere — the webhook route
  404s until this is explicitly set to `"true"`.
- Zero real Vapi webhook traffic has ever been received or inspected by this
  codebase. The payload field paths in `lib/ai-voice/parse-webhook.mjs` and
  the signature header names in
  `lib/communications/providers/vapi-signature.mjs` are best-effort
  defaults, not confirmed. Do not treat them as verified — see "Known
  Unverified Payload Fields."

## Go-Live Gates (Pilot)

### 1. Environment Variables

Configure these in the target environment (local `.env.local` for initial
testing; the hosting platform's encrypted secret store for anything beyond
that):

```dotenv
VAPI_VOICE_PILOT_ENABLED=false   # set to exactly "true" to enable the route at all
VAPI_WEBHOOK_SECRET=<secret configured on the Vapi phone number's Server URL credential>
VAPI_ACCOUNT_REFERENCE=<Vapi org/workspace identifier — used as communication_endpoints.provider_account_reference>

# Primary CapriLinks-owned model policy selection.
AI_VOICE_MODEL_POLICY=receptionist_balanced

# Temporary development/emergency model compatibility overrides.
AI_VOICE_MODEL_PROVIDER=
AI_VOICE_MODEL=

# Legacy Vapi compatibility settings. These do not define the canonical
# Worker identity, model policy, or CapriLinks runtime configuration version.
VAPI_MASTER_MODEL_PROVIDER=      # default: openai
VAPI_MASTER_MODEL=               # default: gpt-4.1-mini
VAPI_MASTER_VOICE_PROVIDER=      # default: vapi
VAPI_MASTER_VOICE_ID=            # default: elliot
VAPI_MASTER_TRANSCRIBER_PROVIDER=# default: deepgram
VAPI_MASTER_TRANSCRIBER_MODEL=   # default: nova-3
VAPI_MASTER_TRANSCRIBER_LANGUAGE=# default: multi
VAPI_MASTER_TEMPLATE_VERSION=    # optional cache-compatibility salt only
```

Also documented in `.env.example` and `.env.local.example`. Never commit a
real `VAPI_WEBHOOK_SECRET` or `VAPI_ACCOUNT_REFERENCE` value. `VAPI_WEBHOOK_SECRET`
must exactly match whatever credential is configured on the Vapi phone
number's Server URL — see "Vapi Setup Instructions" below for choosing which
Vapi auth mechanism to configure.

### 2. Migration

`supabase/migrations/202607100002_ai_voice_pilot_foundation.sql` — purely
additive:

- `call_session_type` enum: `ai_answered`, `transferred`, `message_taken`, `missed`, `voicemail`, `abandoned`
- `call_session_status` enum: `ringing`, `in_progress`, `transferring`, `completed`, `failed`
- `call_sessions` table — one row per Vapi call, unique on `(provider_key, provider_call_id)`, RLS enabled with **no policies** (service-role only for this phase — no admin UI reads it yet)
- `voice_assistant_configs` table — one cached compiled config per location, unique on `location_id`, RLS enabled with **no policies**
- `resolve_voice_assistant_request(...)` — `security definer` RPC, granted to `service_role` only, mirrors `ingest_missed_call`'s tenant-resolution/idempotency shape, re-checks `has_active_communication_entitlement` and `check_entitlement(org, 'ai_front_desk', location)` itself

Apply to hosted Supabase the same way every other migration in this repo is
applied. Verified applied cleanly against the local dev database
(`supabase_db_business-ai-control-center`) on 2026-07-10.

### 3. Vapi Account and Number Setup

1. In the Vapi dashboard, provision one US phone number directly through
   Vapi (free tier — up to 10 per wallet, no Twilio account needed for this
   pilot). Record the E.164 number and Vapi's internal phone-number ID.
2. Set that number's **Server URL** to
   `https://<your-domain>/api/webhooks/communications/vapi/assistant-request`.
3. Configure the Server URL credential in the Vapi dashboard with **exactly**
   these settings — confirmed 2026-07-10 directly from the credential
   configuration screen, and the code now matches them exactly (see
   `lib/communications/providers/vapi-signature.mjs` and the webhook route):

   | Setting | Value |
   |---|---|
   | Algorithm | SHA256 |
   | Signature Header | `x-signature` |
   | Timestamp Header | `x-timestamp` |
   | Include Timestamp | enabled (required) |
   | Payload Format | `{timestamp}.{body}` |
   | Signature Encoding | Hex |
   | Secret is Base64 | disabled (plain text) |
   | Signature Prefix | blank |

4. Whatever secret you configure, set it as `VAPI_WEBHOOK_SECRET`. Do not
   commit it or paste it anywhere outside the Vapi dashboard and your
   secret store.
5. Do **not** attach a fixed `assistantId` to the number — leaving it unset
   is what triggers Vapi to send the `assistant-request` server message this
   pilot's webhook handles.

The only remaining unconfirmed detail about this credential is the
**unit of the timestamp** (assumed milliseconds since epoch, matching
`Date.now()`) — see "Known Unverified Payload Fields."

### 4. Database Endpoint Provisioning

Provision through an audited administrator SQL session, mirroring the SMS
runbook's pattern exactly (`docs/hosted-sms-operational-runbook.md`, "5.
Database Endpoint Provisioning"):

```sql
begin;

insert into public.communication_endpoints (
  organization_id,
  location_id,
  activated_service_id,
  channel,
  normalized_address,
  display_name,
  provider_key,
  provider_account_reference,
  external_reference,
  status,
  capabilities
) values (
  '<organization-id>',
  '<location-id>',
  '<active-ai_front_desk-service-id>',
  'phone',
  '<vapi-number-e164>',
  '<location-name> Voice (Vapi pilot)',
  'vapi',
  '<VAPI_ACCOUNT_REFERENCE value>',
  '<vapi-phone-number-id>',
  'active',
  '{"transfer_destination": "<optional E.164 number for human_handoff, or omit>"}'::jsonb
);

select public.has_active_communication_entitlement('<location-id>');
select public.check_entitlement('<organization-id>', 'ai_front_desk', '<location-id>');
select * from public.get_active_business_ai_profile_revision('<location-id>');

rollback; -- Change to commit only after all three verification queries return valid results.
```

The test location must have `ai_front_desk` entitlement active (Pro tier or
above) and an **approved** Business AI Profile revision — the pilot will
silently fall back to the minimal message-taking assistant for any location
missing either, by design (see Architecture Decision 8).

`capabilities->>'transfer_destination'` is this pilot's convention for a
single per-location transfer number — no new column was added for it since
`communication_endpoints.capabilities` already exists and is used the same
way elsewhere (`capabilities->>'outbound'`, `capabilities->>'a2p_10dlc_status'`).
It supports exactly one destination per location today, not
per-scenario routing (e.g. "urgent → owner, scheduling → office manager") —
that would need schema work if/when the pilot graduates.

### 5. Enable the Route

Set `VAPI_VOICE_PILOT_ENABLED=true` in the target environment and redeploy
(or restart the dev server). The route returns HTTP 404 for any request
while this is unset — confirm the 404 behavior before enabling, to prove the
flag actually gates the route.

## Known Unverified Payload Fields

**Update 2026-07-10:** the webhook signature/authentication settings (header
names, payload format, encoding, secret format, prefix, timestamp
requirement) listed as unverified in the original version of this section
have since been **confirmed directly from the Vapi dashboard credential
configuration** and the code now matches them exactly — see "Vapi Account
and Number Setup" above and `lib/communications/providers/vapi-signature.mjs`.
Regression tests for all of it live in `tests/ai-voice-pilot.test.mjs`. What
remains genuinely unverified is narrower now:

- **Exact JSON path to the receiving phone number inside the request body.**
  `lib/ai-voice/parse-webhook.mjs` tries `message.phoneNumber.number`,
  `message.call.phoneNumber.number`, and `call.to` in that order — none
  confirmed as Vapi's actual field name from documentation alone. This is
  independent of the (now-confirmed) signature settings above; it concerns
  what's *inside* the verified body, not how the body is authenticated.
- **Exact JSON path to the caller's number.** Tries `message.call.customer.number`
  and `call.from`.
- **`phoneNumberId` nesting** (`message.phoneNumber.id` vs. `message.call.phoneNumberId`)
  — captured best-effort for reference/debugging only; it is never the
  tenant-resolution join key (the E.164 number is), so a wrong guess here
  degrades to a missing debug field, not a routing failure.
- **The unit of the timestamp header** (assumed milliseconds since epoch,
  matching `Date.now()`) — the confirmed dashboard settings didn't specify
  seconds vs. milliseconds. If Live Verification shows a 10-digit
  (seconds) timestamp instead of 13-digit (milliseconds), adjust
  `isVapiTimestampFresh`'s comparison in `vapi-signature.mjs` accordingly —
  a wrong unit here would make every request look either always-stale or
  always-fresh, so this is worth checking explicitly in step 1 below.

If the body field paths are wrong, the request now fails closed with 400
because the receiving endpoint cannot be authorized. It does not receive the
minimal assistant. A timestamp-unit mismatch rejects a legitimate request
with 403, so check both the timestamp unit and identity paths first during
Live Verification.

## Live Verification Checklist

Run against **one real test call** to a real Vapi-provisioned number, before
trusting this with anything beyond that single test line:

1. Place a call to the provisioned Vapi number. Capture the raw webhook
   request (headers + body) your server actually received — temporarily log
   it if needed, then remove the logging.
2. Confirm the signature verification step passed (no 403). The header
   names, payload format, and encoding are confirmed settings as of
   2026-07-10 (see "Vapi Account and Number Setup"), so a 403 here most
   likely means either `VAPI_WEBHOOK_SECRET` doesn't match what's configured
   in the Vapi dashboard, or the timestamp-unit assumption is wrong (see
   "Known Unverified Payload Fields") — check both before assuming the
   header/payload-format settings themselves are the problem.
3. Confirm `extractAssistantRequestFields` in `parse-webhook.mjs` actually
   resolved `callId`/`toNumber`/`fromNumber` from the real payload shape —
   compare the captured payload's real field paths against the function's
   assumptions and correct them if they differ.
4. Confirm the call resolved to the correct `communication_endpoints` row
   (check `call_sessions` — a row should exist with the right
   `organization_id`/`location_id`).
5. Confirm the AI answered using real profile content (greeting, hours, or
   an FAQ specific to the test location's approved revision), not the
   fallback assistant.
6. Confirm `voice_assistant_configs` has one row for the test location with
   a non-null `compiled_config`.
7. Place a second call and confirm `call_sessions` still has only one row
   for the same `provider_call_id` (idempotency) and that the cached config
   was reused rather than recompiled (check `compiled_at` didn't change).
8. Exercise both failure classes in a safe test environment. A to-number with
   no matching `communication_endpoints` row and a not-entitled location must
   both receive the same generic 404 with no assistant. Separately simulate a
   transient internal failure after successful routing/authorization and
   confirm only that path receives the minimal message-taking assistant.
9. Confirm total response time from Vapi's `assistant-request` to your
   response is comfortably under the 7.5-second budget (target: well under
   1 second for the compiled-cache-hit path).
10. Confirm the compiled assistant advertises no external action tools in this
    pilot slice. Tool execution endpoints do not exist yet; entitlement alone
    must not cause `human_handoff`, scheduling, CRM, workflow, or follow-up
    tools to appear. When a real endpoint is implemented later, verify that
    calling it on a Standard-tier test location is denied server-side even
    if attempted.

## Rollback

1. Set `VAPI_VOICE_PILOT_ENABLED=false` (or unset it) and redeploy — the
   webhook route immediately 404s regardless of what Vapi sends.
2. In the Vapi dashboard, detach or delete the Server URL from the pilot
   phone number, or delete the number itself, to stop Vapi from attempting
   delivery.
3. Set the pilot `communication_endpoints` row(s) to `status = 'paused'`.
4. Preserve `call_sessions`, `voice_assistant_configs`, and `provider_events`
   rows — do not delete pilot data; it's needed to diagnose whatever
   triggered the rollback.
5. Do not reverse the additive migration
   (`202607100002_ai_voice_pilot_foundation.sql`) if it has been applied to
   an environment with any real data in the new tables.
6. Rotate `VAPI_WEBHOOK_SECRET` if a compromise or leaked secret is
   suspected.
7. This rollback cannot affect SMS/missed-call — `ingestInboundMessage` and
   the Twilio/Telnyx webhook routes are untouched by this pilot, so no
   parallel SMS rollback is ever required alongside this one.

## Production Rollout Gates

The pilot's narrow sequencing-rule override (see
`docs/communications-future-channel-roadmap.md`) explicitly does **not**
extend to production. Before this graduates past a single feature-flagged
test location, all of the following must be true — this list intentionally
mirrors the rigor of the hosted SMS runbook's own Launch Decision gate:

- [x] Webhook signature/authentication settings (headers, payload format,
      encoding, secret format, prefix, timestamp requirement) — confirmed
      2026-07-10 from the Vapi dashboard credential, code matches, 7
      regression tests in `tests/ai-voice-pilot.test.mjs`.
- [ ] All remaining items in "Known Unverified Payload Fields" above
      (body field paths, timestamp unit) have been confirmed against real
      traffic and the code updated to match (no remaining
      `TODO(verify-live)` comments in `parse-webhook.mjs`).
- [ ] Twilio Direct→ISV reclassification status is resolved or explicitly
      judged irrelevant to the final number-sourcing strategy (Vapi-managed
      vs. Twilio-owned-and-imported).
- [ ] Vapi's bulk-provisioning terms are understood: business verification
      requirements, number ownership/portability, pricing beyond the free
      tier, and whether Vapi's platform agreement permits CapriLinks to
      provision numbers on behalf of client businesses at all.
- [ ] Post-call event processing (`processVapiCallEvent`) is built out
      beyond the current logging stub — real conversation/lead/notification
      creation from `end-of-call-report` events.
- [ ] Capability enforcement has been load/adversarially tested beyond unit
      tests — confirmed no path exists where a caller or a compromised/stale
      cached config can trigger a tool the location's actual current plan
      doesn't grant.
- [ ] An admin UI or at least a query path exists for `call_sessions` review
      — this pilot phase deliberately ships with no UI (RLS enabled, zero
      policies, service-role only).
- [ ] Reliability/observability: alerting on webhook signature failures,
      fallback-assistant rate, and `assistant-request` latency approaching
      the 7.5s budget.
- [ ] Per-location transfer configuration has been decided: is one
      `transfer_destination` per location sufficient for production, or is
      scenario-specific routing (urgent vs. scheduling, per ChatGPT's
      original example) required before real customers use this.
- [ ] The existing SMS/A2P production gates in
      `docs/hosted-sms-operational-runbook.md` remain independently
      satisfied — this runbook does not relax or substitute for those.

Until every box above is checked, this system is pilot-only: code-complete
and locally verified, not live, and not authorized for any real customer's
inbound calls.
