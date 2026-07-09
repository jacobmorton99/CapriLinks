import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const migrationPath = path.join(root, "supabase", "migrations", "202607090001_inbound_sms_lead_notification.sql");

async function readMigration() {
  return readFile(migrationPath, "utf8");
}

// ─── NEW INBOUND SMS CREATES ONE NOTIFICATION ────────────────────────────────
// Standard's "Lead alerts" promise previously only fired for missed calls
// (ingest_missed_call). This migration adds the same notification write to
// ingest_inbound_sms, reusing the existing 'lead_follow_up' type rather than
// adding a new notification_type enum value (see docs/known-issues.md for why
// ALTER TYPE ... ADD VALUE is risky in this schema).

test("ingest_inbound_sms inserts a lead_follow_up notification pointing at the Communication Hub conversation", async () => {
  const sql = await readMigration();
  assert.match(sql, /insert into public\.notifications \(/);
  assert.match(sql, /'lead_follow_up'/);
  assert.match(sql, /'New message'/);
  assert.match(sql, /action_url.*'\/communication-hub\?conversation=' \|\| conversation\.id/s);
});

test("migration does not add a new notification_type enum value", async () => {
  const sql = await readMigration();
  assert.doesNotMatch(sql, /alter type.*notification_type/i);
});

// ─── DUPLICATE PROVIDER EVENT DOES NOT CREATE ANOTHER NOTIFICATION ──────────
// Retried webhook deliveries hit the provider_events idempotency unique
// constraint and return early with 'duplicate': true, long before the
// function ever reaches the notification insert below.

test("duplicate provider_event short-circuits before the notification insert is reached", async () => {
  const sql = await readMigration();
  const duplicateReturnIdx = sql.indexOf("'duplicate', true");
  const notificationInsertIdx = sql.indexOf("insert into public.notifications");
  assert.ok(duplicateReturnIdx > -1, "duplicate-return branch must exist");
  assert.ok(notificationInsertIdx > -1, "notification insert must exist");
  assert.ok(duplicateReturnIdx < notificationInsertIdx, "duplicate check must precede the notification insert in function body order");
});

test("notification deduplication_key is derived from provider_event.id", async () => {
  const sql = await readMigration();
  assert.match(sql, /'inbound_sms:' \|\| provider_event\.id/);
});

// ─── SECOND SMS IN THE SAME OPEN CONVERSATION DOES NOT NOTIFY AGAIN ─────────
// is_new_conversation is computed from whether the initial conversation
// lookup found an existing open thread, before any insert/upsert happens.

test("is_new_conversation is computed from the initial conversation lookup, before insert", async () => {
  const sql = await readMigration();
  const selectIdx = sql.indexOf("select * into conversation from public.conversations candidate");
  const flagIdx = sql.indexOf("is_new_conversation := conversation.id is null;");
  const insertIdx = sql.indexOf("insert into public.conversations (");
  assert.ok(selectIdx > -1 && flagIdx > -1 && insertIdx > -1, "lookup, flag assignment, and insert must all exist");
  assert.ok(selectIdx < flagIdx, "flag must be set right after the lookup");
  assert.ok(flagIdx < insertIdx, "flag must be set before any conversation insert");
});

test("is_new_conversation is corrected back to false on the racing-insert fallback path", async () => {
  const sql = await readMigration();
  // When the insert...on conflict...do nothing finds no row (another request
  // won the race), the function falls back to selecting the existing
  // conversation — is_new_conversation must be reset so that path doesn't
  // still claim a new lead.
  assert.match(sql, /if conversation\.id is null then\s*\n\s*is_new_conversation := false;/);
});

test("the lead alert insert is gated on is_new_conversation", async () => {
  const sql = await readMigration();
  const guardMatch = sql.match(/if is_new_conversation\s*\n\s*and normalized_keyword not in \(([\s\S]*?)\)\s*\n\s*then/);
  assert.ok(guardMatch, "notification insert must be gated on `if is_new_conversation and ...`");
});

// ─── CONSENT KEYWORDS NEVER CREATE A LEAD ALERT ──────────────────────────────

test("STOP/START/consent keyword variants are excluded from the lead alert guard", async () => {
  const sql = await readMigration();
  const guardMatch = sql.match(/if is_new_conversation\s*\n\s*and normalized_keyword not in \(([\s\S]*?)\)\s*\n\s*then/);
  assert.ok(guardMatch, "lead alert guard not found");
  const excluded = guardMatch[1];
  for (const keyword of ["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT", "START", "UNSTOP"]) {
    assert.match(excluded, new RegExp(`'${keyword}'`), `${keyword} must be excluded from the lead alert guard`);
  }
});

// ─── BOTH TWILIO AND TELNYX HIT THE SAME SHARED INGEST PATH ─────────────────
// There is exactly one ingestInboundMessage()/ingest_inbound_sms RPC — both
// provider webhook routes normalize into the same command shape and call it,
// so this fix covers both without provider-specific code.

test("ingestInboundMessage calls the single shared ingest_inbound_sms RPC", async () => {
  const src = await readFile(path.join(root, "lib", "communications", "service.ts"), "utf8");
  const matches = src.match(/admin\.rpc\("ingest_inbound_sms"/g) ?? [];
  assert.equal(matches.length, 1, "ingest_inbound_sms should be called from exactly one place");
});

test("Twilio inbound route calls the shared ingestInboundMessage", async () => {
  const src = await readFile(path.join(root, "app", "api", "webhooks", "communications", "twilio", "inbound", "route.ts"), "utf8");
  assert.match(src, /ingestInboundMessage\(normalizeTwilioInboundSms\(fields\)\)/);
});

test("Telnyx inbound route calls the same shared ingestInboundMessage, not a provider-specific ingest function", async () => {
  const src = await readFile(path.join(root, "app", "api", "webhooks", "communications", "telnyx", "inbound", "route.ts"), "utf8");
  assert.match(src, /ingestInboundMessage\(normalizeTelnyxInboundSms\(envelope, rawBody\)\)/);
  assert.doesNotMatch(src, /ingest_inbound_sms_telnyx|ingestInboundMessageTelnyx/);
});

// ─── RPC SIGNATURE AND GRANTS UNCHANGED ──────────────────────────────────────

test("ingest_inbound_sms keeps its existing signature and service_role-only grant", async () => {
  const sql = await readMigration();
  assert.match(sql, /create or replace function public\.ingest_inbound_sms\(/);
  assert.match(sql, /revoke all on function public\.ingest_inbound_sms\(text, text, text, text, text, text, text, text, jsonb\) from public, anon, authenticated;/);
  assert.match(sql, /grant execute on function public\.ingest_inbound_sms\(text, text, text, text, text, text, text, text, jsonb\) to service_role;/);
});
