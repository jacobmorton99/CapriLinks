import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const migrationsDir = path.join(root, "supabase", "migrations");

async function readMigration(name) {
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();
  const file = files.find((f) => f.includes(name));
  assert.ok(file, `${name} migration must exist`);
  return readFile(path.join(migrationsDir, file), "utf8");
}

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// ─── AUTH HARDENING MIGRATION ─────────────────────────────────────────────────

test("auth_hardening migration exists and defines create_customer_foundation", async () => {
  const sql = await readMigration("auth_hardening");
  assert.match(sql, /create or replace function public\.create_customer_foundation/i);
});

test("create_customer_foundation checks email confirmation before org creation", async () => {
  const sql = await readMigration("auth_hardening");
  assert.match(sql, /confirmed_at/i);
  assert.match(sql, /auth\.users.*where id = auth\.uid\(\)/is);
  assert.match(sql, /email confirmation required/i);
});

test("email confirmation check happens before name validation and membership check", async () => {
  const sql = await readMigration("auth_hardening");
  const confirmIdx = sql.indexOf("email confirmation required");
  const nameIdx = sql.indexOf("Organization, location, and business names are required");
  const memberIdx = sql.indexOf("Account already belongs to an organization");
  assert.ok(confirmIdx < nameIdx, "email confirmation check must precede name validation");
  assert.ok(confirmIdx < memberIdx, "email confirmation check must precede membership check");
});

test("create_customer_foundation preserves audit_logs write on successful creation", async () => {
  const sql = await readMigration("auth_hardening");
  assert.match(sql, /insert into public\.audit_logs/i);
  assert.match(sql, /'organization\.created'/i);
});

test("create_customer_foundation retains grant to authenticated role", async () => {
  const sql = await readMigration("auth_hardening");
  assert.match(sql, /grant execute on function public\.create_customer_foundation.*to authenticated/i);
});

test("create_customer_foundation uses security definer with search_path = public", async () => {
  const sql = await readMigration("auth_hardening");
  assert.match(sql, /security definer/i);
  assert.match(sql, /set search_path = public/i);
});

// ─── SERVER ACTION ────────────────────────────────────────────────────────────

test("recordLoginAudit server action exists", async () => {
  const src = await readSource("app", "actions", "auth.ts");
  assert.match(src, /"use server"/);
  assert.match(src, /recordLoginAudit/);
});

test("recordLoginAudit writes auth.login action to audit_logs", async () => {
  const src = await readSource("app", "actions", "auth.ts");
  assert.match(src, /audit_logs/);
  assert.match(src, /"auth\.login"/);
  assert.match(src, /"password"/);
});

test("recordLoginAudit verifies session before writing audit event", async () => {
  const src = await readSource("app", "actions", "auth.ts");
  assert.match(src, /getUser/);
  assert.match(src, /if \(!user\) return/);
});

test("recordLoginAudit uses admin client to bypass RLS", async () => {
  const src = await readSource("app", "actions", "auth.ts");
  assert.match(src, /createAdminClient/);
});

