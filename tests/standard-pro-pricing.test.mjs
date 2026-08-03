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

// ─── LEGACY RETIREMENT (docs/caprilinks-phase0-reconciliation-2026-07.md §9b item 3) ─

test("retirement migration deactivates the legacy $399 communication_hub tier", async () => {
  const sql = await readMigration("retire_legacy_standard");
  assert.match(sql, /update public\.billing_plans/);
  assert.match(sql, /set is_active = false/);
  assert.match(sql, /where plan_code = 'communication_hub_monthly'/);
});

test("retirement migration deliberately leaves real Pro checkout inactive", async () => {
  const sql = await readMigration("retire_legacy_standard");
  // ai_business_operations_monthly stays is_active = false this pass — it's still
  // scope = 'organization' while doctrine expects per-location purchase, so this
  // migration must not update it (a documentary comment explaining why is fine),
  // and must not touch annual variants either.
  assert.doesNotMatch(sql, /where plan_code = 'ai_business_operations_monthly'/);
  assert.doesNotMatch(sql, /_annual/);
});

// ─── ACTIVE / SELECTABLE SPLIT (site data) ───────────────────────────────────

// "Enterprise" superseded "Pro+" as the public custom-tier name 2026-07-27
// (docs/caprilinks-phase0-reconciliation-2026-07.md §2).
test("pricingPlans marks Standard and Pro as self-serve, Enterprise as not", async () => {
  const src = await readSource("lib", "site-data.ts");
  const block = src.slice(src.indexOf("export const pricingPlans"));
  const planBlocks = block.split(/name: "/).slice(1);
  const standard = planBlocks.find((b) => b.startsWith("Standard"));
  const pro = planBlocks.find((b) => b.startsWith("Pro\""));
  const enterprise = planBlocks.find((b) => b.startsWith("Enterprise"));
  assert.ok(standard && pro && enterprise, "all three plan blocks must be found");
  assert.match(standard, /selfServe: true/);
  assert.match(pro, /selfServe: true/);
  assert.match(enterprise, /selfServe: false/);
});

// Dollar amounts reflect the 2026-07-27 package merge: Standard absorbed the old
// Pro price/setup, Pro absorbed the old Pro+ price/setup, and Enterprise dropped
// the old "From $1,499" framing for a fixed self-serve Pro price plus a
// contact-quoted Enterprise tier (reconciliation doc §2).
test("pricingPlans reflects the new dollar amounts", async () => {
  const src = await readSource("lib", "site-data.ts");
  assert.match(src, /monthly: "\$599\/mo"/);
  assert.match(src, /setup: "\$299 setup"/);
  assert.match(src, /monthly: "\$1,499\/mo"/);
  assert.match(src, /setup: "\$799 setup"/);
  assert.match(src, /monthly: "Contact Sales"/);
  assert.match(src, /setup: "Custom"/);
  assert.doesNotMatch(src, /monthly: "\$399\/mo"/);
});

test("public package surfaces use the centralized product catalog", async () => {
  const surfaces = [
    {
      pagePath: ["app", "packages", "page.tsx"],
      priceRendererPath: ["app", "packages", "page.tsx"]
    },
    {
      pagePath: ["app", "pricing", "page.tsx"],
      priceRendererPath: ["app", "pricing", "page.tsx"]
    },
    {
      pagePath: ["app", "setup", "page.tsx"],
      priceRendererPath: ["components", "package-onboarding-experience.tsx"]
    },
    {
      pagePath: ["app", "get-started", "page.tsx"],
      priceRendererPath: ["app", "get-started", "page.tsx"]
    }
  ];

  for (const { pagePath, priceRendererPath } of surfaces) {
    const src = await readSource(...pagePath);
    const priceRenderer = await readSource(...priceRendererPath);
    assert.match(src, /@\/lib\/site-data/, `${pagePath.join("/")} must import the catalog`);
    assert.doesNotMatch(
      src,
      /\b(?:planDetails|planCopy|PACKAGE_DATA|planSlugs)\b/,
      `${pagePath.join("/")} must not maintain a parallel package definition`
    );
    assert.match(
      priceRenderer,
      /monthlyPrefix/,
      `${priceRendererPath.join("/")} must render the optional From prefix`
    );
  }
});

test("public package surfaces do not repeat unsupported legacy capability claims", async () => {
  const sources = await Promise.all([
    readSource("app", "page.tsx"),
    readSource("components", "homepage-request-experience.tsx"),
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

test("packages page routes every plan, including Pro+, to package review", async () => {
  const src = await readSource("app", "packages", "page.tsx");
  assert.match(src, /pricingPlans\.map\(\(plan\) =>/);
  assert.match(src, /<PackageSelectLink planSlug=\{plan\.slug\} href=\{`\/setup\?plan=\$\{plan\.slug\}`\}>/);
  assert.match(src, /Review \{plan\.name\}/);
});

test("pricing page routes every plan, including Pro+, to package review", async () => {
  const src = await readSource("app", "pricing", "page.tsx");
  assert.match(src, /pricingPlans\.map\(\(plan\) =>/);
  assert.match(src, /href=\{`\/setup\?plan=\$\{plan\.slug\}`\}/);
  assert.match(src, /Review \{plan\.name\}/);
});

test("package-fit recommendation routes every result, including Pro+, to package review", async () => {
  const src = await readSource("app", "get-started", "page.tsx");
  assert.match(src, /const plan = getPricingPlan\(recommendation\)/);
  assert.match(src, /href=\{`\/setup\?plan=\$\{plan\.slug\}`\}/);
  assert.match(src, /Review \{plan\.name\}/);
});

test("home package CTAs route every mapped plan, including Pro+, to package review", async () => {
  const src = await readSource("app", "page.tsx");
  assert.match(src, /pricingPlans\.map\(\(plan\) =>/);
  assert.match(src, /href=\{`\/setup\?plan=\$\{plan\.slug\}`\}/);
  assert.match(src, /Review \{plan\.name\}/);
});

test("home and pricing package cards reveal Worker capabilities in place", async () => {
  const [home, pricing, roster, expandable] = await Promise.all([
    readSource("app", "page.tsx"),
    readSource("app", "pricing", "page.tsx"),
    readSource("components", "package-worker-roster.tsx"),
    readSource("components", "worker-expand-details.tsx")
  ]);

  for (const page of [home, pricing]) {
    assert.match(page, /<PackageWorkerRoster workers=\{plan\.workers\}/);
  }
  assert.match(home, /Included AI Workers/);
  assert.match(pricing, /included AI/);
  assert.doesNotMatch(pricing, /plan\.features\.map/);
  assert.doesNotMatch(home, /plan\.publicFraming|details\.limitations/);
  assert.match(roster, /workers\.map\(\(worker\) =>/);
  assert.match(roster, /worker\.publicTitle/);
  assert.match(roster, /worker\.ownershipStatement/);
  assert.match(roster, /worker\.publicResponsibilities\.map/);
  assert.match(roster, /worker\.publicLimitations\.map/);
  assert.match(roster, /worker\.publicClaim/);
  assert.match(roster, /WorkerAvailabilityBadge/);
  assert.match(expandable, /<details/);
  assert.match(expandable, /<summary/);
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

test("pricing page setup-fee caption does not say 'charged at signup' for non-self-serve plans", async () => {
  const src = await readSource("app", "pricing", "page.tsx");
  assert.match(src, /plan\.selfServe \? ", confirmed before payment" : ", scoped on your call"/);
  assert.doesNotMatch(src, /charged at signup/);
});

test("pricing cancellation FAQ defers to support and governing terms", async () => {
  const src = await readSource("app", "pricing", "page.tsx");
  assert.match(src, /Contact support to request a plan change or cancellation/);
  assert.match(src, /applicable Terms of Service/);
  assert.doesNotMatch(src, /from your billing page|setup fee is non-refundable/i);
});

test("setup page lets Pro+ complete package review and experience before the contact gate", async () => {
  const [page, experience] = await Promise.all([
    readSource("app", "setup", "page.tsx"),
    readSource("components", "package-onboarding-experience.tsx")
  ]);
  assert.match(page, /pricingPlans\.find\(\(plan\) => plan\.slug === value\)/);
  assert.match(page, /<PackageOnboardingExperience planSlug=\{selectedPlan\} \/>/);
  assert.match(experience, /Start Bounded Preview/);
  assert.match(experience, /fit\.canCreateAccount \? \(/);
  assert.match(experience, /href=\{`\/signup\?plan=\$\{planSlug\}`\}/);
  assert.match(experience, /href=\{`\/contact\?interest=\$\{planSlug\}&path=business-fit`\}/);
});

// "Enterprise" superseded "Pro+" as the contact-gated public tier 2026-07-27
// (docs/caprilinks-phase0-reconciliation-2026-07.md §2).
test("signup and onboarding remain contact-gated for Enterprise", async () => {
  const [signup, onboarding] = await Promise.all([
    readSource("app", "signup", "page.tsx"),
    readSource("app", "onboarding", "page.tsx")
  ]);
  for (const src of [signup, onboarding]) {
    assert.match(src, /if \(plan === "pro_plus" \|\| plan === "enterprise"\) redirect\("\/contact\?interest=enterprise"\)/);
  }
});

// ─── CONSISTENT REVIEW LANGUAGE ACROSS TIERS ─────────────────────────────────
// The contact gate is about scoping before payment only — every tier must
// still describe the same managed review/activation pipeline after payment.

test("Enterprise review names the same managed review and activation pipeline as every package", async () => {
  const [experience, journey] = await Promise.all([
    readSource("components", "package-onboarding-experience.tsx"),
    readSource("lib", "customer-journey.ts")
  ]);
  // "Enterprise" superseded "Pro+" as the public custom-tier name 2026-07-27
  // (docs/caprilinks-phase0-reconciliation-2026-07.md §2).
  assert.match(experience, /Enterprise can be reviewed and experienced here/);
  assert.match(experience, /\{ORDER_USAGE_DISCLOSURES\.billing\}/);
  assert.match(journey, /configuration, review, testing, internal verification, and customer approval/);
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
