import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

async function fileExists(...parts) {
  try {
    await stat(path.join(root, ...parts));
    return true;
  } catch {
    return false;
  }
}

// ─── ACCESS GATE UTILITY ──────────────────────────────────────────────────────

test("customer-gate.ts exists in lib/access", async () => {
  assert.ok(await fileExists("lib", "access", "customer-gate.ts"));
});

test("customer-gate defines all required AccessLevel values", async () => {
  const src = await readSource("lib", "access", "customer-gate.ts");
  const levels = [
    "no_subscription", "pending_payment", "pending_activation",
    "active", "past_due", "suspended", "cancelled", "expired"
  ];
  for (const level of levels) {
    assert.match(src, new RegExp(level), `Missing AccessLevel: ${level}`);
  }
});

test("customer-gate exports getCustomerAccess wrapped with React cache", async () => {
  const src = await readSource("lib", "access", "customer-gate.ts");
  assert.match(src, /import.*cache.*from.*react/);
  assert.match(src, /cache\s*\(/);
  assert.match(src, /getCustomerAccess/);
});

test("customer-gate exports canAccessProduct and isBlocked helpers", async () => {
  const src = await readSource("lib", "access", "customer-gate.ts");
  assert.match(src, /export function canAccessProduct/);
  assert.match(src, /export function isBlocked/);
});

test("canAccessProduct returns true only for active and past_due", async () => {
  const src = await readSource("lib", "access", "customer-gate.ts");
  assert.match(src, /canAccessProduct[\s\S]{0,200}active.*past_due|past_due.*active/);
});

test("isBlocked covers suspended, cancelled, and expired", async () => {
  const src = await readSource("lib", "access", "customer-gate.ts");
  assert.match(src, /isBlocked[\s\S]{0,200}suspended/);
  assert.match(src, /isBlocked[\s\S]{0,200}cancelled|isBlocked[\s\S]{0,200}expired/);
});

test("customer-gate treats trialing as active access (legacy accounts)", async () => {
  const src = await readSource("lib", "access", "customer-gate.ts");
  assert.match(src, /trialing/);
  assert.match(src, /isTrialing.*true|isTrialing: true/);
});

test("customer-gate treats an expired or missing past-due grace deadline as suspended", async () => {
  const src = await readSource("lib", "access", "customer-gate.ts");
  assert.match(src, /bestStatus === "past_due"/);
  assert.match(src, /new Date\(best\.grace_period_ends_at\)\.getTime\(\) <= Date\.now\(\)/);
  assert.match(src, /level: "suspended"/);
});

test("customer-gate is server-only", async () => {
  const src = await readSource("lib", "access", "customer-gate.ts");
  assert.match(src, /import "server-only"/);
});

test("customer-gate fails closed on DB error because access must be proven", async () => {
  const src = await readSource("lib", "access", "customer-gate.ts");
  // The catch block must not rethrow — it returns a fallback access level
  const accessFunction = src.slice(
    src.indexOf("export const getCustomerAccess"),
    src.indexOf("export const isCustomerLocationLive")
  );
  const catchBlock = accessFunction.slice(accessFunction.lastIndexOf("} catch"));
  assert.match(catchBlock, /no_subscription/);
  assert.doesNotMatch(catchBlock, /level:\s*"active"/);
});

test("customer-gate does not turn legacy organization-scoped Pro+ into portal access for every location", async () => {
  const src = await readSource("lib", "access", "customer-gate.ts");
  assert.match(src, /select\("id, plan_code, scope, package"\)/);
  assert.match(src, /subscription\.scope === "organization" && plan\.package === "ai_business_operations"/);
  assert.match(src, /return false/);
});

// ─── PRODUCT ROUTE GROUP ─────────────────────────────────────────────────────

test("(product)/layout.tsx exists as the gate for product routes", async () => {
  assert.ok(await fileExists("app", "(customer)", "(product)", "layout.tsx"));
});

test("(product)/layout.tsx redirects no_subscription to /billing", async () => {
  const src = await readSource("app", "(customer)", "(product)", "layout.tsx");
  assert.match(src, /no_subscription/);
  assert.match(src, /redirect.*\/billing/);
});

test("(product)/layout.tsx redirects pending_payment to /billing", async () => {
  const src = await readSource("app", "(customer)", "(product)", "layout.tsx");
  assert.match(src, /pending_payment/);
  assert.match(src, /redirect.*\/billing/);
});

test("(product)/layout.tsx redirects pending_activation to /activation", async () => {
  const src = await readSource("app", "(customer)", "(product)", "layout.tsx");
  assert.match(src, /pending_activation/);
  assert.match(src, /redirect.*\/activation/);
});

test("(product)/layout.tsx renders AccessBlocked for suspended/cancelled/expired", async () => {
  const src = await readSource("app", "(customer)", "(product)", "layout.tsx");
  assert.match(src, /isBlocked/);
  assert.match(src, /AccessBlocked/);
});

test("(product)/layout.tsx shows past-due banner without blocking access", async () => {
  const src = await readSource("app", "(customer)", "(product)", "layout.tsx");
  assert.match(src, /past_due/);
  assert.match(src, /past.?due|Payment past due/i);
  // Must render children (not redirect) for past_due
  assert.match(src, /\{children\}/);
});

test("(product)/layout.tsx past-due banner links to /billing", async () => {
  const src = await readSource("app", "(customer)", "(product)", "layout.tsx");
  assert.match(src, /href.*\/billing/);
});

test("(product)/layout.tsx uses getCustomerAccess from customer-gate", async () => {
  const src = await readSource("app", "(customer)", "(product)", "layout.tsx");
  assert.match(src, /getCustomerAccess/);
});

// ─── PRODUCT ROUTES MOVED TO (product) GROUP ────────────────────────────────

test("dashboard page is now inside (product) route group", async () => {
  assert.ok(await fileExists("app", "(customer)", "(product)", "dashboard", "page.tsx"));
});

test("communication-hub page is inside (product) route group", async () => {
  assert.ok(await fileExists("app", "(customer)", "(product)", "communication-hub", "page.tsx"));
});

test("leads page is inside (product) route group", async () => {
  assert.ok(await fileExists("app", "(customer)", "(product)", "leads", "page.tsx"));
});

test("tasks page is inside (product) route group", async () => {
  assert.ok(await fileExists("app", "(customer)", "(product)", "tasks", "page.tsx"));
});

test("notifications page is inside (product) route group", async () => {
  assert.ok(await fileExists("app", "(customer)", "(product)", "notifications", "page.tsx"));
});

test("settings page is inside (product) route group", async () => {
  assert.ok(await fileExists("app", "(customer)", "(product)", "settings", "page.tsx"));
});

// ─── OPEN ROUTES STAY OUTSIDE (product) ─────────────────────────────────────

test("billing page remains outside (product) — always accessible", async () => {
  assert.ok(await fileExists("app", "(customer)", "billing", "page.tsx"));
  // Must NOT be under (product)
  const notMoved = !(await fileExists("app", "(customer)", "(product)", "billing", "page.tsx"));
  assert.ok(notMoved, "billing must not be inside (product)");
});

test("activation page remains outside (product) — accessible during all billing states", async () => {
  assert.ok(await fileExists("app", "(customer)", "activation", "page.tsx"));
  const notMoved = !(await fileExists("app", "(customer)", "(product)", "activation", "page.tsx"));
  assert.ok(notMoved, "activation must not be inside (product)");
});

test("business-ai-profile remains outside (product) — needed during onboarding", async () => {
  assert.ok(await fileExists("app", "(customer)", "business-ai-profile", "page.tsx"));
  const notMoved = !(await fileExists("app", "(customer)", "(product)", "business-ai-profile", "page.tsx"));
  assert.ok(notMoved, "business-ai-profile must not be inside (product)");
});

// ─── ACCESS BLOCKED COMPONENT ─────────────────────────────────────────────────

test("AccessBlocked component exists", async () => {
  assert.ok(await fileExists("components", "access-blocked.tsx"));
});

test("AccessBlocked handles suspended status", async () => {
  const src = await readSource("components", "access-blocked.tsx");
  assert.match(src, /suspended/i);
  assert.match(src, /Suspended|suspended/);
});

test("AccessBlocked handles cancelled and expired status", async () => {
  const src = await readSource("components", "access-blocked.tsx");
  assert.match(src, /cancelled|Cancelled/);
  assert.match(src, /expired|Expired/);
});

test("AccessBlocked links to /billing and /activation", async () => {
  const src = await readSource("components", "access-blocked.tsx");
  assert.match(src, /href.*\/billing/);
  assert.match(src, /href.*\/activation/);
});

// ─── CUSTOMER SHELL: ACCESS-AWARE NAV ────────────────────────────────────────

test("CustomerShell accepts access prop of type CustomerAccess", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /CustomerAccess/);
  assert.match(src, /access.*CustomerAccess|CustomerAccess.*access/);
});

