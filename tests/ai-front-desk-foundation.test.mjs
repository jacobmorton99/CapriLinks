import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { classifyAiFrontDeskReadiness } from "../lib/ai-front-desk/readiness-policy.mjs";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// ─── PURE READINESS CLASSIFIER ─────────────────────────────────────────────────

test("classifyAiFrontDeskReadiness is not_ready when not entitled, regardless of everything else", () => {
  assert.equal(
    classifyAiFrontDeskReadiness({ entitled: false, activatedServiceStatus: "active", profileApproved: true }),
    "not_ready"
  );
});

test("classifyAiFrontDeskReadiness is not_ready when entitled but no service is provisioned", () => {
  assert.equal(
    classifyAiFrontDeskReadiness({ entitled: true, activatedServiceStatus: null, profileApproved: true }),
    "not_ready"
  );
});

test("classifyAiFrontDeskReadiness is not_ready for paused/cancelled services even if entitled", () => {
  assert.equal(classifyAiFrontDeskReadiness({ entitled: true, activatedServiceStatus: "paused", profileApproved: true }), "not_ready");
  assert.equal(classifyAiFrontDeskReadiness({ entitled: true, activatedServiceStatus: "cancelled", profileApproved: true }), "not_ready");
});

test("classifyAiFrontDeskReadiness is ready_for_internal_test when provisioned but profile is not approved", () => {
  assert.equal(
    classifyAiFrontDeskReadiness({ entitled: true, activatedServiceStatus: "setup", profileApproved: false }),
    "ready_for_internal_test"
  );
});

test("classifyAiFrontDeskReadiness is ready_for_activation_review when provisioned and the profile is approved", () => {
  assert.equal(
    classifyAiFrontDeskReadiness({ entitled: true, activatedServiceStatus: "setup", profileApproved: true }),
    "ready_for_activation_review"
  );
});

test("classifyAiFrontDeskReadiness is active only when the activated_services status is active", () => {
  assert.equal(
    classifyAiFrontDeskReadiness({ entitled: true, activatedServiceStatus: "active", profileApproved: false }),
    "active"
  );
});

// ─── ENTITLEMENT GATING ─────────────────────────────────────────────────────────

test("getAiFrontDeskView checks the ai_front_desk package specifically, not communication_hub", async () => {
  const src = await readSource("lib", "ai-front-desk", "queries.ts");
  assert.match(src, /checkEntitlement\(workspace\.organizationId, "ai_front_desk", workspace\.locationId\)/);
  assert.doesNotMatch(src, /"communication_hub"/);
});

