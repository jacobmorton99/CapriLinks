import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  KNOWLEDGE_SOURCE_TYPES,
  KNOWLEDGE_ORIGIN_PRIORITY,
  priorityForOrigin,
  computeContentHealth,
  computeDisplayHealth,
  resolveEffectiveSources,
  summarizeKnowledgeReadiness
} from "../lib/ai-front-desk/knowledge-policy.mjs";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// ─── SOURCE PRIORITY ORDERING ───────────────────────────────────────────────────

test("priority tiers match the required conflict-resolution order: profile > manual > website > imported", () => {
  assert.ok(KNOWLEDGE_ORIGIN_PRIORITY.business_ai_profile < KNOWLEDGE_ORIGIN_PRIORITY.manual);
  assert.ok(KNOWLEDGE_ORIGIN_PRIORITY.manual < KNOWLEDGE_ORIGIN_PRIORITY.website);
  assert.ok(KNOWLEDGE_ORIGIN_PRIORITY.website < KNOWLEDGE_ORIGIN_PRIORITY.imported);
});

test("priorityForOrigin falls back to a low priority for an unknown origin", () => {
  assert.equal(priorityForOrigin("business_ai_profile"), 10);
  assert.equal(priorityForOrigin("something_unrecognized"), 999);
});

test("resolveEffectiveSources picks the lowest-priority (highest-precedence) active source per type", () => {
  const sources = [
    { sourceType: "faqs", status: "active", priority: 10, label: "profile" },
    { sourceType: "faqs", status: "active", priority: 20, label: "manual-override" },
    { sourceType: "services", status: "active", priority: 10, label: "profile-only" },
    { sourceType: "hours", status: "archived", priority: 10, label: "stale-archived" }
  ];
  const effective = resolveEffectiveSources(sources);
  const faq = effective.find((s) => s.sourceType === "faqs");
  assert.equal(faq.label, "profile"); // priority 10 beats 20
  assert.ok(!effective.some((s) => s.sourceType === "hours")); // archived rows never win
  assert.equal(effective.find((s) => s.sourceType === "services").label, "profile-only");
});

// ─── HEALTH/STATUS CALCULATION ──────────────────────────────────────────────────

test("computeContentHealth: missing when item count is zero for every type", () => {
  for (const type of KNOWLEDGE_SOURCE_TYPES) {
    assert.equal(computeContentHealth(type, 0), "missing", `${type} should be missing at 0`);
  }
});

test("computeContentHealth: business_identity requires all 3 fields to be ready", () => {
  assert.equal(computeContentHealth("business_identity", 1), "incomplete");
  assert.equal(computeContentHealth("business_identity", 2), "incomplete");
  assert.equal(computeContentHealth("business_identity", 3), "ready");
});

test("computeContentHealth: list types (services/hours/faqs/policies/staff/service_area) need 2+ to be ready", () => {
  for (const type of ["services", "hours", "faqs", "policies", "staff_directory", "service_area"]) {
    assert.equal(computeContentHealth(type, 1), "incomplete", `${type} at 1`);
    assert.equal(computeContentHealth(type, 2), "ready", `${type} at 2`);
  }
});

test("computeContentHealth: rule-list types are ready with just a single rule (no incomplete tier)", () => {
  for (const type of ["escalation_rules", "lead_qualification_rules", "communication_rules"]) {
    assert.equal(computeContentHealth(type, 1), "ready", `${type} at 1`);
  }
});

test("computeContentHealth: website_knowledge never auto-promotes past needs_review", () => {
  assert.equal(computeContentHealth("website_knowledge", 1), "needs_review");
  assert.equal(computeContentHealth("website_knowledge", 50), "needs_review");
});

test("computeDisplayHealth overlays stale when the source's revision no longer matches the approved revision", () => {
  const health = computeDisplayHealth({
    sourceType: "faqs",
    itemCount: 5,
    profileRevisionId: "rev-1",
    approvedRevisionId: "rev-2"
  });
  assert.equal(health, "stale");
});

