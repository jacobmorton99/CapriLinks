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

// ─── PRICING (migration) ──────────────────────────────────────────────────────

test("pricing migration sets Standard to $399/mo, $0 setup, active", async () => {
  const sql = await readMigration("update_standard_pro_pricing");
  const block = sql.slice(sql.indexOf("communication_hub_monthly"));
  assert.match(sql, /where plan_code = 'communication_hub_monthly'/);
  const statement = sql.slice(0, sql.indexOf("where plan_code = 'communication_hub_monthly'"));
  const lastUpdate = statement.slice(statement.lastIndexOf("update public.billing_plans"));
  assert.match(lastUpdate, /recurring_price_cents = 39900/);
  assert.match(lastUpdate, /activation_fee_cents = 0/);
  assert.match(lastUpdate, /is_active = true/);
  void block;
});

test("pricing migration sets Pro to $599/mo, $299 setup, active", async () => {
  const sql = await readMigration("update_standard_pro_pricing");
  const idx = sql.indexOf("where plan_code = 'ai_front_desk_monthly'");
  assert.ok(idx > -1, "ai_front_desk_monthly update not found");
  const statement = sql.slice(0, idx);
  const lastUpdate = statement.slice(statement.lastIndexOf("update public.billing_plans"));
  assert.match(lastUpdate, /recurring_price_cents = 59900/);
  assert.match(lastUpdate, /activation_fee_cents = 29900/);
  assert.match(lastUpdate, /is_active = true/);
});

test("pricing migration sets Pro+ to $1,499/mo, $799 setup, but keeps it inactive", async () => {
  const sql = await readMigration("update_standard_pro_pricing");
  const idx = sql.indexOf("where plan_code = 'ai_business_operations_monthly'");
  assert.ok(idx > -1, "ai_business_operations_monthly update not found");
  const statement = sql.slice(0, idx);
  const lastUpdate = statement.slice(statement.lastIndexOf("update public.billing_plans"));
  assert.match(lastUpdate, /recurring_price_cents = 149900/);
  assert.match(lastUpdate, /activation_fee_cents = 79900/);
  assert.match(lastUpdate, /is_active = false/);
});

test("pricing migration does not touch annual plan variants", async () => {
  const sql = await readMigration("update_standard_pro_pricing");
  assert.doesNotMatch(sql, /_annual/);
});

// ─── ACTIVE / SELECTABLE SPLIT (site data) ───────────────────────────────────

test("pricingPlans marks Standard and Pro as self-serve, Pro+ as not", async () => {
  const src = await readSource("lib", "site-data.ts");
  const block = src.slice(src.indexOf("export const pricingPlans"));
  const planBlocks = block.split(/name: "/).slice(1);
  const standard = planBlocks.find((b) => b.startsWith("Standard"));
  const pro = planBlocks.find((b) => b.startsWith("Pro\""));
  const proPlus = planBlocks.find((b) => b.startsWith("Pro+"));
  assert.ok(standard && pro && proPlus, "all three plan blocks must be found");
  assert.match(standard, /selfServe: true/);
  assert.match(pro, /selfServe: true/);
  assert.match(proPlus, /selfServe: false/);
});

test("pricingPlans reflects the new dollar amounts", async () => {
  const src = await readSource("lib", "site-data.ts");
  assert.match(src, /monthly: "\$399\/mo"/);
  assert.match(src, /setup: "\$0 setup"/);
  assert.match(src, /monthly: "\$599\/mo"/);
  assert.match(src, /setup: "\$299 setup"/);
  assert.match(src, /monthly: "\$1,499\/mo"/);
  assert.match(src, /setup: "\$799 setup"/);
});

// ─── CTA BEHAVIOR ─────────────────────────────────────────────────────────────

test("packages page routes self-serve plans to /setup and Pro+ to /contact", async () => {
  const src = await readSource("app", "packages", "page.tsx");
  assert.match(src, /plan\.selfServe \? \(/);
  assert.match(src, /href=\{`\/setup\?plan=\$\{detail\.slug\}`\}/);
  assert.match(src, /href="\/contact">\s*\n\s*Talk to Us/);
});

test("pricing page routes self-serve plans to /setup and Pro+ to /contact", async () => {
  const src = await readSource("app", "pricing", "page.tsx");
  assert.match(src, /plan\.selfServe \? \(/);
  assert.match(src, /href=\{`\/setup\?plan=\$\{planSlugs\[plan\.name\]\}`\}/);
  assert.match(src, /href="\/contact">\s*\n\s*Talk to Us/);
});

test("pricing page setup-fee caption does not say 'charged at signup' for non-self-serve plans", async () => {
  const src = await readSource("app", "pricing", "page.tsx");
  assert.match(src, /plan\.selfServe \? ", charged at signup" : ", set up on your call"/);
});

test("setup page defensively routes plan=pro_plus to Talk to Us instead of account creation", async () => {
  const src = await readSource("app", "setup", "page.tsx");
  const ctaBlock = src.slice(src.indexOf('<div className="mt-6 flex flex-wrap gap-3">'));
  assert.match(ctaBlock, /planData\.selfServe \? \(/);
  assert.match(ctaBlock, /href=\{`\/signup\?plan=\$\{selectedPlan\}`\}/);
  assert.match(ctaBlock, /href="\/contact">\s*\n\s*Talk to Us/);
});

test("setup page 'what happens next' steps differ for the contact-gated plan", async () => {
  const src = await readSource("app", "setup", "page.tsx");
  assert.match(src, /planData\.selfServe\s*\n\s*\? \[/);
  assert.match(src, /Talk with us about your locations, routing, and operational needs/);
});

// ─── CONSISTENT REVIEW LANGUAGE ACROSS TIERS ─────────────────────────────────
// The contact gate is about scoping before payment only — every tier must
// still describe the same managed review/activation pipeline after payment.

test("setup page's contact-gated flow still names the same review/activation pipeline as self-serve plans", async () => {
  const src = await readSource("app", "setup", "page.tsx");
  assert.match(src, /same review process as every package/);
});

test("packages page's shared 'every package' section is not scoped to a specific plan", async () => {
  const src = await readSource("app", "packages", "page.tsx");
  const sharedIdx = src.indexOf("const shared");
  const sharedLine = src.slice(sharedIdx, src.indexOf("];", sharedIdx));
  assert.match(sharedLine, /Setup review before activation/);
  // Must not single out Pro+ as the only reviewed tier
  assert.doesNotMatch(sharedLine, /Pro\+/);
});

// ─── STRIPE / PAYMENT PATH UNTOUCHED ─────────────────────────────────────────

test("checkout action still gates on isRealBillingProviderConfigured and falls back to manual billing", async () => {
  const src = await readSource("app", "actions", "checkout.ts");
  assert.match(src, /isRealBillingProviderConfigured/);
  assert.match(src, /redirect\("\/billing"\)/);
});

test("admin manual payment confirmation action is unchanged", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /export async function adminConfirmPaymentAction/);
  assert.match(src, /confirm_subscription_payment/);
});
