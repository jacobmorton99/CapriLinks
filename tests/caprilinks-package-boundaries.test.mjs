import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  resolveSelfServeBusinessCategory,
  SELF_SERVE_BUSINESS_CATEGORIES
} from "../lib/onboarding/self-serve-categories.mjs";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

test("internal plan codes map explicitly to canonical package slugs by price lineage, including annual variants", async () => {
  const src = await readSource("lib", "package-identity.ts");
  // communication_hub (old $399 tier) is retired from the public ladder — maps
  // to no current public package, not silently relabeled as new Standard.
  for (const code of ["communication_hub", "communication_hub_monthly", "communication_hub_annual"]) {
    assert.match(src, new RegExp(`${code}: null`));
  }
  // Price-lineage mapping (reconciliation doc §2): old Pro (ai_front_desk) is
  // now Standard's position; old Pro+ (ai_business_operations) is now Pro's.
  for (const [code, slug] of [
    ["ai_front_desk_monthly", "standard"],
    ["ai_front_desk_annual", "standard"],
    ["ai_business_operations_monthly", "pro"],
    ["ai_business_operations_annual", "pro"]
  ]) {
    assert.match(src, new RegExp(`${code}: "${slug}"`));
  }
  assert.doesNotMatch(src, /includes\("pro"\)/);
  assert.doesNotMatch(src, /: "pro_plus"/);
});

test("customer access is location-scoped, catalog-consistent, and fails closed", async () => {
  const src = await readSource("lib", "access", "customer-gate.ts");
  assert.match(src, /async \(organizationId: string, locationId: string\)/);
  assert.match(src, /subscription\.location_id === locationId/);
  assert.match(src, /plan\.plan_code !== subscription\.plan_code \|\| plan\.scope !== subscription\.scope/);
  assert.match(src, /subscription\.scope === "organization" && subscription\.location_id === null/);
  const accessFunction = src.slice(
    src.indexOf("export const getCustomerAccess"),
    src.indexOf("export const isCustomerLocationLive")
  );
  const catchBlock = accessFunction.slice(accessFunction.lastIndexOf("} catch"));
  assert.match(catchBlock, /level: "no_subscription"/);
  assert.doesNotMatch(catchBlock, /level: "active"/);
});

test("every customer access call supplies the current location", async () => {
  const files = [
    ["app", "(customer)", "layout.tsx"],
    ["app", "(customer)", "(product)", "layout.tsx"],
    ["app", "(customer)", "activation", "page.tsx"]
  ];
  for (const parts of files) {
    const src = await readSource(...parts);
    assert.match(src, /getCustomerAccess\([^,]+,\s*(?:workspace\.current|current)\.locationId\)/);
  }
});

test("customer navigation exposes higher-tier surfaces only to their package", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /href: "\/ai-front-desk"[^\n]+packages: \["standard", "pro"\]/);
  assert.match(src, /href: "\/tasks"[^\n]+packages: \["pro"\]/);
  assert.match(src, /planSlugFromCode/);
});

test("profile setup uses exact plan identity and keeps Standard and Pro inside their behavior boundaries", async () => {
  const src = await readSource("components", "profile-editor.tsx");
  assert.match(src, /const slug = planSlugFromCode\(planCode\) \?\? "standard"/);
  assert.match(src, /Standard is limited to callback essentials after a missed call/);
  assert.match(src, /setupPackage === "pro"/);
  assert.match(src, /\{includesProPlus && \(\s*<Card>\s*<CardHeader>\s*<CardTitle[^>]*>Scheduling & booking preferences/);
  assert.match(src, /Qualification & Handoff/);
  assert.doesNotMatch(src, /includes\("pro"\)/);
});

test("profile policy rows start empty and never prefill invented business facts", async () => {
  const src = await readSource("components", "profile-editor.tsx");
  assert.match(src, /description: "" \}\]\)\} label="Add policy"/);
  assert.match(src, /Enter only your business-approved warranty terms/);
  assert.doesNotMatch(src, /Our work is guaranteed for 30 days|We are fully licensed and insured|Emergency service is available 24\/7/);
});

test("profile server action preserves package-locked fields instead of trusting hidden inputs", async () => {
  const src = await readSource("app", "actions", "profile.ts");
  assert.match(src, /planSlugFromCode\(current\.planCode\) \?\? "standard"/);
  assert.match(src, /faqs: includesPro \? faqs : existingRevision\.faqs/);
  assert.match(src, /lead_qualification_rules: includesPro/);
  assert.match(src, /workflow_rules: includesProPlus/);
  assert.match(src, /knowledge_sources: includesProPlus/);
});

