# Hosted SMS Operational Runbook

## Scope

This runbook activates the existing Twilio SMS proving path, and documents Telnyx
as an additive secondary SMS provider available through the same provider-neutral
adapter registry (`lib/communications/providers/registry.ts`). Twilio remains the
default/primary provider for every existing location. Telnyx is opt-in per
`communication_endpoints` row (`provider_key='telnyx'`) and is not enabled for any
location until it has been proven through this same runbook. This runbook does not
authorize phone, voicemail, transcription, email, web chat, WhatsApp, MMS, or AI
response work, and does not authorize automatic outbound fallback or inbound
failover between providers — those remain deferred until Telnyx has independent
production telemetry.

## Multi-Tenant A2P Registration Model

CapriLinks is an ISV/SaaS platform sending SMS on behalf of many independent client
businesses, not a single business sending its own traffic. This changes the A2P 10DLC
model from what a single-business Twilio account would use:

- The CapriLinks Brand/Campaign registration covers **CapriLinks-owned messaging
  only** (e.g., CapriLinks' own operational/internal notifications). It does not, and
  cannot, cover SMS sent on behalf of a client business's number.
- **Each client business requires its own separate A2P 10DLC Brand and Campaign
  registration**, submitted and approved independently through Twilio (or Telnyx for
  locations on that provider). There is no way to onboard a new client's SMS traffic
  by reusing CapriLinks' own approved campaign.
- Once a client's own Standard (or Low-Volume Standard) campaign is approved, that
  *same client's* campaign can support **multiple numbers without a new campaign
  review per number** — a multi-location client under one campaign needs only one
  approval, not one per location. This does not extend across different client
  businesses; each business's campaign is independent.
- **Sole Proprietor campaigns are limited to a single 10DLC number** and must not be
  the default onboarding path — they block a client from adding a second
  location/number later without re-registering under a Standard campaign. Default new
  client registrations to Standard (or Low-Volume Standard where eligible).
- Number provisioning (attaching a purchased/ported number to an approved campaign)
  can still take hours after the campaign itself is approved — campaign approval does
  not mean the number is immediately live.
- **Production outbound SMS activation is a managed setup/readiness step for each
  client, not an instant switch.** Do not promise a customer instant production
  outbound SMS at signup — A2P registration and carrier review time sits on the
  critical path for every new client, not just the first one.

**While a given client's A2P registration is pending**, the following can still be
completed for that client without waiting on carrier approval: Business AI Profile
review, endpoint provisioning (`outbound=false`, `a2p_10dlc_status="pending"`),
internal/staff testing, inbound SMS handling, Communication Hub dashboard setup, and
`test_allowlist`-mode checks against verified test recipients. Only production
outbound SMS is blocked.

## Current Status

- Hosted Supabase project: `oxczqhbhpxrsmqezywwb`.
- Local migrations through `202606130006` are the schema source of truth.
- Reconfirm hosted migration synchronization and zero drift after applying `202606130006_sms_outbound_safety_gate.sql`.
- Vercel is the selected production hosting platform; the production URL is not deployed yet.
- Twilio credentials, a public webhook origin, worker secret, and provisioned number are not present in local configuration.
- Do not put local demo seed data into hosted Supabase.

## Go-Live Gates

### 1. Production Application

- Select and document the production hosting platform and owner.
- Deploy the current production build behind HTTPS.
- Record the canonical origin, for example `https://app.example.com`.
- Confirm `GET /login` and `/auth/callback` are reachable over HTTPS.
- Keep `BACC_ENABLE_DEV_ADMIN=false` and `BACC_ENABLE_DEV_CUSTOMER=false`.

### 2. Environment Variables

Configure these in the hosting platform's encrypted secret store:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://oxczqhbhpxrsmqezywwb.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<hosted publishable or anon key>
SUPABASE_SERVICE_ROLE_KEY=<hosted service-role key>
TWILIO_ACCOUNT_SID=<AC...>
TWILIO_AUTH_TOKEN=<secret>
TWILIO_WEBHOOK_BASE_URL=https://app.example.com
# Optional secondary provider. Leave unset until a location is deliberately
# switched to provider_key='telnyx'.
TELNYX_API_KEY=<secret>
TELNYX_MESSAGING_PROFILE_ID=<messaging profile id>
TELNYX_PUBLIC_KEY=<Ed25519 webhook public key, base64>
TELNYX_WEBHOOK_BASE_URL=https://app.example.com
COMMUNICATION_SMS_OUTBOUND_MODE=disabled
COMMUNICATION_SMS_TEST_ALLOWLIST=
COMMUNICATION_WORKER_SECRET=<at least 32 random bytes>
CRON_SECRET=<independent secret with at least 32 random bytes>
BACC_ENABLE_DEV_ADMIN=false
BACC_ENABLE_DEV_CUSTOMER=false
```

Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` may be public. Store `TWILIO_AUTH_TOKEN`, `TELNYX_API_KEY`, and `TELNYX_PUBLIC_KEY` only in Vercel encrypted environment variables. Never store any of them in Supabase tables, endpoint capabilities, integration metadata, logs, or chat.

Outbound mode policy:

- `disabled`: default and required while configuring inbound SMS. The worker returns before creating a database client or claiming work.
- `test_allowlist`: limited to exact E.164 entries in `COMMUNICATION_SMS_TEST_ALLOWLIST` and endpoints with `capabilities.test_outbound=true`. Use only under an approved controlled-test procedure.
- `production`: requires `capabilities.outbound=true`, `capabilities.a2p_10dlc_status="approved"`, an active endpoint, an active Communication Hub service, entitlement, and consent.

### 3. Twilio Account and Number

- Enable MFA and least-privilege console access.
- Confirm billing, geographic permissions, spend alerts, and incident contacts.
- Complete required A2P 10DLC, toll-free verification, or country-specific registration before production outbound or customer traffic. Per the multi-tenant model above, this is a **separate Brand/Campaign registration per client business** — not a one-time registration reused across clients.
- Purchase or port one SMS-capable number.
- Record its E.164 number, Phone Number SID, Account SID, and approved messaging use case.
- Confirm the account SID matches `TWILIO_ACCOUNT_SID`.

### 3b. Telnyx Account and Number (secondary, optional)

Only required for the location(s) being deliberately switched to Telnyx.

- Enable MFA and least-privilege portal access.
- Confirm billing, spend alerts, and incident contacts.
- Complete required A2P 10DLC (or equivalent) registration before production outbound or customer traffic — this registration does not transfer automatically from Twilio and must be completed independently with Telnyx.
- Purchase or port one SMS-capable number into a messaging profile.
- Record its E.164 number, Telnyx messaging profile ID, and approved messaging use case.
- Retrieve the Ed25519 webhook public key from the Telnyx portal and set it as `TELNYX_PUBLIC_KEY`.
- Confirm the messaging profile ID matches `TELNYX_MESSAGING_PROFILE_ID`.

### 4. Supabase Auth

- Set the hosted Site URL to the canonical production origin.
- Add exactly `https://app.example.com/auth/callback` to redirect URLs.
- Retain `http://127.0.0.1:3000/auth/callback` and `http://localhost:3000/auth/callback` for local development.
- Avoid broad production wildcards.

### 5. Database Endpoint Provisioning

Provision through an audited administrator SQL session. Replace every placeholder and verify tenant IDs before commit.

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
  '<active-communication-hub-service-id>',
  'sms',
  '<twilio-number-e164>',
  '<location-name> SMS',
  'twilio',
  '<twilio-account-sid>',
  '<twilio-phone-number-sid>',
  'active',
  '{"sms":true,"inbound":true,"outbound":false,"test_outbound":false,"delivery_receipts":true,"a2p_10dlc_status":"pending"}'::jsonb
);

