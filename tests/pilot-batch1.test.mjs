import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// ─── CUSTOMER NAV: NEW LINKS ──────────────────────────────────────────────────

test("customer-shell includes Dashboard nav link", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /href: "\/dashboard"/);
  assert.match(src, /LayoutDashboard/);
});

test("customer-shell includes Leads nav link", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /href: "\/leads"/);
  assert.match(src, /UsersRound/);
});

test("customer-shell includes Tasks nav link", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /href: "\/tasks"/);
  assert.match(src, /ListTodo/);
});

test("customer-shell includes Notifications nav link", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /href: "\/notifications"/);
  assert.match(src, /Bell/);
});

test("customer-shell includes Settings nav link", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /href: "\/settings"/);
  assert.match(src, /Settings/);
});

// ─── PRODUCT_ROUTES MEMBERSHIP ────────────────────────────────────────────────

test("Dashboard is a product-gated route", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /PRODUCT_ROUTES[^)]+\/dashboard/s);
});

test("Leads is a product-gated route", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /PRODUCT_ROUTES[^)]+\/leads/s);
});

test("Tasks is a product-gated route", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /PRODUCT_ROUTES[^)]+\/tasks/s);
});

test("AI Front Desk is a real, product-gated nav entry (Phase 5.1)", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /href: "\/ai-front-desk"/);
  assert.match(src, /PRODUCT_ROUTES[^)]+\/ai-front-desk/s);
});

test("Notifications is NOT a product-gated route", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  // Capture only the Set literal — stops at the closing ]);
  const productRoutesBlock = src.match(/const PRODUCT_ROUTES\s*=\s*new Set\(\[[\s\S]*?\]\)/)?.[0] ?? "";
  assert.ok(productRoutesBlock.length > 0, "PRODUCT_ROUTES block not found");
  assert.doesNotMatch(productRoutesBlock, /\/notifications/);
});

test("Settings is NOT a product-gated route", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  const productRoutesBlock = src.match(/const PRODUCT_ROUTES\s*=\s*new Set\(\[[\s\S]*?\]\)/)?.[0] ?? "";
  assert.ok(productRoutesBlock.length > 0, "PRODUCT_ROUTES block not found");
  assert.doesNotMatch(productRoutesBlock, /\/settings/);
});

// ─── STUB ROUTES REMOVED ──────────────────────────────────────────────────────
// AI Front Desk graduated from stub to a real, product-gated nav entry in
// Phase 5.1 — see "AI Front Desk is a real, product-gated nav entry" below.
// AI Business Operations, Reports, and Integrations remain stubs.

test("AI Business Operations is NOT in customer nav", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.doesNotMatch(src, /\/ai-business-operations/);
});

test("Reports is NOT in customer nav", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  const navItems = src.match(/const ALL_NAV_ITEMS[\s\S]+?\];/)?.[0] ?? "";
  assert.doesNotMatch(navItems, /\/reports/);
});

test("Integrations is NOT in customer nav", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  const navItems = src.match(/const ALL_NAV_ITEMS[\s\S]+?\];/)?.[0] ?? "";
  assert.doesNotMatch(navItems, /\/integrations/);
});

test("stub icon imports are removed (Bot, BrainCircuit, BarChart3, Cable)", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.doesNotMatch(src, /\bBot\b/);
  assert.doesNotMatch(src, /BrainCircuit/);
  assert.doesNotMatch(src, /BarChart3/);
  assert.doesNotMatch(src, /\bCable\b/);
});

// ─── NOTIFICATION BADGE ───────────────────────────────────────────────────────

test("CustomerShell accepts unreviewedCount prop", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /unreviewedCount\s*\??\s*:/);
});

test("notification badge renders when unreviewedCount > 0", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /unreviewedCount > 0/);
  assert.match(src, /showBadge/);
});

test("notification badge shows 99+ when count exceeds 99", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /99\+/);
  assert.match(src, /unreviewedCount > 99/);
});

// ─── CUSTOMER LAYOUT: UNREVIEWED COUNT WIRED ─────────────────────────────────

