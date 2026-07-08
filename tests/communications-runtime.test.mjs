import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { isBearerTokenAuthorized } from "../lib/communications/bearer-auth.mjs";
import {
  evaluateSmsOutboundPolicy,
  getSmsOutboundMode,
  parseSmsTestAllowlist
} from "../lib/communications/outbound-policy.mjs";
import { computeTwilioSignature, verifyTwilioSignature } from "../lib/communications/providers/twilio-signature.mjs";

const root = process.cwd();

test("Twilio webhook signatures use canonical sorted form fields", () => {
  const token = "test-auth-token";
  const url = "https://example.test/api/webhooks/communications/twilio/inbound";
  const fields = { To: "+15555550147", Body: "Hello", From: "+15555550999" };
  const signature = computeTwilioSignature(token, url, fields);

  assert.equal(verifyTwilioSignature(token, url, fields, signature), true);
  assert.equal(verifyTwilioSignature(token, url, { ...fields, Body: "Changed" }, signature), false);
});

test("communications provider secrets stay in server-only modules", async () => {
  const sources = await Promise.all([
    readFile(path.join(root, "lib", "communications", "providers", "twilio.ts"), "utf8"),
    readFile(path.join(root, "lib", "communications", "providers", "twilio-voice.ts"), "utf8"),
    readFile(path.join(root, "lib", "supabase", "admin.ts"), "utf8"),
    readFile(path.join(root, "lib", "communications", "service.ts"), "utf8")
  ]);
  for (const source of sources) assert.match(source, /^import "server-only";/);
  assert.doesNotMatch(sources.join("\n"), /NEXT_PUBLIC_(?:TWILIO|SUPABASE_SERVICE_ROLE|COMMUNICATION_WORKER)/);
});

test("Twilio Auth Token is never modeled as Supabase data or a public variable", async () => {
  const [migration, envExample, localEnvExample] = await Promise.all([
    readFile(path.join(root, "supabase", "migrations", "202606130006_sms_outbound_safety_gate.sql"), "utf8"),
    readFile(path.join(root, ".env.example"), "utf8"),
    readFile(path.join(root, ".env.local.example"), "utf8")
  ]);
  assert.doesNotMatch(migration, /TWILIO_AUTH_TOKEN|auth[_ ]?token/i);
  assert.doesNotMatch(`${envExample}\n${localEnvExample}`, /NEXT_PUBLIC_TWILIO/);
  assert.match(envExample, /COMMUNICATION_SMS_OUTBOUND_MODE=disabled/);
});

test("SMS outbound mode defaults closed and parses only exact E.164 test recipients", () => {
  assert.equal(getSmsOutboundMode(undefined), "disabled");
  assert.equal(getSmsOutboundMode("unexpected"), "disabled");
  assert.equal(getSmsOutboundMode("test_allowlist"), "test_allowlist");
  assert.deepEqual(
    parseSmsTestAllowlist("+15555550101, invalid, +15555550101, +442071838750"),
    ["+15555550101", "+442071838750"]
  );
});

test("SMS outbound policy separates test allowlisting from A2P-approved production", () => {
  const base = {
    recipient: "+15555550101",
    endpointStatus: "active",
    serviceActive: true,
    entitled: true,
    testAllowlist: ["+15555550101"]
  };
  assert.equal(evaluateSmsOutboundPolicy({ ...base, mode: "disabled", endpointCapabilities: {} }).allowed, false);
  assert.equal(evaluateSmsOutboundPolicy({
    ...base,
    mode: "test_allowlist",
    endpointCapabilities: { test_outbound: true, outbound: false, a2p_10dlc_status: "pending" }
  }).allowed, true);
  assert.equal(evaluateSmsOutboundPolicy({
    ...base,
    mode: "production",
    endpointCapabilities: { outbound: false, a2p_10dlc_status: "pending" }
  }).allowed, false);
  assert.equal(evaluateSmsOutboundPolicy({
    ...base,
    mode: "production",
    endpointCapabilities: { outbound: true, a2p_10dlc_status: "approved" }
  }).allowed, true);
});

