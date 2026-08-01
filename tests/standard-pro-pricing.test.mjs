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

test("pricingPlans marks only Standard self-serve and keeps Pro unavailable", async () => {
  const src = await readSource("lib", "site-data.ts");
  const block = src.slice(src.indexOf("export const pricingPlans"));
  const planBlocks = block.split(/name: "/).slice(1);
  const standard = planBlocks.find((b) => b.startsWith("Standard"));
  const pro = planBlocks.find((b) => b.startsWith("Pro\""));
  const enterprise = planBlocks.find((b) => b.startsWith("Enterprise"));
  assert.ok(standard && pro && enterprise, "all three plan blocks must be found");
  assert.match(standard, /selfServe: true/);
  assert.match(pro, /selfServe: false/);
  assert.match(pro, /commercialStatus: "not_for_general_purchase"/);
  assert.match(enterprise, /selfServe: false/);
});

test("public pricing shows the real Standard and Pro amounts, gated to different acquisition paths", async () => {
  const src = await readSource("lib", "site-data.ts");
  assert.match(src, /monthly: "\$599\/mo"/);
  assert.match(src, /setup: "\$299 setup"/);
  assert.match(src, /monthly: "\$1,499\/mo"/);
  assert.match(src, /setup: "\$799 setup"/);
  // Pro's real price is shown (matching the migration's inactive-but-real
  // ai_business_operations_monthly figures); selfServe: false is what keeps
  // it off the instant-checkout path, not a hidden/placeholder price.
  assert.match(src, /slug: "pro"[\s\S]*?selfServe: false/);
});

test("public package surfaces use the centralized product catalog", async () => {
  const pagePaths = [
    ["app", "packages", "page.tsx"],
    ["app", "pricing", "page.tsx"],
    ["app", "setup", "page.tsx"],
    ["app", "get-started", "page.tsx"]
  ];

  for (const pagePath of pagePaths) {
    const src = await readSource(...pagePath);
    assert.match(src, /@\/lib\/site-data/, `${pagePath.join("/")} must import the catalog`);
    assert.doesNotMatch(
      src,
      /\b(?:planDetails|planCopy|PACKAGE_DATA|planSlugs)\b/,
      `${pagePath.join("/")} must not maintain a parallel package definition`
    );
    assert.match(src, /monthlyPrefix/, `${pagePath.join("/")} must render the optional From prefix`);
  }
});

test("public package surfaces do not repeat unsupported legacy capability claims", async () => {
  const sources = await Promise.all([
    readSource("app", "packages", "page.tsx"),
    readSource("app", "pricing", "page.tsx"),
    readSource("app", "setup", "page.tsx"),
    readSource("app", "get-started", "page.tsx")
  ]);
  const src = sources.join("\n");

  assert.doesNotMatch(
    src,
    /Operational reporting|Full lifecycle automation|Full automation|Booking and scheduling assistance|cleaner scheduling|full workflow automation/i
  );
});

// ─── CTA BEHAVIOR ─────────────────────────────────────────────────────────────

test("packages page routes Standard to setup and Pro to a sales conversation", async () => {
  const src = await readSource("app", "packages", "page.tsx");
  assert.match(src, /plan\.selfServe \? \(/);
  assert.match(src, /href=\{`\/setup\?plan=\$\{plan\.slug\}`\}/);
  assert.match(src, /href=\{`\/contact\?interest=\$\{plan\.slug\}`\}/);
  assert.match(src, /Talk to Sales About Pro/);
});

test("pricing page routes Standard to setup and Pro to a sales conversation", async () => {
  const src = await readSource("app", "pricing", "page.tsx");
  assert.match(src, /plan\.selfServe \? \(/);
  assert.match(src, /href=\{`\/setup\?plan=\$\{plan\.slug\}`\}/);
  assert.match(src, /href=\{`\/contact\?interest=\$\{plan\.slug\}`\}/);
  assert.match(src, /Talk to Sales About Pro/);
});

test("package-fit recommendation preserves Standard setup and Pro sales-conversation paths", async () => {
  const src = await readSource("app", "get-started", "page.tsx");
  assert.match(src, /const plan = getPricingPlan\(recommendation\)/);
  assert.match(src, /href=\{plan\.selfServe \? `\/setup\?plan=\$\{plan\.slug\}` : `\/contact\?interest=\$\{plan\.slug\}`\}/);
  // Enterprise superseded Pro+ as the contact-gated tier 2026-07-27
  // (docs/caprilinks-phase0-reconciliation-2026-07.md §2); the CTA now names
  // whichever plan was recommended instead of hardcoding a retired name.
  assert.match(src, /Talk to Sales About Pro/);
});

test("package-fit questionnaire exposes progress and native radio semantics", async () => {
  const src = await readSource("app", "get-started", "page.tsx");
  assert.match(src, /role="progressbar"/);
  assert.match(src, /aria-valuenow=\{progress\}/);
  assert.match(src, /<fieldset/);
  assert.match(src, /<legend className="sr-only">/);
  assert.match(src, /type="radio"/);
  assert.match(src, /name=\{question\.id\}/);
  assert.match(src, /checked=\{selected\}/);
  assert.match(src, /onChange=\{\(\) =>/);
});

test("pricing page shows a setup fee only for the managed release", async () => {
  const src = await readSource("app", "pricing", "page.tsx");
  assert.match(src, /plan\.commercialStatus === "managed_release"/);
  assert.match(src, /confirmed before payment/);
  assert.doesNotMatch(src, /charged at signup/);
});

test("pricing cancellation FAQ defers to support and governing terms", async () => {
  const src = await readSource("app", "pricing", "page.tsx");
  assert.match(src, /Contact support to request a plan change or cancellation/);
  assert.match(src, /applicable Terms of Service/);
  assert.doesNotMatch(src, /from your billing page|setup fee is non-refundable/i);
});

test("setup page routes non-self-serve plans to a sales conversation", async () => {
  const src = await readSource("app", "setup", "page.tsx");
  const ctaBlock = src.slice(src.indexOf('<div className="mt-6 flex flex-wrap gap-3">'));
  assert.match(ctaBlock, /planData\.selfServe \? \(/);
  assert.match(ctaBlock, /href=\{`\/signup\?plan=\$\{selectedPlan\}`\}/);
  assert.match(ctaBlock, /href=\{`\/contact\?interest=\$\{planData\.slug\}`\}/);
  assert.match(ctaBlock, /Talk to Sales About Pro/);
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
  assert.match(sharedLine, /Managed review before activation/);
  // Must not single out Pro+ as the only reviewed tier
  assert.doesNotMatch(sharedLine, /Pro\+/);
});

// ─── STRIPE / PAYMENT PATH ───────────────────────────────────────────────────

test("checkout action resolves test checkout lazily from a complete catalog and retains manual fallback", async () => {
  const src = await readSource("app", "actions", "checkout.ts");
  assert.match(src, /isStripeCheckoutCatalogConfigured/);
  assert.match(src, /planCode:\s+plan\.planCode/);
  assert.match(src, /activationFeeCents:\s+plan\.activationFeeCents/);
  assert.match(src, /redirect\("\/billing"\)/);
});

test("admin manual payment confirmation action is unchanged", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /export async function adminConfirmPaymentAction/);
  assert.match(src, /confirm_subscription_payment/);
});
