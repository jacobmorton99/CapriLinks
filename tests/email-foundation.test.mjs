import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const migrationsDir = path.join(root, "supabase", "migrations");

async function readEmailMigration() {
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();
  const emailFile = files.find((f) => f.includes("email_foundation"));
  assert.ok(emailFile, "email_foundation migration must exist");
  return readFile(path.join(migrationsDir, emailFile), "utf8");
}

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// ─── MIGRATION STRUCTURE ─────────────────────────────────────────────────────

test("email foundation migration defines all required tables", async () => {
  const sql = await readEmailMigration();
  const requiredTables = [
    "email_templates",
    "email_outbox",
    "email_deliveries",
    "email_events",
    "email_suppressions"
  ];
  for (const table of requiredTables) {
    assert.match(sql, new RegExp(`create table public\\.${table}`, "i"), `Missing table: ${table}`);
  }
});

test("email foundation migration enables RLS on all email tables", async () => {
  const sql = await readEmailMigration();
  const tables = ["email_templates", "email_outbox", "email_deliveries", "email_events", "email_suppressions"];
  for (const table of tables) {
    assert.match(
      sql,
      new RegExp(`alter table public\\.${table} enable row level security`, "i"),
      `RLS not enabled for ${table}`
    );
  }
});

test("email RLS policies restrict access to platform admin roles only", async () => {
  const sql = await readEmailMigration();
  // No customer-facing policies
  assert.doesNotMatch(sql, /create policy.*email.*for select\s+using \(true\)/i);
  // All policies use has_platform_role
  assert.match(sql, /has_platform_role.*platform_admin.*operations.*support/is);
  // Policy count: at least 5 (one per table)
  const policyCount = [...sql.matchAll(/create policy/gi)].length;
  assert.ok(policyCount >= 5, `Expected at least 5 RLS policies, found ${policyCount}`);
});

// ─── OUTBOX PATTERN ──────────────────────────────────────────────────────────

test("email outbox has idempotency_key unique constraint", async () => {
  const sql = await readEmailMigration();
  assert.match(sql, /idempotency_key\s+text\s+not null\s+unique/i);
});

test("email outbox supports lease-based worker processing", async () => {
  const sql = await readEmailMigration();
  assert.match(sql, /leased_until\s+timestamptz/i);
  assert.match(sql, /lease_token\s+uuid/i);
  assert.match(sql, /for update skip locked/i);
});

test("email outbox retry uses exponential backoff", async () => {
  const sql = await readEmailMigration();
  // Backoff schedule in mark_email_failed
  assert.match(sql, /2 minutes/i);
  assert.match(sql, /10 minutes/i);
  assert.match(sql, /30 minutes/i);
  assert.match(sql, /2 hours/i);
});

test("email outbox dead-letters non-retryable failure classifications immediately", async () => {
  const sql = await readEmailMigration();
  assert.match(sql, /invalid_recipient.*blacklisted.*template_error.*configuration_error/is);
  assert.match(sql, /dead_letter/i);
});

test("claim_email_batch uses FOR UPDATE SKIP LOCKED for safe concurrent processing", async () => {
  const sql = await readEmailMigration();
  assert.match(sql, /claim_email_batch/i);
  assert.match(sql, /for update skip locked/i);
});

test("release_expired_email_leases reclaims stale items back to pending", async () => {
  const sql = await readEmailMigration();
  assert.match(sql, /release_expired_email_leases/i);
  assert.match(sql, /leased_until < now/i);
  assert.match(sql, /status = 'pending'/i);
});

// ─── IDEMPOTENCY ──────────────────────────────────────────────────────────────

test("enqueue_email uses ON CONFLICT DO NOTHING for idempotent re-enqueue", async () => {
  const sql = await readEmailMigration();
  assert.match(sql, /on conflict \(idempotency_key\) do nothing/i);
});

test("replay_dead_letter_email creates a new idempotency key with replay suffix", async () => {
  const sql = await readEmailMigration();
  assert.match(sql, /replay_dead_letter_email/i);
  assert.match(sql, /idempotency_key.*:replay:/i);
});

// ─── AUDIT INTEGRATION ───────────────────────────────────────────────────────

test("all email mutations write to audit_logs", async () => {
  const sql = await readEmailMigration();
  const auditInserts = [...sql.matchAll(/insert into public\.audit_logs/gi)].length;
  // enqueue, sent, failed/dead_lettered, suppressed, replayed = at least 5 audit writes
  assert.ok(auditInserts >= 5, `Expected at least 5 audit_log inserts, found ${auditInserts}`);
});

test("enqueue_email masks recipient email in audit log", async () => {
  const sql = await readEmailMigration();
  // The masking expression: left(..., 1) || '***@' || split_part(...)
  assert.match(sql, /left.*recipient_email.*1.*\|\|.*\*\*\*@/i);
  assert.match(sql, /recipient_masked/i);
});

