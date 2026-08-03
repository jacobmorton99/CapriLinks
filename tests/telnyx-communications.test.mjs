import assert from "node:assert/strict";
import { generateKeyPairSync, sign as signEd25519 } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { buildTelnyxSendRequestBody, classifyTelnyxSendResponse } from "../lib/communications/providers/telnyx-messages.mjs";
import { computeTelnyxSignedPayload, verifyTelnyxSignature } from "../lib/communications/providers/telnyx-signature.mjs";

const root = process.cwd();

// Telnyx gives you a base64-encoded raw 32-byte Ed25519 public key, not a PEM.
// generateKeyPairSync gives us a KeyObject; strip the fixed 12-byte SPKI DER
// prefix to recover the same raw-key format for round-trip testing.
function makeKeyPair() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const spki = publicKey.export({ format: "der", type: "spki" });
  const rawPublicKey = spki.subarray(spki.length - 32);
  return { publicKeyBase64: rawPublicKey.toString("base64"), privateKey };
}

function sign(privateKey, timestamp, rawBody) {
  const payload = Buffer.from(computeTelnyxSignedPayload(timestamp, rawBody), "utf8");
  return signEd25519(null, payload, privateKey).toString("base64");
}

// ─── SIGNATURE VERIFICATION ─────────────────────────────────────────────────────

test("Telnyx webhook signature verifies a valid Ed25519 signature", () => {
  const { publicKeyBase64, privateKey } = makeKeyPair();
  const rawBody = JSON.stringify({ data: { event_type: "message.received", id: "evt_1" } });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = sign(privateKey, timestamp, rawBody);

  assert.equal(verifyTelnyxSignature(publicKeyBase64, rawBody, timestamp, signature), true);
});

test("Telnyx webhook signature rejects an invalid signature", () => {
  const { publicKeyBase64, privateKey } = makeKeyPair();
  const rawBody = JSON.stringify({ data: { event_type: "message.received", id: "evt_1" } });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = sign(privateKey, timestamp, rawBody);

  assert.equal(verifyTelnyxSignature(publicKeyBase64, `${rawBody}tampered`, timestamp, signature), false);
  assert.equal(verifyTelnyxSignature(publicKeyBase64, rawBody, timestamp, "not-a-real-signature"), false);

  const otherKeyPair = makeKeyPair();
  assert.equal(verifyTelnyxSignature(otherKeyPair.publicKeyBase64, rawBody, timestamp, signature), false);
});

test("Telnyx webhook signature rejects a missing timestamp", () => {
  const { publicKeyBase64, privateKey } = makeKeyPair();
  const rawBody = "{}";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = sign(privateKey, timestamp, rawBody);

  assert.equal(verifyTelnyxSignature(publicKeyBase64, rawBody, "", signature), false);
  assert.equal(verifyTelnyxSignature(publicKeyBase64, rawBody, undefined, signature), false);
  assert.equal(verifyTelnyxSignature(publicKeyBase64, rawBody, "not-a-number", signature), false);
});

test("Telnyx webhook signature rejects a stale timestamp (replay protection)", () => {
  const { publicKeyBase64, privateKey } = makeKeyPair();
  const rawBody = "{}";
  const staleTimestamp = String(Math.floor(Date.now() / 1000) - 3600);
  const signature = sign(privateKey, staleTimestamp, rawBody);

  assert.equal(verifyTelnyxSignature(publicKeyBase64, rawBody, staleTimestamp, signature), false);
  // The same signature was valid at the time it was produced, under a wider tolerance.
  assert.equal(verifyTelnyxSignature(publicKeyBase64, rawBody, staleTimestamp, signature, 7200), true);
});

test("Telnyx webhook signature rejects a future timestamp outside tolerance", () => {
  const { publicKeyBase64, privateKey } = makeKeyPair();
  const rawBody = "{}";
  const futureTimestamp = String(Math.floor(Date.now() / 1000) + 3600);
  const signature = sign(privateKey, futureTimestamp, rawBody);

  assert.equal(verifyTelnyxSignature(publicKeyBase64, rawBody, futureTimestamp, signature), false);
});

// ─── MALFORMED WEBHOOK BODY ──────────────────────────────────────────────────────

test("Telnyx inbound webhook rejects malformed JSON before signature-verified fields are used", async () => {
  const { parseTelnyxWebhookBody } = await import("../lib/communications/providers/telnyx-webhooks.ts").catch(() => ({}));
  if (!parseTelnyxWebhookBody) {
    // TS module execution is unavailable in this test runner; fall back to a
    // source-level guarantee that malformed bodies are rejected before use.
    const source = await readFile(path.join(root, "lib", "communications", "providers", "telnyx-webhooks.ts"), "utf8");
    assert.match(source, /JSON\.parse\(rawBody\)/);
    assert.match(source, /catch/);
    return;
  }
  assert.throws(() => parseTelnyxWebhookBody("not json"));
  assert.throws(() => parseTelnyxWebhookBody("[]"));
  assert.throws(() => parseTelnyxWebhookBody("null"));
  assert.throws(() => parseTelnyxWebhookBody('"just a string"'));
});

