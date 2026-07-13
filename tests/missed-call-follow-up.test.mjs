import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { computeTwilioSignature, verifyTwilioSignature } from "../lib/communications/providers/twilio-signature.mjs";

const root = process.cwd();

// ─── TWILIO VOICE WEBHOOK SIGNATURE ──────────────────────────────────────────────
// The voice webhook reuses the same account-wide Twilio signature scheme as SMS
// (TwilioSmsProvider.verifyWebhook), just with voice-shaped form fields.

const voiceUrl = "https://example.test/api/webhooks/communications/twilio/voice/inbound";
const voiceFields = {
  AccountSid: "AC_TEST",
  CallSid: "CA_TEST_1",
  From: "+15555551001",
  To: "+15555550147",
  CallStatus: "ringing"
};

test("Twilio voice webhook accepts a validly signed request", () => {
  const token = "test-auth-token";
  const signature = computeTwilioSignature(token, voiceUrl, voiceFields);
  assert.equal(verifyTwilioSignature(token, voiceUrl, voiceFields, signature), true);
});

test("Twilio voice webhook rejects an invalid signature", () => {
  const token = "test-auth-token";
  const signature = computeTwilioSignature(token, voiceUrl, voiceFields);
  assert.equal(verifyTwilioSignature(token, voiceUrl, { ...voiceFields, CallStatus: "completed" }, signature), false);
  assert.equal(verifyTwilioSignature(token, voiceUrl, voiceFields, "not-a-real-signature"), false);
  assert.equal(verifyTwilioSignature("a-different-token", voiceUrl, voiceFields, signature), false);
});

test("Twilio voice webhook rejects a missing signature", () => {
  const token = "test-auth-token";
  assert.equal(verifyTwilioSignature(token, voiceUrl, voiceFields, ""), false);
});

// ─── TWIML RESPONSE SHAPE ────────────────────────────────────────────────────────
// twilio-voice.ts (like every provider module) starts with `import "server-only"`,
// which has no real node_modules package and only resolves under Next's bundler —
// so it can't be executed directly here. Assert against the source/constant text
// instead, matching this codebase's established pattern for provider TS files
// (see "communications provider secrets stay in server-only modules" for the
// server-only convention itself).