select public.has_active_communication_entitlement('<location-id>');
select * from public.get_active_business_ai_profile_revision('<location-id>');

rollback; -- Change to commit only after both verification queries return valid results.
```

Keep `outbound=false` while A2P is pending. The database rejects `outbound=true` unless `a2p_10dlc_status` is `approved`. A controlled allowlist test additionally requires an audited endpoint update setting `test_outbound=true`; revert it to `false` immediately after testing.

To provision a Telnyx endpoint instead, use `provider_key='telnyx'` and set
`provider_account_reference` to the Telnyx messaging profile ID instead of a
Twilio Account SID. Everything else in this statement is unchanged — the
schema and RPCs are provider-neutral.

### 6. Webhooks

Configure the Twilio number:

- Incoming message: `POST https://app.example.com/api/webhooks/communications/twilio/inbound`
- Delivery status callbacks are supplied by the application as `POST https://app.example.com/api/webhooks/communications/twilio/status`.
- Reject unsigned or invalidly signed requests.
- Confirm the canonical URL used by Twilio exactly matches `TWILIO_WEBHOOK_BASE_URL`.

Configure a Telnyx number (only for locations switched to Telnyx) on separate,
Telnyx-specific routes — these do not share the Twilio form parser:

- Incoming message: `POST https://app.example.com/api/webhooks/communications/telnyx/inbound`
- Delivery status callbacks: `POST https://app.example.com/api/webhooks/communications/telnyx/status`
- Telnyx signs the raw JSON body with Ed25519 (`telnyx-signature-ed25519` header) plus a `telnyx-timestamp` header. Requests with a missing signature, an invalid signature, or a timestamp more than 5 minutes old are rejected with HTTP 403.
- Confirm the canonical URL used by Telnyx exactly matches `TELNYX_WEBHOOK_BASE_URL`.