test("getAiFrontDeskView reuses the existing checkEntitlement primitive (no duplicate entitlement SQL)", async () => {
  const src = await readSource("lib", "ai-front-desk", "queries.ts");
  assert.match(src, /import \{ checkEntitlement \} from "@\/lib\/billing"/);
  assert.doesNotMatch(src, /\.rpc\("check_entitlement"/);
});

test("getAiFrontDeskView scopes activated_services and business_ai_profiles to the current workspace location", async () => {
  const src = await readSource("lib", "ai-front-desk", "queries.ts");
  assert.match(src, /\.eq\("location_id", workspace\.locationId\)/);
  assert.match(src, /\.eq\("service_type", "ai_front_desk"\)/);
});

test("AI Front Desk customer page blocks unentitled customers with PortalForbiddenState", async () => {
  const src = await readSource("app", "(customer)", "(product)", "ai-front-desk", "page.tsx");
  assert.match(src, /if \(!view\.entitled\)/);
  assert.match(src, /PortalForbiddenState/);
});

test("AI answering customer page shows a not-included state for unentitled users", async () => {
  const src = await readSource("app", "(customer)", "(product)", "ai-front-desk", "page.tsx");
  assert.match(src, /!view\.entitled/);
  assert.match(src, /PortalForbiddenState|AI answering not included/i);
});

test("pending_payment/pending_activation/blocked customers never reach the AI Front Desk page (existing product layout gate)", async () => {
  const layout = await readSource("app", "(customer)", "(product)", "layout.tsx");
  assert.match(layout, /access\.level === "no_subscription" \|\| access\.level === "pending_payment"/);
  assert.match(layout, /redirect\("\/billing"\)/);
  assert.match(layout, /access\.level === "pending_activation"/);
  assert.match(layout, /redirect\("\/activation"\)/);
  assert.match(layout, /isBlocked\(access\)/);
  // ai-front-desk/page.tsx lives under this same (product) layout, so it inherits the gate.
  const aiFrontDeskPagePath = path.join("app", "(customer)", "(product)", "ai-front-desk", "page.tsx");
  assert.ok(await readFile(path.join(root, aiFrontDeskPagePath), "utf8"));
});

test("middleware treats /ai-front-desk as a customer route requiring auth and org membership", async () => {
  const src = await readSource("middleware.ts");
  const legacyBlock = src.match(/const legacyCustomerRoutes = \[[\s\S]*?\];/)?.[0] ?? "";
  assert.match(legacyBlock, /"\/ai-front-desk"/);
});

// ─── CUSTOMER PAGE READINESS DISPLAY ────────────────────────────────────────────

test("AI answering customer page renders all four readiness labels", async () => {
  const src = await readSource("app", "(customer)", "(product)", "ai-front-desk", "page.tsx");
  assert.match(src, /not_ready:/);
  assert.match(src, /ready_for_internal_test:/);
  assert.match(src, /ready_for_activation_review:/);
  assert.match(src, /active: "Active"/);
});

test("AI Front Desk customer page links to the Business AI Profile when it is not yet approved", async () => {
  const src = await readSource("app", "(customer)", "(product)", "ai-front-desk", "page.tsx");
  assert.match(src, /!view\.profileApproved/);
  assert.match(src, /href="\/business-ai-profile"/);
});

test("AI answering customer page does not claim a public chatbot exists yet", async () => {
  const src = await readSource("app", "(customer)", "(product)", "ai-front-desk", "page.tsx");
  assert.doesNotMatch(src, /public chatbot|live.*chatbot|chatbot.*live/i);
});

// ─── ADMIN READINESS PAGE ───────────────────────────────────────────────────────

test("admin AI Front Desk queries use the service-role client (support role parity, mirrors lib/admin/queries.ts)", async () => {
  const src = await readSource("lib", "admin", "ai-front-desk-queries.ts");
  assert.match(src, /import \{ createAdminClient \} from "@\/lib\/supabase\/admin"/);
  assert.match(src, /const supabase = createAdminClient\(\);/);
});

test("admin AI Front Desk overview checks entitlement per location via checkEntitlement (no duplicate SQL)", async () => {
  const src = await readSource("lib", "admin", "ai-front-desk-queries.ts");
  assert.match(src, /checkEntitlement\(location\.organization_id, "ai_front_desk", location\.id\)/);
});

test("admin AI Front Desk overview only lists entitled-or-serviced locations, not every location on the platform", async () => {
  const src = await readSource("lib", "admin", "ai-front-desk-queries.ts");
  assert.match(src, /\.filter\(\(row\) => row\.entitled \|\| row\.serviceStatus\)/);
});

test("admin ai-front-desk page exists, is a server component, and is capability-gated for ai_front_desk_manage", async () => {
  const src = await readSource("app", "(admin)", "admin", "ai-front-desk", "page.tsx");
  assert.ok(src.length > 0);
  assert.doesNotMatch(src, /^"use client"/m);
  const permissions = await readSource("lib", "auth", "admin-permissions.ts");
  assert.match(permissions, /\["\/admin\/ai-front-desk", "ai_front_desk_manage"\]/);
  assert.match(permissions, /href: "\/admin\/ai-front-desk", label: "AI Front Desk", capability: "ai_front_desk_manage"/);
});

test("ai_front_desk_manage maps to platform_admin, operations, and support — matching communication_manage", async () => {
  const src = await readSource("lib", "auth", "admin-permissions.ts");
  assert.match(src, /ai_front_desk_manage: \["platform_admin", "operations", "support"\]/);
});

// ─── MIGRATIONS: admin_capability ENUM SYNC (mirrors the communication_manage fix) ──

test("ai_front_desk_manage is added to the admin_capability enum in its own isolated migration", async () => {
  const src = await readSource("supabase", "migrations", "202606160015_admin_capability_ai_front_desk_manage.sql");
  assert.match(src, /alter type public\.admin_capability add value if not exists 'ai_front_desk_manage'/);
});

test("has_admin_capability grants the support role ai_front_desk_manage", async () => {
  const migration = await readSource("supabase", "migrations", "202606160016_has_admin_capability_ai_front_desk_manage.sql");
  assert.match(migration, /create or replace function public\.has_admin_capability/);
  const supportBranch = migration.match(/platform_role\.role = 'support' and required_capability in \(([\s\S]*?)\)/)?.[1] ?? "";
  assert.match(supportBranch, /'ai_front_desk_manage'/);
  assert.match(supportBranch, /'communication_manage'/);
});

test("database.types.ts admin_capability includes ai_front_desk_manage", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  assert.match(src, /"communication_manage"\r?\n\s*\|\s*"ai_front_desk_manage"/);
  const arrayBlock = src.match(/admin_capability: \[[\s\S]*?\]/)?.[0] ?? "";
  assert.match(arrayBlock, /"ai_front_desk_manage"/);
});

// ─── PROVIDER-NEUTRAL STRUCTURE + SAFE NOOP FALLBACK ───────────────────────────