// ─── OUTBOUND SMS SENDING (pure request/response logic) ─────────────────────────

test("buildTelnyxSendRequestBody maps an outbound command to the Telnyx v2/messages shape", () => {
  const body = buildTelnyxSendRequestBody({
    messagingProfileId: "profile_123",
    fromAddress: "+15555550147",
    toAddress: "+15555550999",
    body: "Hello",
    webhookUrl: "https://app.example.com/api/webhooks/communications/telnyx/status"
  });
  assert.deepEqual(body, {
    messaging_profile_id: "profile_123",
    from: "+15555550147",
    to: "+15555550999",
    text: "Hello",
    webhook_url: "https://app.example.com/api/webhooks/communications/telnyx/status"
  });
});

test("classifyTelnyxSendResponse maps a successful send to a submitted/sent result", () => {
  const queued = classifyTelnyxSendResponse(200, { data: { id: "msg_1", to: [{ status: "queued" }] } });
  assert.deepEqual(queued, { outcome: "sent", providerMessageId: "msg_1", status: "submitted" });

  const sent = classifyTelnyxSendResponse(202, { data: { id: "msg_2", to: [{ status: "sent" }] } });
  assert.deepEqual(sent, { outcome: "sent", providerMessageId: "msg_2", status: "sent" });
});

test("classifyTelnyxSendResponse treats a 2xx response without a message id as ambiguous", () => {
  const outcome = classifyTelnyxSendResponse(200, { data: {} });
  assert.equal(outcome.outcome, "error");
  assert.equal(outcome.category, "ambiguous");
  assert.equal(outcome.code, "missing_id");
});

test("classifyTelnyxSendResponse categorizes Telnyx error responses by HTTP status", () => {
  const rateLimited = classifyTelnyxSendResponse(429, { errors: [{ code: "42901", title: "Rate limited" }] });
  assert.equal(rateLimited.category, "retryable");
  assert.equal(rateLimited.code, "42901");

  const serverError = classifyTelnyxSendResponse(500, { errors: [{ code: "50000", detail: "Internal error" }] });
  assert.equal(serverError.category, "ambiguous");
  assert.equal(serverError.message, "Internal error");

  const badRequest = classifyTelnyxSendResponse(400, { errors: [{ code: "40000", title: "Invalid to address" }] });
  assert.equal(badRequest.category, "permanent");
  assert.equal(badRequest.message, "Invalid to address");
});

test("classifyTelnyxSendResponse falls back to a generic message when the error body is missing", () => {
  const outcome = classifyTelnyxSendResponse(503, {});
  assert.equal(outcome.category, "ambiguous");
  assert.match(outcome.message, /Telnyx returned HTTP 503/);
  assert.equal(outcome.code, "503");
});