test("recordLoginAudit swallows errors so audit never breaks login", async () => {
  const src = await readSource("app", "actions", "auth.ts");
  assert.match(src, /catch\s*\{/);
});

// ─── LOGOUT ROUTE AUDIT ───────────────────────────────────────────────────────

test("logout route writes auth.logout audit event before signOut", async () => {
  const src = await readSource("app", "auth", "logout", "route.ts");
  assert.match(src, /audit_logs/);
  assert.match(src, /"auth\.logout"/);
  const auditIdx = src.indexOf("audit_logs");
  const signOutIdx = src.indexOf("signOut()");
  assert.ok(auditIdx < signOutIdx, "audit write must precede signOut()");
});

test("logout route uses admin client for audit write", async () => {
  const src = await readSource("app", "auth", "logout", "route.ts");
  assert.match(src, /createAdminClient/);
});

test("logout route audit failure does not block the logout redirect", async () => {
  const src = await readSource("app", "auth", "logout", "route.ts");
  assert.match(src, /catch\s*\{/);
  assert.match(src, /audit failure must never block logout/i);
});

// ─── CALLBACK ROUTE AUDIT ────────────────────────────────────────────────────

test("callback route writes audit event after successful session exchange", async () => {
  const src = await readSource("app", "auth", "callback", "route.ts");
  assert.match(src, /audit_logs/);
  assert.match(src, /auth\.login/);
  assert.match(src, /email_link/);
});

test("callback route distinguishes password reset from login events", async () => {
  const src = await readSource("app", "auth", "callback", "route.ts");
  assert.match(src, /auth\.password_reset_session/);
  assert.match(src, /reset-password/);
});

test("callback route audit failure does not block the redirect", async () => {
  const src = await readSource("app", "auth", "callback", "route.ts");
  assert.match(src, /catch\s*\{/);
  assert.match(src, /audit failure must never block the redirect/i);
});

// ─── AUTH CARD WIRING ─────────────────────────────────────────────────────────

test("auth-card imports and calls recordLoginAudit after successful password login", async () => {
  const src = await readSource("components", "auth-card.tsx");
  assert.match(src, /recordLoginAudit/);
  assert.match(src, /await recordLoginAudit\(\)/);
  const auditIdx = src.indexOf("await recordLoginAudit()");
  const pushIdx = src.indexOf('router.push("/business-ai-profile")');
  assert.ok(auditIdx < pushIdx, "recordLoginAudit must be called before router.push");
});

// ─── ADMIN LOGIN DISCOVERABILITY ──────────────────────────────────────────────

test("auth-card shows platform admin link on login mode only", async () => {
  const src = await readFile(path.join(root, "components", "auth-card.tsx"), "utf8");
  assert.match(src, /\/admin\/login/);
  assert.match(src, /Platform admin\? Sign in here/);
  // Link must be inside the mode === "login" conditional block
  const loginBlock = src.match(/mode === "login"[\s\S]+?Platform admin\? Sign in here/)?.[0] ?? "";
  assert.ok(loginBlock.length > 0, "admin login link must be gated to mode === login");
});

test("middleware always allows /admin/login without any auth check", async () => {
  const src = await readFile(path.join(root, "middleware.ts"), "utf8");
  // isAdminLogin must return response (passthrough) before any auth logic runs
  const earlyReturn = src.match(/isAdminLogin[\s\S]{0,60}return response/)?.[0] ?? "";
  assert.ok(earlyReturn.length > 0, "/admin/login must short-circuit before auth checks");
});

test("BACC_ENABLE_DEV_ADMIN bypass is always gated on NODE_ENV !== production", async () => {
  const src = await readFile(path.join(root, "middleware.ts"), "utf8");
  // Both the env flag and the non-production guard must be on the same line/expression
  assert.match(src, /BACC_ENABLE_DEV_ADMIN.*NODE_ENV.*production|NODE_ENV.*production.*BACC_ENABLE_DEV_ADMIN/);
});

test("BACC_ENABLE_DEV_ADMIN bypass also requires bacc_dev_admin cookie", async () => {
  const src = await readFile(path.join(root, "middleware.ts"), "utf8");
  assert.match(src, /bacc_dev_admin/);
  // Both env check and cookie check must appear together in the dev bypass block
  const devBlock = src.match(/devAdminEnabled[\s\S]{0,200}hasDevAdminSession/)?.[0] ?? "";
  assert.ok(devBlock.length > 0, "dev bypass requires both env flag and cookie");
});

test("admin portal requires a platform role — any user without one is redirected to /forbidden", async () => {
  const src = await readFile(path.join(root, "middleware.ts"), "utf8");
  assert.match(src, /\/forbidden/);
  assert.match(src, /verifiedPlatformAccess/);
  assert.match(src, /!verifiedPlatformAccess/);
});

// ─── LEGACY CUSTOMER ROUTE COVERAGE ──────────────────────────────────────────

test("legacyCustomerRoutes covers billing, support, ai-business-operations, integrations, and reports", async () => {
  const src = await readFile(path.join(root, "middleware.ts"), "utf8");
  const listMatch = src.match(/legacyCustomerRoutes\s*=\s*\[([\s\S]*?)\]/);
  assert.ok(listMatch, "legacyCustomerRoutes array must exist in middleware.ts");
  const list = listMatch[1];
  for (const route of ["/billing", "/support", "/ai-business-operations", "/integrations", "/reports"]) {
    assert.match(list, new RegExp(`"${route}"`), `legacyCustomerRoutes must include ${route}`);
  }
});

// ─── VERCEL CRON CONFIGURATION ────────────────────────────────────────────────

test("vercel.json exists and defines cron jobs", async () => {
  const raw = await readSource("vercel.json");
  const config = JSON.parse(raw);
  assert.ok(Array.isArray(config.crons), "vercel.json must have a crons array");
  assert.ok(config.crons.length >= 3, `Expected at least 3 cron entries, got ${config.crons.length}`);
});

test("vercel.json schedules communications process cron every 2 minutes", async () => {
  const raw = await readSource("vercel.json");
  const config = JSON.parse(raw);
  const entry = config.crons.find((c) => c.path === "/api/cron/communications/process");
  assert.ok(entry, "Missing cron for /api/cron/communications/process");
  assert.equal(entry.schedule, "*/2 * * * *");
});

test("vercel.json schedules email process cron every 2 minutes", async () => {
  const raw = await readSource("vercel.json");
  const config = JSON.parse(raw);
  const entry = config.crons.find((c) => c.path === "/api/cron/email/process");
  assert.ok(entry, "Missing cron for /api/cron/email/process");
  assert.equal(entry.schedule, "*/2 * * * *");
});

test("vercel.json schedules observability health check every 5 minutes", async () => {
  const raw = await readSource("vercel.json");
  const config = JSON.parse(raw);
  const entry = config.crons.find((c) => c.path === "/api/cron/observability/health-check");
  assert.ok(entry, "Missing cron for /api/cron/observability/health-check");
  assert.equal(entry.schedule, "*/5 * * * *");
});

// ─── DEPLOYMENT READINESS ────────────────────────────────────────────────────

test("checkConfiguration validates required environment variables", async () => {
  const src = await readSource("lib", "observability", "health.ts");
  assert.match(src, /checkConfiguration/);
  assert.match(src, /NEXT_PUBLIC_SUPABASE_URL/);
  assert.match(src, /NEXT_PUBLIC_SUPABASE_ANON_KEY/);
  assert.match(src, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(src, /CRON_SECRET/);
});

test("checkConfiguration returns unhealthy when required env vars are missing", async () => {
  const src = await readSource("lib", "observability", "health.ts");
  assert.match(src, /missing.*join|Missing required/i);
  assert.match(src, /"unhealthy"/);
});

test("checkConfiguration is exported from observability index", async () => {
  const src = await readSource("lib", "observability", "index.ts");
  assert.match(src, /checkConfiguration/);
});