test("CustomerShell filters product nav items when not active/past_due", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /PRODUCT_ROUTES|productUnlocked/);
  assert.match(src, /filter/);
});

test("CustomerShell always shows Billing in nav", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /href.*\/billing/);
  assert.match(src, /Billing/);
});

test("CustomerShell always shows setup/activation link in nav", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /href.*\/activation/);
  assert.match(src, /Setup Status|Activation/);
});

// ─── CUSTOMER LAYOUT: PASSES ACCESS LEVEL ────────────────────────────────────

test("customer layout fetches and passes access to CustomerShell", async () => {
  const src = await readSource("app", "(customer)", "layout.tsx");
  assert.match(src, /getCustomerAccess/);
  assert.match(src, /access/);
});

test("customer layout uses React cache via getCustomerAccess (single DB call per render)", async () => {
  // getCustomerAccess is already cached — layout just calls it
  const layoutSrc   = await readSource("app", "(customer)", "layout.tsx");
  const productSrc  = await readSource("app", "(customer)", "(product)", "layout.tsx");
  const gateSrc     = await readSource("lib", "access", "customer-gate.ts");
  // Cache lives in the gate utility
  assert.match(gateSrc,    /cache\s*\(/);
  // Both layouts call the same function
  assert.match(layoutSrc,  /getCustomerAccess/);
  assert.match(productSrc, /getCustomerAccess/);
});
