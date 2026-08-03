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

// ─── MIGRATION: ENUM EXTENSIONS ──────────────────────────────────────────────

test("billing migration adds pending_payment and pending_activation to subscription_status", async () => {
  const sql = await readMigration("billing_foundation");
  assert.match(sql, /add value.*pending_payment/i);
  assert.match(sql, /add value.*pending_activation/i);
});

// ─── MIGRATION: TABLES ───────────────────────────────────────────────────────

test("billing migration creates all required tables", async () => {
  const sql = await readMigration("billing_foundation");
  const tables = ["billing_plans", "billing_events", "payment_methods", "invoices", "invoice_line_items", "plan_changes"];
  for (const table of tables) {
    assert.match(sql, new RegExp(`create table public\\.${table}`, "i"), `Missing table: ${table}`);
  }
});

test("billing_plans table has the six required plan codes seeded", async () => {
  const sql = await readMigration("billing_foundation");
  const plans = [
    "communication_hub_monthly", "communication_hub_annual",
    "ai_front_desk_monthly",     "ai_front_desk_annual",
    "ai_business_operations_monthly", "ai_business_operations_annual"
  ];
  for (const plan of plans) {
    assert.match(sql, new RegExp(plan), `Missing seed plan: ${plan}`);
  }
});

test("billing_plans seeded plans default to is_active = false", async () => {
  const sql = await readMigration("billing_foundation");
  // The insert does not include is_active, relying on the column default of false
  assert.match(sql, /is_active.*boolean.*not null.*default false/i);
  const insertSection = sql.slice(sql.indexOf("insert into public.billing_plans"));
  assert.doesNotMatch(insertSection.slice(0, 500), /is_active.*true/i);
});