test("customer layout imports getUnreviewedNotificationCount", async () => {
  const src = await readSource("app", "(customer)", "layout.tsx");
  assert.match(src, /getUnreviewedNotificationCount/);
  assert.match(src, /from.*notifications/);
});

test("customer layout fetches auth user for badge count", async () => {
  const src = await readSource("app", "(customer)", "layout.tsx");
  assert.match(src, /supabase\.auth\.getUser\(\)/);
  assert.match(src, /createClient/);
});

test("customer layout passes unreviewedCount to CustomerShell", async () => {
  const src = await readSource("app", "(customer)", "layout.tsx");
  assert.match(src, /unreviewedCount=\{unreviewedCount\}/);
});

test("customer layout resolves count to 0 when user is not authenticated", async () => {
  const src = await readSource("app", "(customer)", "layout.tsx");
  assert.match(src, /Promise\.resolve\(0\)/);
});

// ─── NOTIFICATION COUNT FUNCTION ──────────────────────────────────────────────

test("getUnreviewedNotificationCount is exported from notifications.ts", async () => {
  const src = await readSource("lib", "portal", "notifications.ts");
  assert.match(src, /export async function getUnreviewedNotificationCount/);
});

test("getUnreviewedNotificationCount queries unreviewed (reviewed_at IS NULL) notifications", async () => {
  const src = await readSource("lib", "portal", "notifications.ts");
  assert.match(src, /\.is\("reviewed_at", null\)/);
});

test("getUnreviewedNotificationCount scopes to location and user", async () => {
  const src = await readSource("lib", "portal", "notifications.ts");
  assert.match(src, /\.eq\("location_id", locationId\)/);
  assert.match(src, /recipient_user_id/);
});

test("getUnreviewedNotificationCount never throws — returns 0 on failure", async () => {
  const src = await readSource("lib", "portal", "notifications.ts");
  assert.match(src, /catch[\s\S]{0,30}return 0/);
});

// ─── CRON_SECRET SAFETY ───────────────────────────────────────────────────────

test("grace-period cron returns 503 when CRON_SECRET is not configured", async () => {
  const src = await readSource("app", "api", "cron", "billing", "grace-period", "route.ts");
  assert.match(src, /process\.env\.CRON_SECRET/);
  assert.match(src, /status: 503/);
});

test("grace-period cron CRON_SECRET check comes before auth check", async () => {
  const src = await readSource("app", "api", "cron", "billing", "grace-period", "route.ts");
  const cronIdx = src.indexOf("process.env.CRON_SECRET");
  // Use the function call (with argument) to skip the import line
  const authIdx = src.indexOf("isCommunicationCronAuthorized(request)");
  assert.ok(cronIdx > -1, "CRON_SECRET guard not found");
  assert.ok(authIdx > -1, "auth check not found");
  assert.ok(cronIdx < authIdx, "CRON_SECRET guard must precede the auth check");
});

test("grace-period cron 503 message references CRON_SECRET by name", async () => {
  const src = await readSource("app", "api", "cron", "billing", "grace-period", "route.ts");
  assert.match(src, /CRON_SECRET is not configured/);
});

// ─── OBSERVABILITY: CONFIGURATION CHECK ──────────────────────────────────────

test("observability health-check route imports checkConfiguration", async () => {
  const src = await readSource("app", "api", "cron", "observability", "health-check", "route.ts");
  assert.match(src, /checkConfiguration/);
  assert.match(src, /from.*observability\/health/);
});

test("observability health-check calls checkConfiguration and records its snapshot", async () => {
  const src = await readSource("app", "api", "cron", "observability", "health-check", "route.ts");
  assert.match(src, /checkConfiguration\(\)/);
  assert.match(src, /recordHealthCheckSnapshot/);
});

test("observability health-check includes configuration check in response", async () => {
  const src = await readSource("app", "api", "cron", "observability", "health-check", "route.ts");
  assert.match(src, /allChecks/);
  assert.match(src, /allChecks\.map/);
});

test("lib/observability/health checkConfiguration validates CRON_SECRET", async () => {
  const src = await readSource("lib", "observability", "health.ts");
  assert.match(src, /checkConfiguration/);
  assert.match(src, /CRON_SECRET/);
});