test("AiFrontDeskProvider contract defines a provider-neutral answer shape", async () => {
  const src = await readSource("lib", "ai-front-desk", "providers", "contracts.ts");
  assert.match(src, /export interface AiFrontDeskProvider/);
  assert.match(src, /isConfigured\(\): boolean/);
  assert.match(src, /answerQuestion\(request: AiFrontDeskAnswerRequest\): Promise<AiFrontDeskAnswerResult>/);
  assert.match(src, /confidence: number/);
  assert.match(src, /escalate: boolean/);
  assert.match(src, /sourceGrounded: boolean/);
});

test("NoopAiFrontDeskProvider never calls an external API and always escalates", async () => {
  const src = await readSource("lib", "ai-front-desk", "providers", "noop.ts");
  assert.match(src, /class NoopAiFrontDeskProvider implements AiFrontDeskProvider/);
  assert.match(src, /readonly name = "noop"/);
  assert.match(src, /escalate: true/);
  assert.match(src, /confidence: 0/);
  assert.doesNotMatch(src, /fetch\(|https?:\/\//);
});

test("NoopAiFrontDeskProvider.isConfigured() is always true (safe default, no credentials required)", async () => {
  const src = await readSource("lib", "ai-front-desk", "providers", "noop.ts");
  const fn = src.match(/isConfigured\(\): boolean \{[\s\S]*?\}/)?.[0] ?? "";
  assert.match(fn, /return true;/);
});

test("AI Front Desk provider registry falls back to noop and never throws when no real provider is registered", async () => {
  const src = await readSource("lib", "ai-front-desk", "providers", "registry.ts");
  assert.match(src, /import { NoopAiFrontDeskProvider } from "\.\/noop"/);
  assert.match(src, /return _noop;/);
  assert.match(src, /export function isRealAiFrontDeskProviderConfigured/);
});

test("no OpenAI/Anthropic credentials are read or imported anywhere in lib/ai-front-desk yet (Phase 5.1 scope)", async () => {
  const [contracts, noop, registry, queries] = await Promise.all([
    readSource("lib", "ai-front-desk", "providers", "contracts.ts"),
    readSource("lib", "ai-front-desk", "providers", "noop.ts"),
    readSource("lib", "ai-front-desk", "providers", "registry.ts"),
    readSource("lib", "ai-front-desk", "queries.ts")
  ]);
  const combined = [contracts, noop, registry, queries].join("\n");
  // Comments may reference the env var names for documentation (as
  // lib/communications/readiness.ts does for TWILIO_*); actual reads/imports must not exist.
  assert.doesNotMatch(combined, /process\.env\.(OPENAI|ANTHROPIC)_API_KEY/);
  assert.doesNotMatch(combined, /from ["']openai["']|from ["']@anthropic-ai/i);
});

test("AI Front Desk provider files are all server-only except the pure type contract", async () => {
  const [noop, registry] = await Promise.all([
    readSource("lib", "ai-front-desk", "providers", "noop.ts"),
    readSource("lib", "ai-front-desk", "providers", "registry.ts")
  ]);
  assert.match(noop, /^import "server-only";/m);
  assert.match(registry, /^import "server-only";/m);
});

// ─── BUSINESS AI PROFILE REMAINS THE SOURCE OF TRUTH ───────────────────────────

test("AI Front Desk readiness depends on business_ai_profiles.approved_revision_id, not a separate knowledge table", async () => {
  const [customerQueries, adminQueries] = await Promise.all([
    readSource("lib", "ai-front-desk", "queries.ts"),
    readSource("lib", "admin", "ai-front-desk-queries.ts")
  ]);
  assert.match(customerQueries, /\.from\("business_ai_profiles"\)/);
  assert.match(customerQueries, /approved_revision_id/);
  assert.match(adminQueries, /\.from\("business_ai_profiles"\)/);
  assert.match(adminQueries, /approved_revision_id/);
});

// ─── NO DUPLICATE ENTITLEMENT/ADMIN-CLIENT SYSTEMS ─────────────────────────────

test("admin ai-front-desk query module does not duplicate lib/admin/queries.ts's shared client", async () => {
  const fnSrc = await readSource("lib", "admin", "ai-front-desk-queries.ts");
  // It should call createAdminClient() directly (one query module, no new wrapper).
  const directCalls = fnSrc.match(/createAdminClient\(\)/g) ?? [];
  assert.ok(directCalls.length >= 1);
});

test("getAiFrontDeskReadinessOverview is exported with a matching type alias", async () => {
  const src = await readSource("lib", "admin", "ai-front-desk-queries.ts");
  assert.match(src, /export async function getAiFrontDeskReadinessOverview/);
  assert.match(src, /export type AiFrontDeskReadinessLocation/);
});