test("disabled SMS worker returns before creating a database client or claiming work", async () => {
  const service = await readFile(path.join(root, "lib", "communications", "service.ts"), "utf8");
  assert.match(service, /if \(outboundMode === "disabled"\) return \[\];[\s\S]*createAdminClient\(\)/);
  assert.match(service, /claim_sms_communication_outbox/);
  assert.doesNotMatch(service, /admin\.rpc\("claim_communication_outbox"/);
});

test("human communications do not require or query an active AI profile", async () => {
  const service = await readFile(path.join(root, "lib", "communications", "service.ts"), "utf8");
  assert.doesNotMatch(service, /getActiveRuntimeProfileRevision/);
  assert.doesNotMatch(service, /from\("business_ai_profile_revisions"\)/);
  assert.doesNotMatch(service, /from\("business_ai_profiles"\)/);
});

test("provider-neutral orchestration resolves adapters through the registry", async () => {
  const service = await readFile(path.join(root, "lib", "communications", "service.ts"), "utf8");
  const registry = await readFile(path.join(root, "lib", "communications", "providers", "registry.ts"), "utf8");
  const contracts = await readFile(path.join(root, "lib", "communications", "providers", "contracts.ts"), "utf8");

  assert.match(service, /resolveCommunicationProvider/);
  assert.doesNotMatch(service, /from ["'][^"']*twilio/);
  assert.match(registry, /TwilioSmsProvider/);
  assert.match(contracts, /CommunicationProviderAdapter/);
  assert.match(contracts, /InboundMessageCommand/);
  assert.match(contracts, /DeliveryReceiptCommand/);
});

test("communications hardening preserves provider-neutral customer history", async () => {
  const migration = await readFile(
    path.join(root, "supabase", "migrations", "202606130005_communications_runtime_hardening.sql"),
    "utf8"
  );

  assert.match(migration, /create table public\.contact_addresses/i);
  assert.match(migration, /create table public\.message_parts/i);
  assert.match(migration, /create table public\.communication_assets/i);
  assert.match(migration, /alter column business_ai_profile_id drop not null/i);
  assert.match(migration, /where channel = 'sms' and closed_at is null/i);
  assert.match(migration, /messages_identity_channel_fk/i);
  assert.match(migration, /communication_endpoints_connection_tenant_provider_fk/i);
  assert.match(migration, /communication_actor_type/i);
  assert.match(migration, /event_category, event_type, external_event_id/i);
});

test("ambiguous Twilio sends are quarantined instead of retried", async () => {
  const provider = await readFile(path.join(root, "lib", "communications", "providers", "twilio.ts"), "utf8");
  const service = await readFile(path.join(root, "lib", "communications", "service.ts"), "utf8");
  assert.match(provider, /"ambiguous"/);
  assert.match(service, /quarantine_communication_outbox/);
  assert.match(service, /category === "retryable"/);
});

test("Communication Hub uses tenant-scoped database queries and exposes required states", async () => {
  const queries = await readFile(path.join(root, "lib", "communications", "queries.ts"), "utf8");
  const page = await readFile(path.join(root, "app", "(customer)", "(product)", "communication-hub", "page.tsx"), "utf8");
  const loading = await readFile(path.join(root, "app", "(customer)", "(product)", "communication-hub", "loading.tsx"), "utf8");
  const error = await readFile(path.join(root, "app", "(customer)", "(product)", "communication-hub", "error.tsx"), "utf8");
  assert.match(queries, /has_active_communication_entitlement/);
  assert.match(queries, /\.eq\("location_id", workspace\.locationId\)/);
  assert.doesNotMatch(page, /sample-data/);
  assert.match(page, /No matching conversations/);
  assert.match(page, /PortalForbiddenState/);
  assert.match(page, /PortalUnavailableState/);
  assert.match(loading, /Loading Messages/);
  assert.match(error, /could not load/);
});

test("Communication Hub operations are narrow, capability-gated, and audited", async () => {
  const migration = await readFile(path.join(root, "supabase", "migrations", "202606140002_communication_hub_operations.sql"), "utf8");
  for (const operation of [
    "set_conversation_read_state",
    "transition_conversation_status",
    "assign_conversation",
    "list_assignable_communication_members",
    "get_conversation_delivery_attempts"
  ]) assert.match(migration, new RegExp(operation));
  assert.match(migration, /has_organization_capability/);
  assert.match(migration, /has_active_communication_entitlement/);
  assert.match(migration, /conversation\.read_state_changed/);
  assert.match(migration, /conversation\.status_transitioned/);
  assert.match(migration, /revoke all on function public\.queue_sms_reply\(uuid, text, uuid, text, text\[\]\) from public, anon, authenticated/);
});

test("Communication Hub browser controls call only explicit operation routes", async () => {
  const controls = await readFile(path.join(root, "components", "communication-conversation-controls.tsx"), "utf8");
  const reply = await readFile(path.join(root, "components", "communication-reply-form.tsx"), "utf8");
  for (const route of ["read-state", "status", "assignment"]) assert.match(controls, new RegExp(`runOperation\\(\\"${route}\\"`));
  assert.doesNotMatch(controls, /\.from\(|createClient|createAdminClient/);
  assert.match(reply, /disabledReason/);
  assert.match(reply, /disabled=\{Boolean\(disabledReason\)\}/);
});

test("hosted SMS readiness is protected and never returns secret values", async () => {
  const route = await readFile(path.join(root, "app", "api", "internal", "communications", "process", "route.ts"), "utf8");
  const readiness = await readFile(path.join(root, "lib", "communications", "readiness.ts"), "utf8");
  const internalAuth = await readFile(path.join(root, "lib", "communications", "internal-auth.ts"), "utf8");
  assert.match(route, /isCommunicationWorkerAuthorized/);
  assert.match(route, /status: readiness\.ready \? 200 : 503/);
  assert.match(internalAuth, /isBearerTokenAuthorized/);
  assert.match(readiness, /matchingActiveEndpointCount/);
  assert.match(readiness, /activeEntitledLocationCount/);
  assert.doesNotMatch(readiness, /return \{[^}]*authToken/);
  assert.doesNotMatch(readiness, /return \{[^}]*serviceRoleKey/);
  assert.doesNotMatch(readiness, /return \{[^}]*workerSecret/);
});

test("cron bearer authorization rejects missing, malformed, and incorrect credentials", () => {
  const secret = "a-secure-test-secret-with-sufficient-length";

  assert.equal(isBearerTokenAuthorized(null, secret), false);
  assert.equal(isBearerTokenAuthorized(`Basic ${secret}`, secret), false);
  assert.equal(isBearerTokenAuthorized("Bearer incorrect", secret), false);
  assert.equal(isBearerTokenAuthorized(`Bearer ${secret}`, undefined), false);
  assert.equal(isBearerTokenAuthorized(`Bearer ${secret}`, secret), true);
});

test("Vercel cron route returns aggregate status without processor identifiers or payloads", async () => {
  const route = await readFile(
    path.join(root, "app", "api", "cron", "communications", "process", "route.ts"),
    "utf8"
  );
  const bearerAuth = await readFile(path.join(root, "lib", "communications", "bearer-auth.mjs"), "utf8");
  const internalAuth = await readFile(path.join(root, "lib", "communications", "internal-auth.ts"), "utf8");

  assert.match(route, /export async function GET/);
  assert.match(route, /isCommunicationCronAuthorized/);
  assert.match(route, /processCommunicationOutbox/);
  assert.match(route, /claimed: results\.length/);
  assert.match(route, /outcomes/);
  assert.doesNotMatch(route, /["']?results["']?\s*:/);
  assert.doesNotMatch(route, /providerMessageId|outboxId|phone|body/i);
  assert.match(internalAuth, /process\.env\.CRON_SECRET/);
  assert.match(bearerAuth, /timingSafeEqual/);
});

test("future communications roadmap preserves the provider-neutral core", async () => {
  const roadmap = await readFile(path.join(root, "docs", "communications-future-channel-roadmap.md"), "utf8");
  for (const capability of ["Calls", "Voicemail", "Transcription", "Web Chat", "Email", "WhatsApp", "MMS"]) {
    assert.match(roadmap, new RegExp(`### ${capability}`));
  }
  assert.match(roadmap, /provider registry/i);
  assert.match(roadmap, /credential resolver/);
  assert.match(roadmap, /Do not start any deferred channel until hosted SMS/i);
});