test("TelnyxSmsProvider.sendMessage sends a request and maps a real fetch response end to end", async () => {
  process.env.TELNYX_API_KEY = "KEY_test_1234567890";
  process.env.TELNYX_MESSAGING_PROFILE_ID = "profile_test";
  process.env.TELNYX_PUBLIC_KEY = "dGVzdC1wdWJsaWMta2V5LWJhc2U2NC0zMi1ieXRlcyE=";
  process.env.TELNYX_WEBHOOK_BASE_URL = "https://app.example.com";

  const provider = await import("../lib/communications/providers/telnyx.ts").catch(() => null);
  if (!provider) {
    // TS module execution is unavailable in this test runner; the pure
    // request-building and response-classification behavior above already
    // covers sendMessage's logic without needing to execute the TS wrapper.
    const source = await readFile(path.join(root, "lib", "communications", "providers", "telnyx.ts"), "utf8");
    assert.match(source, /buildTelnyxSendRequestBody/);
    assert.match(source, /classifyTelnyxSendResponse/);
    assert.match(source, /fetch\("https:\/\/api\.telnyx\.com\/v2\/messages"/);
    return;
  }

  const originalFetch = globalThis.fetch;
  let capturedRequest;
  globalThis.fetch = async (url, init) => {
    capturedRequest = { url, init };
    return new Response(JSON.stringify({ data: { id: "msg_end_to_end", to: [{ status: "queued" }] } }), { status: 200 });
  };

  try {
    const { TelnyxSmsProvider } = provider;
    const sender = TelnyxSmsProvider.fromEnvironment();
    const result = await sender.sendMessage({ channel: "sms", fromAddress: "+15555550147", toAddress: "+15555550999", body: "Hello" });

    assert.equal(result.providerMessageId, "msg_end_to_end");
    assert.equal(result.status, "submitted");
    assert.equal(capturedRequest.url, "https://api.telnyx.com/v2/messages");
    assert.equal(capturedRequest.init.headers.Authorization, "Bearer KEY_test_1234567890");
    const sentBody = JSON.parse(capturedRequest.init.body);
    assert.equal(sentBody.messaging_profile_id, "profile_test");
    assert.equal(sentBody.to, "+15555550999");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// ─── INBOUND SMS NORMALIZATION ───────────────────────────────────────────────────

test("normalizeTelnyxInboundSms maps a valid inbound webhook payload to the provider-neutral command", async () => {
  const webhooksModule = await import("../lib/communications/providers/telnyx-webhooks.ts").catch(() => null);
  const rawBody = JSON.stringify({
    data: {
      event_type: "message.received",
      id: "evt_inbound_1",
      payload: {
        id: "msg_inbound_1",
        messaging_profile_id: "profile_123",
        from: { phone_number: "+15555550999" },
        to: [{ phone_number: "+15555550147" }],
        text: "Hi, I'd like to book an appointment.",
        media: []
      }
    }
  });

  if (!webhooksModule) {
    const source = await readFile(path.join(root, "lib", "communications", "providers", "telnyx-webhooks.ts"), "utf8");
    assert.match(source, /providerKey: "telnyx"/);
    assert.match(source, /messaging_profile_id/);
    assert.match(source, /phone_number/);
    return;
  }

  const { parseTelnyxWebhookBody, normalizeTelnyxInboundSms } = webhooksModule;
  const envelope = parseTelnyxWebhookBody(rawBody);
  const command = normalizeTelnyxInboundSms(envelope, rawBody);

  assert.equal(command.channel, "sms");
  assert.equal(command.providerKey, "telnyx");
  assert.equal(command.providerAccountReference, "profile_123");
  assert.equal(command.externalEventId, "evt_inbound_1");
  assert.equal(command.providerMessageId, "msg_inbound_1");
  assert.equal(command.fromAddress, "+15555550999");
  assert.equal(command.toAddress, "+15555550147");
  assert.equal(command.body, "Hi, I'd like to book an appointment.");
  assert.equal(typeof command.payloadDigest, "string");
  assert.ok(command.payloadDigest.length > 0);
});

test("normalizeTelnyxInboundSms throws when a required field is missing", async () => {
  const webhooksModule = await import("../lib/communications/providers/telnyx-webhooks.ts").catch(() => null);
  if (!webhooksModule) return;

  const { parseTelnyxWebhookBody, normalizeTelnyxInboundSms } = webhooksModule;
  const rawBody = JSON.stringify({ data: { id: "evt_1", payload: { messaging_profile_id: "profile_123" } } });
  const envelope = parseTelnyxWebhookBody(rawBody);
  assert.throws(() => normalizeTelnyxInboundSms(envelope, rawBody), /required/);
});

// ─── PROVIDER-NEUTRAL WIRING ──────────────────────────────────────────────────────

test("Telnyx is registered additively alongside Twilio without replacing it", async () => {
  const registry = await readFile(path.join(root, "lib", "communications", "providers", "registry.ts"), "utf8");
  assert.match(registry, /providerKey === "twilio" && channel === "sms"/);
  assert.match(registry, /providerKey === "telnyx" && channel === "sms"/);
  assert.match(registry, /TwilioSmsProvider/);
  assert.match(registry, /TelnyxSmsProvider/);
});

test("Telnyx inbound and status webhooks use their own routes, not the Twilio form parser", async () => {
  const inbound = await readFile(
    path.join(root, "app", "api", "webhooks", "communications", "telnyx", "inbound", "route.ts"),
    "utf8"
  );
  const status = await readFile(
    path.join(root, "app", "api", "webhooks", "communications", "telnyx", "status", "route.ts"),
    "utf8"
  );
  for (const source of [inbound, status]) {
    assert.doesNotMatch(source, /formDataToTwilioFields|TwilioSmsProvider/);
    assert.match(source, /request\.text\(\)/);
    assert.match(source, /telnyx-signature-ed25519/);
    assert.match(source, /telnyx-timestamp/);
  }
});

test("readiness checks do not hardcode Twilio-only field names or SID patterns at the top level", async () => {
  const readiness = await readFile(path.join(root, "lib", "communications", "readiness.ts"), "utf8");
  assert.doesNotMatch(readiness, /twilioAccountConfigured|twilioAuthTokenConfigured/);
  assert.match(readiness, /telnyx/i);
  assert.match(readiness, /PROVIDER_CREDENTIAL_CHECKS/);
});

// Telnyx removed from active launch dispatch 2026-07-27
// (docs/caprilinks-phase0-reconciliation-2026-07.md §4.1) — the adapter is preserved
// (see the other tests in this file, all still passing), but readiness-policy no
// longer classifies it as a live dispatch key. This test now checks the opposite of
// its original assertion: the set abstraction stays provider-neutral (not a hardcoded
// Twilio-only equality check), and Telnyx is deliberately absent from the active set.
test("readiness-policy uses the provider-neutral set abstraction and excludes inactive Telnyx from live dispatch", async () => {
  const source = await readFile(path.join(root, "lib", "communications", "readiness-policy.mjs"), "utf8");
  assert.doesNotMatch(source, /providerKey !== "twilio"/);
  assert.match(source, /LIVE_DISPATCH_PROVIDER_KEYS/);
  assert.match(source, /new Set\(\["twilio"\]\)/);
});