### 7. Worker Scheduling

The Vercel cron handler is implemented but must remain unscheduled until the live SMS smoke test passes. Use the protected internal processor for a single supervised smoke-test invocation. After that gate is approved, schedule this GET route at one-minute intervals:

```http
GET https://app.example.com/api/cron/communications/process
Authorization: Bearer <CRON_SECRET>
```

- Do not add or activate the Vercel cron schedule before smoke-test approval.
- Do not overlap worker invocations unnecessarily.
- Alert on non-2xx responses, dead letters, quarantine events, and growing pending depth.
- Check readiness before enabling the schedule:

```http
GET https://app.example.com/api/internal/communications/process
Authorization: Bearer <COMMUNICATION_WORKER_SECRET>
```

The readiness response reports `inboundReady`, `outboundReady`, and the non-secret outbound mode. It never contains secret values, allowlisted phone numbers, or message bodies. `ready: true` is required before scheduling the worker.

## Pre-A2P State

1. Keep `COMMUNICATION_SMS_OUTBOUND_MODE=disabled`.
2. Provision the endpoint with `inbound=true`, `outbound=false`, `test_outbound=false`, and `a2p_10dlc_status="pending"`.
3. Configure and verify signed inbound and status-callback webhooks.
4. Validate inbound persistence, tenant routing, idempotency, STOP/START handling, and inbox visibility.
5. Do not onboard customers, run public pilot traffic, schedule the worker, or send production outbound SMS.
6. If Twilio account status permits controlled outbound testing before A2P, obtain explicit operational approval first, use only verified test recipients, use `test_allowlist`, and keep cron disabled.

After that client's A2P campaign is approved, update the audited endpoint capabilities to `outbound=true` and `a2p_10dlc_status="approved"`, set the Vercel mode to `production`, redeploy, verify readiness, and perform one supervised smoke test through the internal processor before enabling cron. Each new client repeats this gate independently — see "Multi-Tenant A2P Registration Model" above.

## Live Smoke Test

1. Confirm A2P approval and the endpoint production capabilities before any real outbound test.
2. Send a unique inbound SMS from an approved test handset.
3. Verify one processed `provider_events` row and one inbound `messages` row.
4. Repeat the same provider event in a controlled test and verify idempotency.
5. Confirm the conversation appears only for the correct location.
6. Queue one human reply and invoke the protected internal processor once; do not enable cron.
7. Verify one outbox row, one delivery attempt, and a Twilio Message SID.
8. Wait for `sent` and `delivered` receipt progression.
9. Send `STOP`; verify current transactional consent is `opted_out` and outbound is blocked.
10. Send `START`; verify a new grant supersedes the opt-out.
11. Test an invalid webhook signature and require HTTP 403.
12. Pause the activated service and verify inbound/outbound entitlement enforcement.
13. Review audit logs and reliability events before declaring success, then separately approve cron enablement.

## Rollback

1. Set `COMMUNICATION_SMS_OUTBOUND_MODE=disabled` and redeploy.
2. Disable the worker schedule.
3. Set endpoint capabilities to `outbound=false` and `test_outbound=false`, then set the endpoint to `paused` if inbound must also stop.
4. Remove or disable the provider's inbound webhook (Twilio and/or Telnyx) only if inbound traffic must stop.
5. Preserve messages, provider events, attempts, outbox rows, audits, and reliability events.
6. Do not replay ambiguous/quarantined sends automatically.
7. Roll back the application release if required; do not reverse additive database migrations containing live data.
8. Rotate Twilio, Telnyx, worker, or service-role secrets if compromise is suspected.
9. Restore in this order: application, readiness check, endpoint, webhook, one supervised worker invocation, scheduled worker.

## Launch Decision

Hosted SMS is operational only after every gate is complete, readiness returns HTTP 200, and the live smoke test passes. Until then the system is code-complete but not live.