test("computeDisplayHealth falls through to content health when the revision still matches", () => {
  const health = computeDisplayHealth({
    sourceType: "faqs",
    itemCount: 5,
    profileRevisionId: "rev-1",
    approvedRevisionId: "rev-1"
  });
  assert.equal(health, "ready");
});

test("computeDisplayHealth does not flag stale when there is no profile_revision_id to compare (e.g. never generated)", () => {
  const health = computeDisplayHealth({
    sourceType: "faqs",
    itemCount: 0,
    profileRevisionId: null,
    approvedRevisionId: "rev-1"
  });
  assert.equal(health, "missing");
});

test("summarizeKnowledgeReadiness counts every health tier and flags blocking gaps", () => {
  const summary = summarizeKnowledgeReadiness([
    { health: "ready" }, { health: "ready" }, { health: "missing" }, { health: "stale" }, { health: "needs_review" }
  ]);
  assert.equal(summary.total, 5);
  assert.equal(summary.counts.ready, 2);
  assert.equal(summary.counts.missing, 1);
  assert.equal(summary.counts.stale, 1);
  assert.equal(summary.allReady, false);
  assert.equal(summary.hasBlockingGaps, true);
});

test("summarizeKnowledgeReadiness.allReady is true only when every source is ready and at least one exists", () => {
  assert.equal(summarizeKnowledgeReadiness([]).allReady, false);
  assert.equal(summarizeKnowledgeReadiness([{ health: "ready" }, { health: "ready" }]).allReady, true);
  assert.equal(summarizeKnowledgeReadiness([{ health: "ready" }, { health: "incomplete" }]).allReady, false);
});

// ─── SCHEMA / MIGRATION ──────────────────────────────────────────────────────────

test("ai_knowledge_sources table has the required fields from the spec", async () => {
  const src = await readSource("supabase", "migrations", "202606160017_ai_knowledge_sources.sql");
  assert.match(src, /create table public\.ai_knowledge_sources/);
  for (const column of [
    "organization_id", "location_id", "source_type", "title", "summary", "content",
    "source_reference", "priority", "status", "health", "last_reviewed_at", "approved_for_ai", "metadata"
  ]) {
    assert.match(src, new RegExp(`\\b${column}\\b`), `column ${column} not found`);
  }
});

test("ai_knowledge_source_type enum covers every required knowledge source category", async () => {
  const src = await readSource("supabase", "migrations", "202606160017_ai_knowledge_sources.sql");
  const enumBlock = src.match(/create type public\.ai_knowledge_source_type as enum \(([\s\S]*?)\);/)?.[1] ?? "";
  for (const type of KNOWLEDGE_SOURCE_TYPES) {
    assert.match(enumBlock, new RegExp(`'${type}'`), `missing source type ${type}`);
  }
});