test("email audit actions use namespaced action strings", async () => {
  const sql = await readEmailMigration();
  assert.match(sql, /'email\.enqueued'/i);
  assert.match(sql, /'email\.sent'/i);
  assert.match(sql, /'email\.failed'/i);
  assert.match(sql, /'email\.dead_lettered'/i);
  assert.match(sql, /'email\.replayed'/i);
  assert.match(sql, /'email\.suppressed'/i);
});

// ─── SUPPRESSION ─────────────────────────────────────────────────────────────

test("record_email_event auto-suppresses on bounce and complaint", async () => {
  const sql = await readEmailMigration();
  assert.match(sql, /record_email_event/i);
  assert.match(sql, /bounce_permanent/i);
  assert.match(sql, /'complaint'/i);
  assert.match(sql, /insert into public\.email_suppressions/i);
  assert.match(sql, /on conflict.*email_address.*reason.*do nothing/i);
});

test("email_suppressions has unique constraint on email_address + reason", async () => {
  const sql = await readEmailMigration();
  assert.match(sql, /constraint email_suppressions_unique unique \(email_address, reason\)/i);
});

// ─── TEMPLATE SAFETY ─────────────────────────────────────────────────────────

test("template rendering uses safe {{variable}} substitution only", async () => {
  const templateSource = await readSource("lib", "email", "templates.ts");
  // renderTemplate uses regex-based {{word}} substitution — verify \w+ is the key pattern
  assert.ok(templateSource.includes("\\w+"), "should use word-character substitution pattern");
  // validateTemplateSafety rejects scripts and event handlers
  assert.match(templateSource, /script/i);
  assert.match(templateSource, /javascript:/i);
  assert.match(templateSource, /inline event handler/i);
});

test("all 9 email templates are seeded in the migration", async () => {
  const sql = await readEmailMigration();
  const expectedKeys = [
    "organization_invitation",
    "account_assistance",
    "activation_approved",
    "activation_rejected",
    "profile_review_requested",
    "support_acknowledgement",
    "notification_digest",
    "reliability_alert",
    "administrative_notice"
  ];
  for (const key of expectedKeys) {
    assert.match(sql, new RegExp(`'${key}'`), `Missing template seed: ${key}`);
  }
});

// ─── SERVER-ONLY BOUNDARY ────────────────────────────────────────────────────

test("all email library files import server-only", async () => {
  const files = [
    ["lib", "email", "types.ts"],
    ["lib", "email", "provider.ts"],
    ["lib", "email", "providers", "stub.ts"],
    ["lib", "email", "providers", "resend.ts"],
    ["lib", "email", "registry.ts"],
    ["lib", "email", "templates.ts"],
    ["lib", "email", "outbox.ts"],
    ["lib", "email", "dispatch.ts"],
    ["lib", "email", "worker.ts"],
    ["lib", "email", "senders.ts"]
  ];
  for (const parts of files) {
    const src = await readSource(...parts);
    assert.match(src, /import "server-only"/, `${parts.join("/")} missing server-only import`);
  }
});

test("email infrastructure has no hardcoded provider credentials", async () => {
  const files = [
    ["lib", "email", "registry.ts"],
    ["lib", "email", "dispatch.ts"],
    ["lib", "email", "outbox.ts"],
    ["lib", "email", "senders.ts"],
    ["lib", "email", "providers", "resend.ts"]
  ];
  const credentialPatterns = [
    /api[-_]key\s*=\s*["'][^"']+["']/i,
    /re_live_/i,
    /SG\./,
    /key-[a-z0-9]{32}/i,
    /AKIA[A-Z0-9]{16}/
  ];
  for (const parts of files) {
    const src = await readSource(...parts);
    for (const pattern of credentialPatterns) {
      assert.doesNotMatch(src, pattern, `${parts.join("/")} contains a credential pattern: ${pattern}`);
    }
  }
});

// ─── PROVIDER-NEUTRAL ARCHITECTURE ──────────────────────────────────────────

test("EmailProvider interface is the only contract between dispatch and providers", async () => {
  const providerSrc = await readSource("lib", "email", "provider.ts");
  assert.match(providerSrc, /interface EmailProvider/);
  assert.match(providerSrc, /readonly name: string/);
  assert.match(providerSrc, /send\(envelope: EmailEnvelope\): Promise<EmailSendResult>/);
  assert.match(providerSrc, /isConfigured\(\): boolean/);
});