test("launch confirmation wording is plan-aware and authorizes a reviewed route", async () => {
  const [form, action] = await Promise.all([
    readSource("components", "launch-confirmations-form.tsx"),
    readSource("app", "actions", "profile.ts")
  ]);
  assert.match(form, /phone_routing_authorized/);
  assert.match(form, /reviewed live-answering or overflow route/);
  assert.match(form, /after my team does not answer/);
  assert.match(action, /reviewed phone routing authorized/);
  assert.doesNotMatch(action, /connect missed-call forwarding and place a test call/);
});

test("self-serve onboarding shows the canonical Standard and Pro Worker rosters and rejects Enterprise", async () => {
  const [form, action, signup] = await Promise.all([
    readSource("components", "onboarding-form.tsx"),
    readSource("app", "actions", "onboarding.ts"),
    readSource("app", "signup", "page.tsx")
  ]);
  assert.match(form, /standard: \[/);
  assert.match(form, /"AI Receptionist — first contact and intake"/);
  assert.match(form, /"AI Customer Care Representative — planned routine customer care"/);
  assert.match(form, /pro: \[/);
  assert.match(form, /"AI Follow-Up Representative — planned pending conversations"/);
  assert.match(form, /"AI Office Manager — planned digital administration"/);
  assert.match(form, /"AI Dispatcher — planned service coordination"/);
  assert.match(action, /Enterprise requires a scoped conversation/);
  // "enterprise" superseded "pro_plus" as the contact-gated slug 2026-07-27
  // (docs/caprilinks-phase0-reconciliation-2026-07.md §2); the old pro_plus
  // redirect is kept in code for backward-compatible old-link handling.
  assert.match(signup, /if \(plan === "pro_plus" \|\| plan === "enterprise"\) redirect\("\/contact\?interest=enterprise"\)/);
});

test("self-serve onboarding uses one server-checked allowlist for only the three approved initial verticals", async () => {
  assert.deepEqual(
    SELF_SERVE_BUSINESS_CATEGORIES.map((category) => category.value),
    ["restoration", "hvac", "plumbing"]
  );
  for (const accepted of ["Restoration", "HVAC", "plumbing"]) {
    assert.ok(resolveSelfServeBusinessCategory(accepted));
  }
  for (const rejected of ["roofing", "med spa", "legal office", "law firm", "medical practice", "finance", "other"]) {
    assert.equal(resolveSelfServeBusinessCategory(rejected), null);
  }

  const [form, action] = await Promise.all([
    readSource("components", "onboarding-form.tsx"),
    readSource("app", "actions", "onboarding.ts")
  ]);
  assert.match(form, /SELF_SERVE_BUSINESS_CATEGORIES\.map/);
  assert.doesNotMatch(form, /med spa|legal office|law firm|medical practice/i);
  assert.match(action, /resolveSelfServeBusinessCategory/);
  assert.match(action, /not available in self-serve setup yet/);
  assert.ok(
    action.indexOf("if (!category)") < action.indexOf('rpc("complete_customer_onboarding_setup"'),
    "forged categories must fail before tenant or payment setup is created"
  );
});

test("onboarding commits one idempotent transaction and redirects existing workspaces away from setup", async () => {
  const [action, page, sql] = await Promise.all([
    readSource("app", "actions", "onboarding.ts"),
    readSource("app", "onboarding", "page.tsx"),
    readSource("supabase", "migrations", "202607130007_atomic_customer_onboarding.sql")
  ]);
  assert.match(action, /rpc\("complete_customer_onboarding_setup"/);
  assert.doesNotMatch(action, /rpc\("create_customer_foundation"|\.from\("locations"\)\.update|rpc\("save_business_ai_profile_draft"/);
  assert.match(page, /getCurrentWorkspace\(\{ required: false \}\)/);
  assert.match(page, /if \(current\) redirect\("\/billing"\)/);
  assert.match(sql, /pg_advisory_xact_lock/);
  assert.match(sql, /customer_onboarding_setups/);
  assert.match(sql, /revoke all on function public\.create_customer_foundation[\s\S]*authenticated/i);
  assert.doesNotMatch(sql, /insert into public\.subscriptions/i);
});

test("package fit recommendation cannot average away a higher-tier requirement", async () => {
  const src = await readSource("app", "get-started", "page.tsx");
  assert.match(src, /Math\.max\(\.\.\.values\.map/);
  assert.doesNotMatch(src, /const average/);
});

test("Stripe Checkout uses plan codes, requires the full test catalog, and includes one-time setup Price IDs", async () => {
  const src = await readSource("lib", "billing", "stripe-checkout.ts");
  assert.match(src, /communication_hub_monthly: process\.env\.STRIPE_PRICE_STANDARD/);
  assert.match(src, /ai_front_desk_monthly: process\.env\.STRIPE_PRICE_PRO/);
  assert.match(src, /STRIPE_PRICE_PRO_SETUP/);
  assert.match(src, /activationFeeCents > 0 && !setupPriceId/);
  assert.match(src, /isStripeCheckoutCatalogConfigured/);
  assert.match(src, /\.\.\.\(priceIds\.setupPriceId \? \[\{ price: priceIds\.setupPriceId/);
  assert.doesNotMatch(src, /priceIdForPlanName/);
});

test("Stripe webhook never treats unpaid Checkout completion as confirmed payment", async () => {
  const src = await readSource("app", "api", "webhooks", "stripe", "route.ts");
  assert.match(src, /session\.payment_status !== "paid"/);
  assert.match(src, /checkout\.session\.async_payment_succeeded/);
  assert.match(src, /status: 500/);
});

test("cancelled or failed Checkout sessions leave a tenant-checked resume path", async () => {
  const [action, page] = await Promise.all([
    readSource("app", "actions", "checkout.ts"),
    readSource("app", "(customer)", "billing", "page.tsx")
  ]);
  assert.match(action, /export async function resumeCheckoutAction/);
  assert.match(action, /\.eq\("organization_id", subscription\.organization_id\)/);
  assert.match(action, /\.eq\("status", "pending_payment"\)/);
  assert.match(action, /redirect\("\/billing\?payment=retry"\)/);
  assert.match(page, /Resume secure checkout/);
  assert.match(page, /payment === "cancelled"/);
});

test("customer billing renders canonical package names instead of legacy database labels", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.match(src, /packageNameFromPlanCode/);
  assert.match(src, /s\.scope === "organization" \|\| s\.locationId === current\.locationId/);
  assert.doesNotMatch(src, /\{plan\.name\}|\{sub\.plan\?\.name/);
});

test("unfinished Pro+, integration, and reporting routes fail closed", async () => {
  for (const route of ["ai-business-operations", "integrations", "reports"]) {
    const src = await readSource("app", "(customer)", "(product)", route, "page.tsx");
    assert.match(src, /notFound\(\)/);
  }
});

test("dashboard labels notification inbox state rather than fabricating delivery readiness", async () => {
  const src = await readSource("app", "(customer)", "(product)", "dashboard", "page.tsx");
  assert.match(src, /label="Notification inbox"/);
  assert.doesNotMatch(src, /label="Alert delivery"/);
});

test("activation reads phone evidence and never infers a successful call from arbitrary conversations", async () => {
  const src = await readSource("app", "(customer)", "activation", "page.tsx");
  assert.match(src, /phone_routing_setups/);
  assert.match(src, /phone_routing_verifications/);
  assert.doesNotMatch(src, /\.from\("conversations"\)/);
});

test("database package templates are cumulative across Standard, Pro, and Pro+", async () => {
  const sql = await readSource(
    "supabase",
    "migrations",
    "202607130005_cumulative_package_entitlements.sql"
  );
  assert.match(sql, /ai_front_desk_monthly[\s\S]*communication_hub[\s\S]*ai_front_desk/i);
  assert.match(sql, /ai_business_operations_monthly[\s\S]*communication_hub[\s\S]*ai_front_desk[\s\S]*ai_business_operations/i);
  assert.match(sql, /update public\.subscriptions/i);
  assert.match(sql, /subscription\.billing_plan_id = plan\.id/i);
  assert.match(sql, /insert into public\.activated_services/i);
  assert.match(sql, /activation\.status = 'live'/i);
  assert.match(sql, /where public\.activated_services\.status = 'active'/i);
});

test("tasks are gated to Pro in routes, actions, dashboards, and the database", async () => {
  const [listPage, detailPage, actions, dashboard, sql] = await Promise.all([
    readSource("app", "(customer)", "(product)", "tasks", "page.tsx"),
    readSource("app", "(customer)", "(product)", "tasks", "[taskId]", "page.tsx"),
    readSource("app", "actions", "tasks.ts"),
    readSource("app", "(customer)", "(product)", "dashboard", "page.tsx"),
    readSource("supabase", "migrations", "202607130005_cumulative_package_entitlements.sql")
  ]);
  for (const source of [listPage, detailPage, actions]) {
    assert.match(source, /planSlugFromCode\(current\.planCode\) !== "pro"/);
  }
  assert.match(dashboard, /isProPlus \? <Card>/);
  // The real DB-level security boundary is keyed to the stable ai_business_operations
  // entitlement identifier, unaffected by the display-slug crosswalk correction above.
  assert.match(sql, /create trigger enforce_pro_plus_task_mutation/i);
  assert.match(sql, /before insert or update or delete on public\.tasks/i);
  assert.match(sql, /'ai_business_operations'/i);
});