test("ai_knowledge_health enum has all 5 required tiers", async () => {
  const src = await readSource("supabase", "migrations", "202606160017_ai_knowledge_sources.sql");
  assert.match(src, /create type public\.ai_knowledge_health as enum \(\s*\n\s*'missing',\s*\n\s*'incomplete',\s*\n\s*'needs_review',\s*\n\s*'ready',\s*\n\s*'stale'/);
});

test("ai_knowledge_sources enforces tenant isolation via a composite location/organization FK", async () => {
  const src = await readSource("supabase", "migrations", "202606160017_ai_knowledge_sources.sql");
  assert.match(src, /constraint ai_knowledge_sources_location_tenant_fk foreign key \(location_id, organization_id\)/);
  assert.match(src, /references public\.locations\(id, organization_id\)/);
});

test("only one active row per (location, source_type, origin) — partial unique index, not a blanket unique", async () => {
  const src = await readSource("supabase", "migrations", "202606160017_ai_knowledge_sources.sql");
  assert.match(src, /create unique index ai_knowledge_sources_one_active_per_origin_idx/);
  assert.match(src, /on public\.ai_knowledge_sources\(location_id, source_type, origin\)/);
  assert.match(src, /where status = 'active'/);
});

test("RLS: customers can only read knowledge sources for locations they can access; mutations are RPC-only", async () => {
  const src = await readSource("supabase", "migrations", "202606160017_ai_knowledge_sources.sql");
  assert.match(src, /create policy ai_knowledge_sources_location_read on public\.ai_knowledge_sources for select/);
  assert.match(src, /using \(public\.can_access_location\(location_id\)\)/);
  assert.match(src, /revoke insert, update, delete on public\.ai_knowledge_sources from authenticated/);
  assert.match(src, /grant select on public\.ai_knowledge_sources to authenticated/);
});

// ─── GENERATION FROM THE APPROVED PROFILE ────────────────────────────────────────

test("sync_ai_knowledge_sources reads only business_ai_profiles.approved_revision_id — never a draft/in_review revision", async () => {
  const src = await readSource("supabase", "migrations", "202606160017_ai_knowledge_sources.sql");
  const fn = src.match(/create or replace function public\.sync_ai_knowledge_sources[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  assert.ok(fn.length > 0);
  assert.match(fn, /v_profile\.approved_revision_id/);
  assert.doesNotMatch(fn, /working_revision_id/);
  assert.doesNotMatch(fn, /'in_review'/);
});

test("sync_ai_knowledge_sources returns a clear no_approved_revision status instead of generating anything", async () => {
  const src = await readSource("supabase", "migrations", "202606160017_ai_knowledge_sources.sql");
  const fn = src.match(/create or replace function public\.sync_ai_knowledge_sources[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  assert.match(fn, /'status', 'no_approved_revision', 'generated', 0/);
});

test("sync_ai_knowledge_sources generates exactly the 11 required source types", async () => {
  const src = await readSource("supabase", "migrations", "202606160017_ai_knowledge_sources.sql");
  const fn = src.match(/create or replace function public\.sync_ai_knowledge_sources[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  for (const type of KNOWLEDGE_SOURCE_TYPES) {
    assert.match(fn, new RegExp(`'${type}'`), `sync function missing ${type}`);
  }
  assert.match(fn, /'generated', 11/);
});

test("every generated row is approved_for_ai = true and origin = business_ai_profile (only path in this phase)", async () => {
  const src = await readSource("supabase", "migrations", "202606160017_ai_knowledge_sources.sql");
  const helper = src.match(/create or replace function public\.upsert_ai_knowledge_source[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  assert.match(helper, /'business_ai_profile',/);
  assert.match(helper, /10, 'active', target_health, true,/);
});

test("upsert_ai_knowledge_source archives the previous active row before inserting the new one (audit trail preserved)", async () => {
  const src = await readSource("supabase", "migrations", "202606160017_ai_knowledge_sources.sql");
  const helper = src.match(/create or replace function public\.upsert_ai_knowledge_source[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  assert.match(helper, /set status = 'archived'/);
  const archiveIdx = helper.indexOf("set status = 'archived'");
  const insertIdx = helper.indexOf("insert into public.ai_knowledge_sources");
  assert.ok(archiveIdx > -1 && insertIdx > -1 && archiveIdx < insertIdx, "must archive before inserting the new snapshot");
});

test("internal sync/upsert functions are revoked from authenticated — only the public wrapper RPC and the approval RPC may call them", async () => {
  const src = await readSource("supabase", "migrations", "202606160017_ai_knowledge_sources.sql");
  assert.match(src, /revoke all on function public\.sync_ai_knowledge_sources\(uuid, uuid\) from public, anon, authenticated/);
  assert.match(src, /grant execute on function public\.sync_ai_knowledge_sources\(uuid, uuid\) to service_role/);
  assert.match(src, /revoke all on function public\.upsert_ai_knowledge_source/);
});

test("generate_ai_knowledge_sources (public RPC) requires owner/admin change_settings OR platform operations/support", async () => {
  const src = await readSource("supabase", "migrations", "202606160017_ai_knowledge_sources.sql");
  const fn = src.match(/create or replace function public\.generate_ai_knowledge_sources[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  assert.match(fn, /has_organization_capability\(v_organization_id, target_location_id, 'change_settings'\)/);
  assert.match(fn, /has_platform_role\(array\['platform_admin', 'operations', 'support'\]/);
  assert.match(src, /grant execute on function public\.generate_ai_knowledge_sources\(uuid\) to authenticated/);
});

test("profile approval automatically refreshes knowledge sources without ever blocking the approval itself", async () => {
  const src = await readSource("supabase", "migrations", "202606160018_sync_knowledge_on_profile_approval.sql");
  assert.match(src, /perform public\.sync_ai_knowledge_sources\(approved_revision\.organization_id, approved_revision\.location_id\)/);
  assert.match(src, /exception when others then/);
  const beginIdx = src.search(/begin\s*\n\s*perform public\.sync_ai_knowledge_sources/);
  assert.ok(beginIdx > -1, "sync call must be wrapped in its own begin/exception block");
});

// ─── DATABASE TYPES ──────────────────────────────────────────────────────────────

test("database.types.ts declares the ai_knowledge_sources table and its enums", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  assert.match(src, /ai_knowledge_sources: \{/);
  assert.match(src, /ai_knowledge_source_type:/);
  assert.match(src, /ai_knowledge_source_origin: "business_ai_profile" \| "manual" \| "website" \| "imported"/);
  assert.match(src, /ai_knowledge_health: "missing" \| "incomplete" \| "needs_review" \| "ready" \| "stale"/);
});

test("database.types.ts declares the three new RPC functions", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  assert.match(src, /generate_ai_knowledge_sources: \{/);
  assert.match(src, /sync_ai_knowledge_sources: \{/);
  assert.match(src, /upsert_ai_knowledge_source: \{/);
});

// ─── CUSTOMER READINESS SUMMARY (SAFE SHAPE) ────────────────────────────────────

test("getKnowledgeReadiness never selects raw content, and never returns metadata/origin/source_reference to customers", async () => {
  const src = await readSource("lib", "ai-front-desk", "knowledge-queries.ts");
  const selectCall = src.match(/\.select\("([^"]*)"\)/)?.[1] ?? "";
  assert.doesNotMatch(selectCall, /\bcontent\b/);
  assert.doesNotMatch(selectCall, /source_reference/);
  assert.doesNotMatch(selectCall, /\borigin\b/);
  const returnedType = src.match(/export type KnowledgeReadinessItem = \{[\s\S]*?\};/)?.[0] ?? "";
  assert.doesNotMatch(returnedType, /content|metadata|origin|sourceReference|profileRevisionId/);
});

test("getKnowledgeReadiness scopes to the current workspace location and only business_ai_profile-origin active rows", async () => {
  const src = await readSource("lib", "ai-front-desk", "knowledge-queries.ts");
  assert.match(src, /\.eq\("location_id", workspace\.locationId\)/);
  assert.match(src, /\.eq\("status", "active"\)/);
  assert.match(src, /\.eq\("origin", "business_ai_profile"\)/);
});

test("getKnowledgeReadiness recomputes display health rather than trusting the stored column blindly", async () => {
  const src = await readSource("lib", "ai-front-desk", "knowledge-queries.ts");
  assert.match(src, /computeDisplayHealth\(/);
  assert.doesNotMatch(src, /\.select\([^)]*\bhealth\b/);
});

test("getAiFrontDeskView only fetches knowledge readiness when the customer is entitled", async () => {
  const src = await readSource("lib", "ai-front-desk", "queries.ts");
  assert.match(src, /entitlement\.granted \? await getKnowledgeReadiness\(\) : null/);
});

test("AI answering customer page renders the knowledge panel and a refresh control", async () => {
  const src = await readSource("app", "(customer)", "(product)", "ai-front-desk", "page.tsx");
  assert.match(src, /Approved customer information|Knowledge Readiness/);
  assert.match(src, /RefreshKnowledgeButton/);
  assert.match(src, /view\.knowledge\.items\.map/);
});

// ─── ADMIN READINESS VISIBILITY ──────────────────────────────────────────────────

test("admin AI Front Desk overview attaches a per-location knowledgeSummary computed from active sources", async () => {
  const src = await readSource("lib", "admin", "ai-front-desk-queries.ts");
  assert.match(src, /\.from\("ai_knowledge_sources"\)/);
  assert.match(src, /knowledgeSummary/);
  assert.match(src, /summarizeKnowledgeReadiness/);
});

test("admin AI Front Desk page shows a Knowledge column and a per-location refresh action", async () => {
  const src = await readSource("app", "(admin)", "admin", "ai-front-desk", "page.tsx");
  assert.match(src, /Knowledge<\/th>/);
  assert.match(src, /AdminRefreshKnowledgeButton/);
  assert.match(src, /knowledgeSummary\.total/);
});

test("adminRefreshKnowledgeSourcesAction calls the same generate RPC the public-facing action uses (no duplicate system)", async () => {
  const [adminAction, customerAction] = await Promise.all([
    readSource("app", "actions", "admin-ai-front-desk.ts"),
    readSource("app", "actions", "ai-front-desk.ts")
  ]);
  assert.match(adminAction, /rpc\("generate_ai_knowledge_sources"/);
  assert.match(customerAction, /rpc\("generate_ai_knowledge_sources"/);
});

// ─── TENANT / LOCATION ISOLATION ─────────────────────────────────────────────────

test("admin knowledge summary is grouped strictly by location_id (no cross-location bleed)", async () => {
  const src = await readSource("lib", "admin", "ai-front-desk-queries.ts");
  assert.match(src, /knowledgeByLocation\.get\(location\.id\)/);
});

test("admin AI Front Desk queries use the service-role client, matching role-visibility precedent", async () => {
  const src = await readSource("lib", "admin", "ai-front-desk-queries.ts");
  assert.match(src, /createAdminClient\(\)/);
});

// ─── BUILDS WITHOUT OPENAI/ANTHROPIC/FIRECRAWL KEYS ──────────────────────────────

test("no OpenAI/Anthropic/Firecrawl credentials are read or imported anywhere in the new knowledge source code", async () => {
  const [migration, approvalMigration, knowledgePolicy, knowledgeQueries, customerQueries, adminQueries, customerPage, adminPage, customerAction, adminAction] =
    await Promise.all([
      readSource("supabase", "migrations", "202606160017_ai_knowledge_sources.sql"),
      readSource("supabase", "migrations", "202606160018_sync_knowledge_on_profile_approval.sql"),
      readSource("lib", "ai-front-desk", "knowledge-policy.mjs"),
      readSource("lib", "ai-front-desk", "knowledge-queries.ts"),
      readSource("lib", "ai-front-desk", "queries.ts"),
      readSource("lib", "admin", "ai-front-desk-queries.ts"),
      readSource("app", "(customer)", "(product)", "ai-front-desk", "page.tsx"),
      readSource("app", "(admin)", "admin", "ai-front-desk", "page.tsx"),
      readSource("app", "actions", "ai-front-desk.ts"),
      readSource("app", "actions", "admin-ai-front-desk.ts")
    ]);
  const combined = [
    migration, approvalMigration, knowledgePolicy, knowledgeQueries, customerQueries,
    adminQueries, customerPage, adminPage, customerAction, adminAction
  ].join("\n");
  assert.doesNotMatch(combined, /process\.env\.(OPENAI|ANTHROPIC|FIRECRAWL)_API_KEY/);
  assert.doesNotMatch(combined, /from ["']openai["']|from ["']@anthropic-ai|from ["']@mendable\/firecrawl/i);
  assert.doesNotMatch(combined, /embedding|vector_search|pgvector/i);
});