test("StubEmailProvider satisfies the EmailProvider interface and never connects externally", async () => {
  const stubSrc = await readSource("lib", "email", "providers", "stub.ts");
  assert.match(stubSrc, /implements EmailProvider/);
  assert.match(stubSrc, /readonly name = "stub"/);
  assert.match(stubSrc, /isConfigured[\s\S]*?return true/);
  // Must not reference any external URL or SDK
  assert.doesNotMatch(stubSrc, /https?:\/\//);
  assert.doesNotMatch(stubSrc, /require\(|import.*resend|import.*sendgrid/i);
});

test("provider registry falls back to stub when no real provider is configured", async () => {
  const registrySrc = await readSource("lib", "email", "registry.ts");
  assert.match(registrySrc, /stub/);
  assert.match(registrySrc, /isConfigured/);
  // Fallback must return stub
  assert.match(registrySrc, /return _stub/);
});

test("dispatch layer checks suppression before calling provider", async () => {
  const dispatchSrc = await readSource("lib", "email", "dispatch.ts");
  assert.match(dispatchSrc, /isSuppressed/);
  // Suppression check must come before provider.send
  const suppressIdx = dispatchSrc.indexOf("isSuppressed");
  const sendIdx = dispatchSrc.indexOf("provider.send");
  assert.ok(suppressIdx < sendIdx, "isSuppressed must be called before provider.send");
});

// ─── TENANT ISOLATION ────────────────────────────────────────────────────────

test("email_outbox includes organization_id for tenant scoping", async () => {
  const sql = await readEmailMigration();
  assert.match(sql, /organization_id\s+uuid\s+references public\.organizations/i);
});

test("all sender functions accept organizationId for tenant scoping", async () => {
  const senderSrc = await readSource("lib", "email", "senders.ts");
  const functionMatches = [...senderSrc.matchAll(/export async function send\w+/g)];
  assert.ok(functionMatches.length >= 8, `Expected at least 8 sender functions, found ${functionMatches.length}`);
  // organizationId is referenced in sender params
  const orgIdCount = [...senderSrc.matchAll(/organizationId/g)].length;
  assert.ok(orgIdCount >= 7, `Expected at least 7 organizationId references in senders`);
});

// ─── CRON ROUTE ──────────────────────────────────────────────────────────────

test("email cron route requires cron bearer authorization", async () => {
  const routeSrc = await readSource("app", "api", "cron", "email", "process", "route.ts");
  assert.match(routeSrc, /isCommunicationCronAuthorized/);
  assert.match(routeSrc, /401/);
});

test("email cron route reports outcome summary without exposing internals", async () => {
  const routeSrc = await readSource("app", "api", "cron", "email", "process", "route.ts");
  assert.match(routeSrc, /summary/);
  assert.match(routeSrc, /claimed/);
  // Must not expose recipient emails or template variables
  assert.doesNotMatch(routeSrc, /recipient_email/);
  assert.doesNotMatch(routeSrc, /template_variables/);
});

// ─── DATABASE TYPES ──────────────────────────────────────────────────────────

test("database types include all new email tables", async () => {
  const typesSrc = await readSource("lib", "supabase", "database.types.ts");
  const tables = ["email_outbox", "email_deliveries", "email_events", "email_suppressions", "email_templates"];
  for (const table of tables) {
    assert.match(typesSrc, new RegExp(`${table}: \\{[\\s\\S]*?Row: \\{`), `Missing type for table: ${table}`);
  }
});

test("database types include all new email enums", async () => {
  const typesSrc = await readSource("lib", "supabase", "database.types.ts");
  const enums = [
    "email_type",
    "email_outbox_status",
    "email_delivery_status",
    "email_event_type",
    "email_failure_classification",
    "email_suppression_reason"
  ];
  for (const e of enums) {
    assert.match(typesSrc, new RegExp(`${e}:`), `Missing enum type: ${e}`);
  }
});

test("database types include all new email RPCs", async () => {
  const typesSrc = await readSource("lib", "supabase", "database.types.ts");
  const rpcs = [
    "enqueue_email",
    "claim_email_batch",
    "mark_email_sent",
    "mark_email_failed",
    "record_email_event",
    "release_expired_email_leases",
    "replay_dead_letter_email",
    "get_email_queue_metrics"
  ];
  for (const rpc of rpcs) {
    assert.match(typesSrc, new RegExp(`${rpc}:`), `Missing RPC type: ${rpc}`);
  }
});

// ─── OBSERVABILITY HOOKS ─────────────────────────────────────────────────────

test("worker produces structured outcomes for each processed item", async () => {
  const workerSrc = await readSource("lib", "email", "worker.ts");
  const dispatchSrc = await readSource("lib", "email", "dispatch.ts");
  assert.match(workerSrc, /outcomes/);
  // dispatch layer is where outcome statuses are produced
  assert.match(dispatchSrc, /sent.*retry_scheduled.*dead_lettered/is);
});

test("get_email_queue_metrics RPC provides queue depth visibility", async () => {
  const sql = await readEmailMigration();
  assert.match(sql, /get_email_queue_metrics/i);
  assert.match(sql, /'pending'.*'leased'.*'sent'.*'dead_letter'/is);
  assert.match(sql, /suppressions/i);
});
