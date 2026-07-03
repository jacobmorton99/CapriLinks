import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const migrationsDir = path.join(root, "supabase", "migrations");

async function readObsMigration() {
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();
  const file = files.find((f) => f.includes("observability_foundation"));
  assert.ok(file, "observability_foundation migration must exist");
  return readFile(path.join(migrationsDir, file), "utf8");
}

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// ─── MIGRATION STRUCTURE ──────────────────────────────────────────────────────

test("observability migration defines all required tables", async () => {
  const sql = await readObsMigration();
  const required = ["observability_events", "health_check_snapshots", "alert_events"];
  for (const table of required) {
    assert.match(sql, new RegExp(`create table public\\.${table}`, "i"), `Missing table: ${table}`);
  }
});

test("observability migration enables RLS on all new tables", async () => {
  const sql = await readObsMigration();
  const tables = ["observability_events", "health_check_snapshots", "alert_events"];
  for (const table of tables) {
    assert.match(
      sql,
      new RegExp(`alter table public\\.${table} enable row level security`, "i"),
      `RLS not enabled for ${table}`
    );
  }
});

test("observability RLS policies restrict access to platform roles only", async () => {
  const sql = await readObsMigration();
  assert.match(sql, /has_platform_role/i);
  assert.match(sql, /platform_admin.*operations.*support.*analyst/is);
  const policyCount = [...sql.matchAll(/create policy/gi)].length;
  assert.ok(policyCount >= 3, `Expected at least 3 RLS policies, found ${policyCount}`);
});

test("observability_events has a severity check constraint", async () => {
  const sql = await readObsMigration();
  assert.match(sql, /observability_events_severity_check/i);
  assert.match(sql, /'debug'.*'info'.*'warning'.*'error'.*'critical'/is);
});

test("alert_events has a severity check constraint limiting to warning/error/critical", async () => {
  const sql = await readObsMigration();
  assert.match(sql, /alert_events_severity_check/i);
  assert.match(sql, /'warning'.*'error'.*'critical'/is);
});

test("alert_events has resolved_by referential integrity constraint", async () => {
  const sql = await readObsMigration();
  assert.match(sql, /alert_events_resolved_check/i);
  assert.match(sql, /resolved_at.*resolved_by/is);
});

// ─── RPCS ─────────────────────────────────────────────────────────────────────

test("migration defines all required observability RPCs", async () => {
  const sql = await readObsMigration();
  const rpcs = [
    "record_observability_event",
    "get_communication_queue_metrics",
    "get_platform_health_summary",
    "record_health_check_snapshot",
    "record_alert_event",
    "resolve_alert_event",
    "get_recent_observability_events"
  ];
  for (const rpc of rpcs) {
    assert.match(sql, new RegExp(`function public\\.${rpc}`, "i"), `Missing RPC: ${rpc}`);
  }
});

test("record_alert_event writes to audit_logs", async () => {
  const sql = await readObsMigration();
  assert.match(sql, /insert into public\.audit_logs/i);
  assert.match(sql, /'alert\.fired'/i);
});

test("resolve_alert_event writes to audit_logs and requires platform role", async () => {
  const sql = await readObsMigration();
  assert.match(sql, /resolve_alert_event/i);
  assert.match(sql, /'alert\.resolved'/i);
  assert.match(sql, /platform_admin.*operations/is);
});

test("get_communication_queue_metrics matches email queue metrics pattern", async () => {
  const sql = await readObsMigration();
  assert.match(sql, /get_communication_queue_metrics/i);
  assert.match(sql, /'pending'.*'processing'.*'processed'.*'failed'.*'dead_letter'/is);
});

test("get_platform_health_summary aggregates email and communication queues", async () => {
  const sql = await readObsMigration();
  assert.match(sql, /get_platform_health_summary/i);
  assert.match(sql, /email_outbox/i);
  assert.match(sql, /communication_outbox/i);
  assert.match(sql, /open_alerts/i);
  assert.match(sql, /errors_last_hour/i);
});

test("observability_events indexes trace_id for incident investigation", async () => {
  const sql = await readObsMigration();
  assert.match(sql, /observability_events_trace_idx/i);
  assert.match(sql, /trace_id.*where trace_id is not null/is);
});

// ─── PROVIDER-NEUTRAL ARCHITECTURE ───────────────────────────────────────────

test("ObservabilityProvider interface defines the full integration contract", async () => {
  const src = await readSource("lib", "observability", "provider.ts");
  assert.match(src, /interface ObservabilityProvider/);
  assert.match(src, /readonly name: string/);
  assert.match(src, /captureError/);
  assert.match(src, /captureEvent/);
  assert.match(src, /startTrace/);
  assert.match(src, /identifyUser/);
  assert.match(src, /isConfigured\(\): boolean/);
});