test("billing migration enables RLS on all new billing tables", async () => {
  const sql = await readMigration("billing_foundation");
  const tables = ["billing_plans", "billing_events", "payment_methods", "invoices", "invoice_line_items", "plan_changes"];
  for (const table of tables) {
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`, "i"),
      `RLS not enabled for ${table}`);
  }
});

test("billing migration revokes direct write access from authenticated for event/financial tables", async () => {
  const sql = await readMigration("billing_foundation");
  assert.match(sql, /revoke insert, update, delete on public\.billing_events/i);
  assert.match(sql, /revoke insert, update, delete on public\.invoices/i);
  assert.match(sql, /revoke insert, update, delete on public\.payment_methods/i);
});

// ─── MIGRATION: SUBSCRIPTION TABLE EXTENSIONS ────────────────────────────────

test("billing migration extends subscriptions with billing lifecycle columns", async () => {
  const sql = await readMigration("billing_foundation");
  assert.match(sql, /add column billing_plan_id/i);
  assert.match(sql, /add column payment_confirmed_at/i);
  assert.match(sql, /add column activated_at/i);
  assert.match(sql, /add column grace_period_ends_at/i);
  assert.match(sql, /add column suspended_at/i);
  assert.match(sql, /add column cancelled_at/i);
});

test("billing migration replaces unique indexes for hybrid package model", async () => {
  const sql = await readMigration("billing_foundation");
  assert.match(sql, /drop index.*subscriptions_one_live_org_scope_idx/i);
  assert.match(sql, /drop index.*subscriptions_one_live_location_scope_idx/i);
  assert.match(sql, /subscriptions_one_live_org_plan_idx/i);
  assert.match(sql, /subscriptions_one_live_location_plan_idx/i);
});

test("new unique indexes allow multiple active subscriptions per org (hybrid model)", async () => {
  const sql = await readMigration("billing_foundation");
  // The new indexes key on (organization_id, billing_plan_id) not just organization_id
  assert.match(sql, /organization_id, billing_plan_id[\s\S]*?where scope = 'organization'/is);
  // billing_plan_id IS NOT NULL so legacy trialing rows are excluded
  assert.match(sql, /billing_plan_id is not null/i);
});

// ─── MIGRATION: RPCS ─────────────────────────────────────────────────────────

test("billing migration defines all required RPCs", async () => {
  const sql = await readMigration("billing_foundation");
  const rpcs = [
    "get_billing_plans",
    "get_org_subscriptions",
    "create_pending_subscription",
    "confirm_subscription_payment",
    "approve_subscription_activation",
    "check_entitlement",
    "fail_subscription_payment",
    "suspend_subscription",
    "reactivate_subscription",
    "cancel_subscription",
    "get_org_invoices",
    "get_grace_period_expired_subscriptions"
  ];
  for (const rpc of rpcs) {
    assert.match(sql, new RegExp(`function public\\.${rpc}`, "i"), `Missing RPC: ${rpc}`);
  }
});

test("check_entitlement performs three-part gate: subscription + entitlements + activated_service", async () => {
  const sql = await readMigration("billing_foundation");
  const fnStart = sql.indexOf("function public.check_entitlement");
  const fnEnd = sql.indexOf("$$;", fnStart) + 3;
  const fn = sql.slice(fnStart, fnEnd);
  assert.match(fn, /status.*in.*'active'.*'past_due'/is);
  assert.match(fn, /entitlements.*p_package/is);
  assert.match(fn, /activated_services/i);
  assert.match(fn, /v_has_sub/i);
  assert.match(fn, /v_has_service/i);
});

test("past_due subscriptions retain access during grace period (check_entitlement)", async () => {
  const sql = await readMigration("billing_foundation");
  const fnStart = sql.indexOf("function public.check_entitlement");
  const fn = sql.slice(fnStart, sql.indexOf("$$;", fnStart));
  assert.match(fn, /'past_due'/i);
  assert.doesNotMatch(fn, /'suspended'.*'past_due'/i);
});

test("approve_subscription_activation sets current_period_start at activation not payment", async () => {
  const sql = await readMigration("billing_foundation");
  const fnStart = sql.indexOf("function public.approve_subscription_activation");
  const fn = sql.slice(fnStart, sql.indexOf("$$;", fnStart));
  assert.match(fn, /activated_at.*now\(\)/is);
  assert.match(fn, /current_period_start.*now\(\)/is);
  assert.match(fn, /current_period_end/i);
  // Must NOT set period at payment confirmation (that's a different function)
  assert.doesNotMatch(fn, /payment_confirmed_at.*current_period/is);
});

test("suspend_subscription preserves activated_services records (no service deletion)", async () => {
  const sql = await readMigration("billing_foundation");
  const fnStart = sql.indexOf("function public.suspend_subscription");
  const fn = sql.slice(fnStart, sql.indexOf("$$;", fnStart));
  // Sets status to suspended
  assert.match(fn, /'suspended'/i);
  // Does NOT delete or update activated_services
  assert.doesNotMatch(fn, /delete from.*activated_services/i);
  assert.doesNotMatch(fn, /update.*activated_services/i);
});

test("reactivate_subscription skips pending_activation (service already activated)", async () => {
  const sql = await readMigration("billing_foundation");
  const fnStart = sql.indexOf("function public.reactivate_subscription");
  const fn = sql.slice(fnStart, sql.indexOf("$$;", fnStart));
  // Goes directly to 'active', no pending_activation intermediate
  assert.match(fn, /'active'/i);
  assert.doesNotMatch(fn, /pending_activation/i);
});

test("fail_subscription_payment sets 7-day grace period", async () => {
  const sql = await readMigration("billing_foundation");
  const fnStart = sql.indexOf("function public.fail_subscription_payment");
  const fn = sql.slice(fnStart, sql.indexOf("$$;", fnStart));
  assert.match(fn, /interval '7 days'/i);
  assert.match(fn, /grace_period_ends_at/i);
});

test("approve_subscription_activation writes audit_logs entry", async () => {
  const sql = await readMigration("billing_foundation");
  const fnStart = sql.indexOf("function public.approve_subscription_activation");
  const fn = sql.slice(fnStart, sql.indexOf("$$;", fnStart));
  assert.match(fn, /insert into public\.audit_logs/i);
  assert.match(fn, /'subscription\.activated'/i);
});

test("invoice_number sequence generates INV-YYYY-NNNNNN format", async () => {
  const sql = await readMigration("billing_foundation");
  assert.match(sql, /create sequence.*invoice_number_seq/i);
  assert.match(sql, /generate_invoice_number/i);
  assert.match(sql, /'INV-'/i);
  assert.match(sql, /lpad.*invoice_number_seq/i);
});

test("approve_subscription_activation creates first recurring subscription invoice", async () => {
  const sql = await readMigration("billing_foundation");
  const fnStart = sql.indexOf("function public.approve_subscription_activation");
  const fn = sql.slice(fnStart, sql.indexOf("$$;", fnStart));
  assert.match(fn, /insert into public\.invoices/i);
  assert.match(fn, /'subscription'/i);
  assert.match(fn, /period_start/i);
});

test("confirm_subscription_payment creates activation-fee invoice when applicable", async () => {
  const sql = await readMigration("billing_foundation");
  const fnStart = sql.indexOf("function public.confirm_subscription_payment");
  const fn = sql.slice(fnStart, sql.indexOf("$$;", fnStart));
  assert.match(fn, /activation_fee_cents > 0/i);
  assert.match(fn, /'activation'/i);
  assert.match(fn, /invoice_line_items/i);
});

// ─── PROVIDER-NEUTRAL ARCHITECTURE ───────────────────────────────────────────

test("BillingProvider interface defines the full payment integration contract", async () => {
  const src = await readSource("lib", "billing", "provider.ts");
  assert.match(src, /interface BillingProvider/);
  assert.match(src, /readonly name: string/);
  assert.match(src, /createCustomer/);
  assert.match(src, /attachPaymentMethod/);
  assert.match(src, /charge\(/);
  assert.match(src, /isConfigured\(\): boolean/);
});

test("NoopBillingProvider never calls external endpoints", async () => {
  const src = await readSource("lib", "billing", "providers", "noop.ts");
  assert.match(src, /implements BillingProvider/);
  assert.match(src, /readonly name = "noop"/);
  assert.doesNotMatch(src, /https?:\/\//);
  assert.doesNotMatch(src, /require\(|import.*stripe|import.*braintree/i);
});

test("NoopBillingProvider isConfigured returns false (no provider connected)", async () => {
  const src = await readSource("lib", "billing", "providers", "noop.ts");
  assert.match(src, /isConfigured[\s\S]*?return false/);
});

test("billing registry falls back to noop and exposes isRealBillingProviderConfigured", async () => {
  const src = await readSource("lib", "billing", "registry.ts");
  assert.match(src, /noop/);
  assert.match(src, /isRealBillingProviderConfigured/);
  assert.match(src, /!== "noop"/);
});

// ─── ENTITLEMENTS ────────────────────────────────────────────────────────────

test("checkEntitlement wraps the three-part RPC check", async () => {
  const src = await readSource("lib", "billing", "entitlements.ts");
  assert.match(src, /check_entitlement/);
  assert.match(src, /p_org_id/);
  assert.match(src, /p_package/);
  assert.match(src, /p_location_id/);
});

test("checkEntitlement never throws — returns false on error", async () => {
  const src = await readSource("lib", "billing", "entitlements.ts");
  assert.match(src, /catch\s*\{/);
  assert.match(src, /granted: false/);
});

test("getOrgEntitlements merges org-scoped and location-scoped entitlements", async () => {
  const src = await readSource("lib", "billing", "entitlements.ts");
  assert.match(src, /scope.*organization/);
  assert.match(src, /scope.*location/);
});

// ─── SUBSCRIPTION LIFECYCLE ───────────────────────────────────────────────────

test("suspendExpiredGracePeriods calls get_grace_period_expired_subscriptions then suspend_subscription", async () => {
  const src = await readSource("lib", "billing", "subscriptions.ts");
  assert.match(src, /get_grace_period_expired_subscriptions/);
  assert.match(src, /suspend_subscription/);
  assert.match(src, /Promise\.allSettled/);
});

test("suspendExpiredGracePeriods tracks outcomes and surfaces any suspension failure", async () => {
  const src = await readSource("lib", "billing", "subscriptions.ts");
  assert.match(src, /suspended.*0/);
  assert.match(src, /errors.*0/);
  assert.match(src, /result\.suspended \+= 1/);
  assert.match(src, /outcomes\.filter\(\(outcome\) => outcome\.status === "rejected"\)/);
  assert.match(src, /if \(result\.errors > 0\)[\s\S]*throw new Error/);
});

// ─── API ROUTES ──────────────────────────────────────────────────────────────

test("billing plans API requires authentication", async () => {
  const src = await readSource("app", "api", "billing", "plans", "route.ts");
  assert.match(src, /getUser/);
  assert.match(src, /401/);
});

test("subscription activation API requires platform role", async () => {
  const src = await readSource("app", "api", "billing", "subscriptions", "[id]", "activate", "route.ts");
  assert.match(src, /has_platform_role/);
  assert.match(src, /403/);
  assert.match(src, /platform_admin.*operations.*billing_admin/s);
});

test("billing grace-period cron requires CRON_SECRET bearer", async () => {
  const src = await readSource("app", "api", "cron", "billing", "grace-period", "route.ts");
  assert.match(src, /isCommunicationCronAuthorized/);
  assert.match(src, /401/);
});

test("grace-period cron calls suspendExpiredGracePeriods", async () => {
  const src = await readSource("app", "api", "cron", "billing", "grace-period", "route.ts");
  assert.match(src, /suspendExpiredGracePeriods/);
});

// ─── VERCEL CRON SCHEDULING ───────────────────────────────────────────────────

test("vercel.json includes daily billing grace-period cron at 9am", async () => {
  const raw = await readSource("vercel.json");
  const config = JSON.parse(raw);
  const entry = config.crons.find((c) => c.path === "/api/cron/billing/grace-period");
  assert.ok(entry, "Missing cron for /api/cron/billing/grace-period");
  assert.equal(entry.schedule, "0 9 * * *");
});

// ─── SERVER-ONLY BOUNDARY ────────────────────────────────────────────────────

test("all billing library files import server-only", async () => {
  const files = [
    ["lib", "billing", "types.ts"],
    ["lib", "billing", "provider.ts"],
    ["lib", "billing", "providers", "noop.ts"],
    ["lib", "billing", "registry.ts"],
    ["lib", "billing", "plans.ts"],
    ["lib", "billing", "subscriptions.ts"],
    ["lib", "billing", "entitlements.ts"],
    ["lib", "billing", "invoices.ts"],
    ["lib", "billing", "events.ts"],
    ["lib", "billing", "index.ts"]
  ];
  for (const parts of files) {
    const src = await readSource(...parts);
    assert.match(src, /import "server-only"/, `${parts.join("/")} missing server-only`);
  }
});

test("billing infrastructure has no hardcoded credentials or API keys", async () => {
  const files = [
    ["lib", "billing", "registry.ts"],
    ["lib", "billing", "plans.ts"],
    ["lib", "billing", "subscriptions.ts"],
    ["lib", "billing", "entitlements.ts"],
    ["lib", "billing", "invoices.ts"]
  ];
  const patterns = [
    /sk_live_[A-Za-z0-9]+/,
    /api[-_]key\s*=\s*["'][^"']+["']/i,
    /AKIA[A-Z0-9]{16}/
  ];
  for (const parts of files) {
    const src = await readSource(...parts);
    for (const pattern of patterns) {
      assert.doesNotMatch(src, pattern, `${parts.join("/")} contains a credential pattern`);
    }
  }
});

// ─── DATABASE TYPES ───────────────────────────────────────────────────────────

test("database types include all new billing tables", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  const tables = ["billing_events", "billing_plans", "invoice_line_items", "invoices", "payment_methods", "plan_changes"];
  for (const table of tables) {
    assert.match(src, new RegExp(`${table}: \\{[\\s\\S]*?Row: \\{`), `Missing type: ${table}`);
  }
});

test("database types include all new billing RPCs", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  const rpcs = [
    "approve_subscription_activation",
    "cancel_subscription",
    "check_entitlement",
    "confirm_subscription_payment",
    "create_pending_subscription",
    "fail_subscription_payment",
    "get_billing_plans",
    "get_grace_period_expired_subscriptions",
    "get_org_invoices",
    "get_org_subscriptions",
    "reactivate_subscription",
    "suspend_subscription"
  ];
  for (const rpc of rpcs) {
    assert.match(src, new RegExp(`${rpc}:`), `Missing RPC type: ${rpc}`);
  }
});

test("database types subscription_status includes pending_payment and pending_activation", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  assert.match(src, /"pending_payment"/);
  assert.match(src, /"pending_activation"/);
  assert.match(src, /"suspended"/);
});

test("database types subscriptions Row includes new billing columns", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  assert.match(src, /billing_plan_id: string \| null/);
  assert.match(src, /activated_at: string \| null/);
  assert.match(src, /grace_period_ends_at: string \| null/);
  assert.match(src, /suspended_at: string \| null/);
  assert.match(src, /cancelled_at: string \| null/);
});