test("missed-call TwiML answers with the MVP static message, no Dial/IVR/Record", async () => {
  const source = await readFile(path.join(root, "lib", "communications", "providers", "twilio-voice.ts"), "utf8");
  const match = source.match(/MISSED_CALL_TWIML =\s*\n?\s*"((?:\\.|[^"\\])*)"/);
  assert.ok(match, "MISSED_CALL_TWIML constant not found");
  const twiml = match[1].replace(/\\"/g, "\"");
  assert.match(twiml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(twiml, /<Response>.*<\/Response>$/);
  assert.match(twiml, /<Say>Sorry we missed your call\. Your call has been received\. Thank you\.<\/Say>/);
  assert.doesNotMatch(twiml, /we('|’)ll send|text|sms|message shortly/i);
  assert.match(twiml, /<Hangup\/>/);
  assert.doesNotMatch(twiml, /<Dial|<Gather|<Record|<Enqueue/);
});

// ─── MISSED CALL FIELD NORMALIZATION ─────────────────────────────────────────────

test("normalizeTwilioMissedCall maps voice webhook fields to the provider-neutral command", async () => {
  const source = await readFile(path.join(root, "lib", "communications", "providers", "twilio-voice.ts"), "utf8");
  assert.match(source, /providerKey: "twilio"/);
  assert.match(source, /externalEventId: callSid/);
  assert.match(source, /providerCallId: callSid/);
  assert.match(source, /fromAddress,\s*\n\s*toAddress,/);
  assert.match(source, /callStatus: fields\.CallStatus/);
  assert.match(source, /payloadDigest: payloadDigest\(fields\)/);
});

test("normalizeTwilioMissedCall requires AccountSid, CallSid, From, and To", async () => {
  const source = await readFile(path.join(root, "lib", "communications", "providers", "twilio-voice.ts"), "utf8");
  for (const field of ["AccountSid", "CallSid", "From", "To"]) {
    assert.match(source, new RegExp(`requiredField\\(fields, "${field}"\\)`));
  }
  assert.match(source, /Twilio voice field \$\{name\} is required/);
});

// ─── WEBHOOK ROUTE WIRING ─────────────────────────────────────────────────────────

test("Twilio voice inbound route verifies signature, ingests the missed call, and returns TwiML", async () => {
  const source = await readFile(
    path.join(root, "app", "api", "webhooks", "communications", "twilio", "voice", "inbound", "route.ts"),
    "utf8"
  );
  assert.match(source, /verifyWebhook/);
  assert.match(source, /status: 403/);
  assert.match(source, /ingestMissedCall\(normalizeTwilioMissedCall\(fields\)\)/);
  assert.match(source, /MISSED_CALL_TWIML/);
  assert.match(source, /"Content-Type": "text\/xml/);
});

// ─── COMMUNICATION HUB: PHONE CONVERSATIONS VISIBLE, REPLY STAYS SMS-ONLY ────────

test("Communication Hub lists both sms and phone conversations", async () => {
  const source = await readFile(path.join(root, "lib", "communications", "queries.ts"), "utf8");
  assert.match(source, /\.in\("channel", \["sms", "phone"\]\)/);
});

test("Communication Hub reply eligibility is never evaluated against a phone-channel endpoint", async () => {
  const source = await readFile(path.join(root, "lib", "communications", "queries.ts"), "utf8");
  assert.match(source, /selectedConversation\.channel === "phone"/);
  assert.match(source, /don't support direct replies here/);
  // The SMS reply-eligibility block (identity/endpoint/policy) must still exist,
  // unmodified, for the sms branch that falls through past the phone check.
  assert.match(source, /\.eq\("channel", "sms"\)\s*\n\s*\.eq\("is_primary", true\)/);
});

// ─── COMMUNICATION HUB PAGE: PHONE CONVERSATIONS ARE VISUALLY DISTINCT ──────────
// Found during pre-merge review: the page-level "Outbound SMS safety gate is
// active" banner would otherwise also fire for a selected phone conversation,
// misleadingly implying a systemic SMS outage rather than "this one thread is
// a call log". Fixed by scoping that banner away from the phone channel; the
// reply form's own inline disabledReason message still explains it in context.

test("Communication Hub page does not show the misleading global safety-gate banner for a selected phone conversation", async () => {
  const source = await readFile(
    path.join(root, "app", "(customer)", "(product)", "communication-hub", "page.tsx"),
    "utf8"
  );
  assert.match(source, /!view\.outboundPolicy\.allowed && view\.selectedConversation\?\.channel !== "phone"/);
});

test("Communication Hub page marks phone conversations with a distinct Missed call badge", async () => {
  const source = await readFile(
    path.join(root, "app", "(customer)", "(product)", "communication-hub", "page.tsx"),
    "utf8"
  );
  assert.match(source, /item\.channel === "phone"/);
  assert.match(source, /view\.selectedConversation\.channel === "phone"/);
  assert.match(source, /Missed call/);
});

// ─── ADMIN PROVISIONING SUPPORTS THE PHONE CHANNEL ───────────────────────────────

test("admin endpoint provisioning accepts a phone channel selection", async () => {
  const action = await readFile(path.join(root, "app", "actions", "admin-communications.ts"), "utf8");
  const form = await readFile(path.join(root, "components", "admin-communication-forms.tsx"), "utf8");
  assert.match(action, /channelInput === "phone" \? "phone" : "sms"/);
  assert.match(form, /name="channel"/);
  assert.match(form, /value="phone"/);
});

// ─── RPC EXISTENCE AND SHAPE ──────────────────────────────────────────────────────

test("ingest_missed_call RPC is defined with the expected idempotent-ledger and outbox-enqueue shape", async () => {
  const migration = await readFile(
    path.join(root, "supabase", "migrations", "202606300001_missed_call_follow_up.sql"),
    "utf8"
  );
  assert.match(migration, /create or replace function public\.ingest_missed_call/);
  assert.match(migration, /conversations_one_open_phone_thread_idx/);
  assert.match(migration, /provider_events_idempotency_unique/);
  assert.match(migration, /can_send_communication\(sms_identity\.id, 'transactional'\)/);
  assert.match(migration, /'message\.send_requested'/);
  assert.match(migration, /grant execute on function public\.ingest_missed_call.* to service_role/);
});