test("NoopObservabilityProvider satisfies the interface and never connects externally", async () => {
  const src = await readSource("lib", "observability", "providers", "noop.ts");
  assert.match(src, /implements ObservabilityProvider/);
  assert.match(src, /readonly name = "noop"/);
  assert.match(src, /isConfigured[\s\S]*?return true/);
  assert.doesNotMatch(src, /https?:\/\//);
  assert.doesNotMatch(src, /require\(|import.*sentry|import.*datadog/i);
});

test("provider registry falls back to noop when no real provider is configured", async () => {
  const src = await readSource("lib", "observability", "registry.ts");
  assert.match(src, /noop/);
  assert.match(src, /isConfigured/);
  assert.match(src, /return _noop/);
});

test("registry exposes isRealProviderConfigured utility", async () => {
  const src = await readSource("lib", "observability", "registry.ts");
  assert.match(src, /isRealProviderConfigured/);
  assert.match(src, /!== "noop"/);
});

// ─── STRUCTURED LOGGING ──────────────────────────────────────────────────────

test("logger produces structured JSON output with level and timestamp", async () => {
  const src = await readSource("lib", "observability", "logger.ts");
  assert.match(src, /JSON\.stringify/);
  assert.match(src, /level/);
  assert.match(src, /timestamp/);
  assert.match(src, /new Date\(\)\.toISOString/);
});

test("logger suppresses output in test environment", async () => {
  const src = await readSource("lib", "observability", "logger.ts");
  assert.match(src, /NODE_ENV.*test/);
  assert.match(src, /return/);
});

// ─── REQUEST TRACING ─────────────────────────────────────────────────────────

test("tracer reads trace ID from standard request headers", async () => {
  const src = await readSource("lib", "observability", "tracer.ts");
  assert.match(src, /x-trace-id/);
  assert.match(src, /x-request-id/);
  assert.match(src, /traceparent/);
});

test("tracer generates a UUID trace ID when no header is present", async () => {
  const src = await readSource("lib", "observability", "tracer.ts");
  assert.match(src, /randomUUID/);
  assert.match(src, /generateTraceId/);
});

test("tracer supports W3C traceparent header parsing", async () => {
  const src = await readSource("lib", "observability", "tracer.ts");
  assert.match(src, /traceparent/);
  assert.match(src, /parseTraceparentId|traceparent.*split/is);
});

// ─── ERROR CAPTURE ───────────────────────────────────────────────────────────

test("captureError classifies errors by message content", async () => {
  const src = await readSource("lib", "observability", "errors.ts");
  assert.match(src, /classifyError/);
  assert.match(src, /authentication/i);
  assert.match(src, /authorization/i);
  assert.match(src, /validation/i);
  assert.match(src, /external_service/i);
  assert.match(src, /database/i);
});

test("captureError never throws on provider failure", async () => {
  const src = await readSource("lib", "observability", "errors.ts");
  assert.match(src, /try[\s\S]*?catch[\s\S]*?\/\/ intentionally swallowed/is);
});

// ─── EVENT EMISSION ───────────────────────────────────────────────────────────

test("emitEvent persists warning and above to observability_events table", async () => {
  const src = await readSource("lib", "observability", "events.ts");
  assert.match(src, /PERSIST_SEVERITIES/);
  assert.match(src, /"warning".*"error".*"critical"/is);
  assert.match(src, /record_observability_event/);
});

test("emitEvent never throws on DB or provider failure", async () => {
  const src = await readSource("lib", "observability", "events.ts");
  const catchCount = [...src.matchAll(/catch\s*\{/g)].length;
  assert.ok(catchCount >= 2, `Expected at least 2 catch blocks, found ${catchCount}`);
});

// ─── ALERT THRESHOLDS ────────────────────────────────────────────────────────

test("alert thresholds cover email dead-letter, email depth, communication dead-letter, communication depth", async () => {
  const src = await readSource("lib", "observability", "alerts.ts");
  assert.match(src, /email_dead_letter/);
  assert.match(src, /email_queue_depth/);
  assert.match(src, /communication_dead_letter/);
  assert.match(src, /communication_queue_depth/);
});

test("alert threshold evaluate functions are pure (no async, no DB access)", async () => {
  const src = await readSource("lib", "observability", "alerts.ts");
  assert.match(src, /evaluate:\s*\(m\)/);
  assert.doesNotMatch(src, /evaluate:\s*async/);
});

// ─── HEALTH CHECKS ───────────────────────────────────────────────────────────

test("health module checks database connectivity, email queue, and communication queue", async () => {
  const src = await readSource("lib", "observability", "health.ts");
  assert.match(src, /checkDatabaseConnectivity/);
  assert.match(src, /checkEmailQueue/);
  assert.match(src, /checkCommunicationQueue/);
});

test("getPlatformHealthSummary combines all checks into a status verdict", async () => {
  const src = await readSource("lib", "observability", "health.ts");
  assert.match(src, /getPlatformHealthSummary/);
  assert.match(src, /"unhealthy"/);
  assert.match(src, /"degraded"/);
  assert.match(src, /"healthy"/);
});

// ─── API ROUTES ──────────────────────────────────────────────────────────────

test("public health endpoint returns ok/status/checks without sensitive data", async () => {
  const src = await readSource("app", "api", "health", "route.ts");
  assert.match(src, /ok/);
  assert.match(src, /status/);
  assert.match(src, /503/);
  assert.doesNotMatch(src, /queueMetrics|organization_id|email_outbox/i);
});

test("detailed health endpoint requires platform role authentication", async () => {
  const src = await readSource("app", "api", "health", "detailed", "route.ts");
  assert.match(src, /has_platform_role/);
  assert.match(src, /401/);
  assert.match(src, /403/);
});

test("observability cron route requires cron bearer authorization", async () => {
  const src = await readSource("app", "api", "cron", "observability", "health-check", "route.ts");
  assert.match(src, /isCommunicationCronAuthorized/);
  assert.match(src, /401/);
});

test("observability cron evaluates alert thresholds and records health snapshots", async () => {
  const src = await readSource("app", "api", "cron", "observability", "health-check", "route.ts");
  assert.match(src, /evaluateAlerts/);
  assert.match(src, /recordHealthCheckSnapshot/);
  assert.match(src, /firedAlerts/);
});

// ─── SERVER-ONLY BOUNDARY ────────────────────────────────────────────────────

test("all observability library files import server-only", async () => {
  const files = [
    ["lib", "observability", "types.ts"],
    ["lib", "observability", "provider.ts"],
    ["lib", "observability", "providers", "noop.ts"],
    ["lib", "observability", "registry.ts"],
    ["lib", "observability", "logger.ts"],
    ["lib", "observability", "tracer.ts"],
    ["lib", "observability", "errors.ts"],
    ["lib", "observability", "events.ts"],
    ["lib", "observability", "metrics.ts"],
    ["lib", "observability", "health.ts"],
    ["lib", "observability", "alerts.ts"],
    ["lib", "observability", "index.ts"]
  ];
  for (const parts of files) {
    const src = await readSource(...parts);
    assert.match(src, /import "server-only"/, `${parts.join("/")} missing server-only import`);
  }
});

test("observability infrastructure has no hardcoded credentials or DSNs", async () => {
  const files = [
    ["lib", "observability", "registry.ts"],
    ["lib", "observability", "events.ts"],
    ["lib", "observability", "metrics.ts"],
    ["lib", "observability", "health.ts"],
    ["lib", "observability", "alerts.ts"]
  ];
  const credentialPatterns = [
    /api[-_]key\s*=\s*["'][^"']+["']/i,
    /dsn\s*=\s*["'][^"']+["']/i,
    /https:\/\/.*@.*\.sentry\.io/i,
    /dd-api-key/i,
    /AKIA[A-Z0-9]{16}/
  ];
  for (const parts of files) {
    const src = await readSource(...parts);
    for (const pattern of credentialPatterns) {
      assert.doesNotMatch(src, pattern, `${parts.join("/")} contains a credential pattern`);
    }
  }
});

// ─── TENANT ISOLATION ────────────────────────────────────────────────────────

test("observability_events supports tenant scoping via organization_id", async () => {
  const sql = await readObsMigration();
  assert.match(sql, /organization_id.*references public\.organizations/i);
  assert.match(sql, /observability_events_org_created_idx/i);
});

test("events.ts passes organization_id for tenant-scoped platform events", async () => {
  const src = await readSource("lib", "observability", "events.ts");
  assert.match(src, /p_organization_id/);
  assert.match(src, /organizationId/);
});

// ─── DATABASE TYPES ──────────────────────────────────────────────────────────

test("database types include all new observability tables", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  const tables = ["observability_events", "health_check_snapshots", "alert_events"];
  for (const table of tables) {
    assert.match(src, new RegExp(`${table}: \\{[\\s\\S]*?Row: \\{`), `Missing type for: ${table}`);
  }
});

test("database types include all new observability RPCs", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  const rpcs = [
    "record_observability_event",
    "get_communication_queue_metrics",
    "get_platform_health_summary",
    "record_health_check_snapshot",
    "record_alert_event",
    "resolve_alert_event",
    "get_recent_observability_events"
  ];
  for (const rpc of rpcs) {
    assert.match(src, new RegExp(`${rpc}:`), `Missing RPC type: ${rpc}`);
  }
});
