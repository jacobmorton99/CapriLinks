import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// ─── ADMIN CAPABILITY: COMMUNICATION_MANAGE ───────────────────────────────────

test("admin permissions include communication_manage capability", async () => {
  const src = await readSource("lib", "auth", "admin-permissions.ts");
  assert.match(src, /communication_manage/);
});

test("communication_manage maps to platform_admin and operations", async () => {
  const src = await readSource("lib", "auth", "admin-permissions.ts");
  assert.match(src, /communication_manage:\s*\["platform_admin",\s*"operations"/);
});

test("communication_manage maps to support for incident visibility", async () => {
  const src = await readSource("lib", "auth", "admin-permissions.ts");
  assert.match(src, /communication_manage:\s*\[[\s\S]{0,60}"support"/);
});

test("admin route table includes /admin/communications", async () => {
  const src = await readSource("lib", "auth", "admin-permissions.ts");
  assert.match(src, /\/admin\/communications.*communication_manage/);
});

test("admin navigation includes Communications link", async () => {
  const src = await readSource("lib", "auth", "admin-permissions.ts");
  assert.match(src, /href: "\/admin\/communications"/);
  assert.match(src, /label: "Communications"/);
});

// ─── ADMIN COMMUNICATION QUERIES ─────────────────────────────────────────────

test("admin communication queries file exists", async () => {
  const src = await readSource("lib", "admin", "communication-queries.ts");
  assert.match(src, /import "server-only"/);
});

test("admin communication queries use createAdminClient for cross-org visibility", async () => {
  const src = await readSource("lib", "admin", "communication-queries.ts");
  assert.match(src, /createAdminClient/);
  assert.match(src, /from.*@\/lib\/supabase\/admin/);
});

test("admin communication queries fetch communication_endpoints", async () => {
  const src = await readSource("lib", "admin", "communication-queries.ts");
  assert.match(src, /from\("communication_endpoints"\)/);
});

test("admin communication queries fetch conversations for activity counts", async () => {
  const src = await readSource("lib", "admin", "communication-queries.ts");
  assert.match(src, /from\("conversations"\)/);
});

test("admin communication queries fetch dead-letter outbox items", async () => {
  const src = await readSource("lib", "admin", "communication-queries.ts");
  assert.match(src, /from\("communication_outbox"\)/);
  assert.match(src, /dead_letter/);
});

test("admin communication queries fetch activated_services for entitlement status", async () => {
  const src = await readSource("lib", "admin", "communication-queries.ts");
  assert.match(src, /from\("activated_services"\)/);
  assert.match(src, /communication_hub/);
});

test("admin communication queries expose pilotReady signal per location", async () => {
  const src = await readSource("lib", "admin", "communication-queries.ts");
  assert.match(src, /pilotReady/);
  assert.match(src, /endpointActive && serviceActive/);
});

test("admin communication queries export AdminCommunicationLocation type", async () => {
  const src = await readSource("lib", "admin", "communication-queries.ts");
  assert.match(src, /export type AdminCommunicationLocation/);
});

// ─── ADMIN COMMUNICATIONS PAGE ────────────────────────────────────────────────

test("admin communications page exists", async () => {
  const src = await readSource("app", "(admin)", "admin", "communications", "page.tsx");
  assert.ok(src.length > 0);
});

test("admin communications page imports getAdminCommunicationLocations", async () => {
  const src = await readSource("app", "(admin)", "admin", "communications", "page.tsx");
  assert.match(src, /getAdminCommunicationLocations/);
  assert.match(src, /from.*communication-queries/);
});

test("admin communications page shows outbound mode", async () => {
  const src = await readSource("app", "(admin)", "admin", "communications", "page.tsx");
  assert.match(src, /getSmsOutboundMode/);
  assert.match(src, /Outbound mode/);
});

test("admin communications page shows pilot-ready count in stats", async () => {
  const src = await readSource("app", "(admin)", "admin", "communications", "page.tsx");
  assert.match(src, /[Pp]ilot.ready/);
  assert.match(src, /pilotReadyCount/);
});

test("admin communications page shows dead-letter count", async () => {
  const src = await readSource("app", "(admin)", "admin", "communications", "page.tsx");
  assert.match(src, /[Dd]ead.letter/);
  assert.match(src, /totalDeadLetter/);
});

test("admin communications page shows pre-pilot checklist", async () => {
  const src = await readSource("app", "(admin)", "admin", "communications", "page.tsx");
  assert.match(src, /[Cc]hecklist|checklist/);
  assert.match(src, /test_allowlist/);
  assert.match(src, /TWILIO_ACCOUNT_SID/);
});

test("admin communications page shows empty state when no endpoints provisioned", async () => {
  const src = await readSource("app", "(admin)", "admin", "communications", "page.tsx");
  assert.match(src, /No SMS endpoints provisioned/);
});

test("admin communications page is a server component (no 'use client')", async () => {
  const src = await readSource("app", "(admin)", "admin", "communications", "page.tsx");
  assert.doesNotMatch(src, /^"use client"/m);
  assert.doesNotMatch(src, /^'use client'/m);
});

// ─── CUSTOMER HUB: ACCESS GATES ──────────────────────────────────────────────

test("product layout redirects pending_payment customers away from all product routes", async () => {
  const src = await readSource("app", "(customer)", "(product)", "layout.tsx");
  assert.match(src, /pending_payment/);
  assert.match(src, /redirect\("\/billing"\)/);
});

test("product layout redirects pending_activation customers to activation page", async () => {
  const src = await readSource("app", "(customer)", "(product)", "layout.tsx");
  assert.match(src, /pending_activation/);
  assert.match(src, /redirect\("\/activation"\)/);
});

test("product layout renders AccessBlocked for suspended/cancelled/expired customers", async () => {
  const src = await readSource("app", "(customer)", "(product)", "layout.tsx");
  assert.match(src, /isBlocked/);
  assert.match(src, /AccessBlocked/);
});

test("Communication Hub entitlement gate blocks unentitled customers at the query layer", async () => {
  const src = await readSource("lib", "communications", "queries.ts");
  assert.match(src, /has_active_communication_entitlement/);
  assert.match(src, /if \(!entitled\)/);
});

test("Communication Hub entitlement gate renders PortalForbiddenState in the UI", async () => {
  const src = await readSource("app", "(customer)", "(product)", "communication-hub", "page.tsx");
  assert.match(src, /!view\.entitled/);
  assert.match(src, /PortalForbiddenState/);
  assert.match(src, /Messages unavailable/);
});

// ─── OUTBOUND SAFETY GATE ─────────────────────────────────────────────────────

test("outbound mode defaults to disabled — no accidental live SMS", async () => {
  const src = await readSource("lib", "communications", "outbound-policy.mjs");
  assert.match(src, /getSmsOutboundMode\(value = process\.env\.COMMUNICATION_SMS_OUTBOUND_MODE\)/);
  assert.match(src, /MODES\.has\(value\) \? value : "disabled"/);
});

test("test_allowlist mode only sends to verified phone numbers in allowlist", async () => {
  const src = await readSource("lib", "communications", "outbound-policy.mjs");
  assert.match(src, /E164_PATTERN/);
  assert.match(src, /testAllowlist\.includes\(recipient\)/);
});

test("outbox processor returns early without claiming work when mode is disabled", async () => {
  const src = await readSource("lib", "communications", "service.ts");
  assert.match(src, /if \(outboundMode === "disabled"\) return \[\]/);
});

// ─── NO SAMPLE DATA ───────────────────────────────────────────────────────────

test("Communication Hub page does not import or render sample data", async () => {
  const src = await readSource("app", "(customer)", "(product)", "communication-hub", "page.tsx");
  assert.doesNotMatch(src, /sample-data|sampleData|SAMPLE/);
  assert.doesNotMatch(src, /import.*sample/i);
});

test("admin communications page does not import or render sample data", async () => {
  const src = await readSource("app", "(admin)", "admin", "communications", "page.tsx");
  assert.doesNotMatch(src, /sample-data|sampleData|SAMPLE/);
});

// ─── TENANT ISOLATION ─────────────────────────────────────────────────────────

test("customer hub queries scope all reads to workspace.locationId", async () => {
  const src = await readSource("lib", "communications", "queries.ts");
  assert.match(src, /\.eq\("location_id", workspace\.locationId\)/);
  // Ensure it appears multiple times (conversations + messages + contact)
  const matches = src.match(/\.eq\("location_id", workspace\.locationId\)/g) ?? [];
  assert.ok(matches.length >= 3, `Expected ≥3 location_id scopes, got ${matches.length}`);
});

test("admin communication queries scope conversations by channel not by location (cross-org view)", async () => {
  const src = await readSource("lib", "admin", "communication-queries.ts");
  // Admin sees all; isolation happens at the data join layer, not via location_id filter
  assert.match(src, /\.eq\("channel", "sms"\)/);
  assert.doesNotMatch(src, /\.eq\("location_id", workspace/);
});
