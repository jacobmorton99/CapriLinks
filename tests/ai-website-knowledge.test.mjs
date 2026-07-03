import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// ─── MIGRATION: ENUMS ────────────────────────────────────────────────────────

test("website_crawl_status enum has all 5 required status values", async () => {
  const src = await readSource("supabase", "migrations", "202606260001_website_crawl_enums.sql");
  const block = src.match(/create type public\.website_crawl_status as enum \(([\s\S]*?)\);/)?.[1] ?? "";
  for (const v of ["pending", "processing", "completed", "failed", "rejected"]) {
    assert.match(block, new RegExp(`'${v}'`), `missing website_crawl_status value: ${v}`);
  }
});

test("website_crawl_review_status enum has all 3 required review values", async () => {
  const src = await readSource("supabase", "migrations", "202606260001_website_crawl_enums.sql");
  const block = src.match(/create type public\.website_crawl_review_status as enum \(([\s\S]*?)\);/)?.[1] ?? "";
  for (const v of ["needs_review", "approved", "rejected"]) {
    assert.match(block, new RegExp(`'${v}'`), `missing website_crawl_review_status value: ${v}`);
  }
});

test("website_crawl_page_status enum has all 4 required values", async () => {
  const src = await readSource("supabase", "migrations", "202606260001_website_crawl_enums.sql");
  const block = src.match(/create type public\.website_crawl_page_status as enum \(([\s\S]*?)\);/)?.[1] ?? "";
  for (const v of ["pending", "processing", "ready", "failed"]) {
    assert.match(block, new RegExp(`'${v}'`), `missing website_crawl_page_status value: ${v}`);
  }
});

// ─── MIGRATION: CRAWL JOBS TABLE ──────────────────────────────────────────────

test("website_crawl_jobs table has all required fields", async () => {
  const src = await readSource("supabase", "migrations", "202606260002_website_crawl_jobs.sql");
  for (const col of [
    "id", "organization_id", "location_id", "website_url", "crawl_status", "review_status",
    "submitted_by", "reviewed_by", "reviewed_at", "error_message", "metadata", "created_at", "updated_at"
  ]) {
    assert.match(src, new RegExp(`\\b${col}\\b`), `missing column: ${col}`);
  }
});

test("website_crawl_jobs enforces tenant isolation via composite location/organization FK", async () => {
  const src = await readSource("supabase", "migrations", "202606260002_website_crawl_jobs.sql");
  assert.match(src, /constraint website_crawl_jobs_location_tenant_fk foreign key \(location_id, organization_id\)/);
  assert.match(src, /references public\.locations\(id, organization_id\)/);
});

test("website_crawl_jobs partial unique index prevents more than one active job per location", async () => {
  const src = await readSource("supabase", "migrations", "202606260002_website_crawl_jobs.sql");
  assert.match(src, /create unique index website_crawl_jobs_one_active_per_location_idx/);
  assert.match(src, /on public\.website_crawl_jobs\(location_id\)/);
  assert.match(src, /where crawl_status in \('pending', 'processing', 'completed'\)/);
});

test("website_crawl_jobs has RLS enabled and customers can only read their own location's jobs", async () => {
  const src = await readSource("supabase", "migrations", "202606260002_website_crawl_jobs.sql");
  assert.match(src, /alter table public\.website_crawl_jobs enable row level security/);
  assert.match(src, /create policy website_crawl_jobs_location_read on public\.website_crawl_jobs for select/);
  assert.match(src, /using \(public\.can_access_location\(location_id\)\)/);
  assert.match(src, /revoke insert, update, delete on public\.website_crawl_jobs from authenticated/);
});

test("submit_website_crawl RPC requires change_settings capability and rejects blank URLs", async () => {
  const src = await readSource("supabase", "migrations", "202606260002_website_crawl_jobs.sql");
  const fn = src.match(/create or replace function public\.submit_website_crawl[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  assert.ok(fn.length > 0, "submit_website_crawl function not found");
  assert.match(fn, /has_organization_capability\(v_organization_id, target_location_id, 'change_settings'\)/);
  assert.match(fn, /nullif\(trim\(website_url\), ''\)/);
  assert.match(fn, /raise exception 'Website URL is required'/);
});

test("submit_website_crawl blocks a second active job for the same location", async () => {
  const src = await readSource("supabase", "migrations", "202606260002_website_crawl_jobs.sql");
  const fn = src.match(/create or replace function public\.submit_website_crawl[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  assert.match(fn, /crawl_status in \('pending', 'processing', 'completed'\)/);
  assert.match(fn, /raise exception 'A crawl job for this location is already active/);
});

test("reject_website_crawl_job is restricted to platform_admin/operations", async () => {
  const src = await readSource("supabase", "migrations", "202606260002_website_crawl_jobs.sql");
  const fn = src.match(/create or replace function public\.reject_website_crawl_job[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  assert.ok(fn.length > 0, "reject_website_crawl_job function not found");
  assert.match(fn, /has_platform_role\([\s\S]*?'platform_admin', 'operations'/);
});

// ─── MIGRATION: CRAWL PAGES TABLE ─────────────────────────────────────────────

test("website_crawl_pages table has all required fields including approved_for_ai defaulting to false", async () => {
  const src = await readSource("supabase", "migrations", "202606260003_website_crawl_pages.sql");
  for (const col of [
    "id", "job_id", "organization_id", "location_id", "page_url", "title",
    "extracted_text", "content_hash", "page_status", "review_status",
    "approved_for_ai", "metadata", "created_at", "updated_at"
  ]) {
    assert.match(src, new RegExp(`\\b${col}\\b`), `missing column: ${col}`);
  }
  assert.match(src, /approved_for_ai boolean not null default false/);
});

test("website_crawl_pages enforces tenant isolation via composite FK", async () => {
  const src = await readSource("supabase", "migrations", "202606260003_website_crawl_pages.sql");
  assert.match(src, /constraint website_crawl_pages_location_tenant_fk foreign key \(location_id, organization_id\)/);
});

test("website_crawl_pages RLS: customers can only select; no authenticated mutations", async () => {
  const src = await readSource("supabase", "migrations", "202606260003_website_crawl_pages.sql");
  assert.match(src, /alter table public\.website_crawl_pages enable row level security/);
  assert.match(src, /create policy website_crawl_pages_location_read on public\.website_crawl_pages for select/);
  assert.match(src, /revoke insert, update, delete on public\.website_crawl_pages from authenticated/);
  assert.match(src, /grant select on public\.website_crawl_pages to authenticated/);
});

// ─── REVIEW-BEFORE-USE ENFORCEMENT ────────────────────────────────────────────

test("review_crawl_page RPC is the only path to set approved_for_ai = true", async () => {
  const src = await readSource("supabase", "migrations", "202606260003_website_crawl_pages.sql");
  // The only SET approved_for_ai = true must be inside review_crawl_page.
  const fn = src.match(/create or replace function public\.review_crawl_page[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  assert.ok(fn.length > 0, "review_crawl_page function not found");
  assert.match(fn, /approved_for_ai = true/);
  // Direct mutations are revoked from authenticated.
  assert.match(src, /revoke insert, update, delete on public\.website_crawl_pages from authenticated/);
});

test("review_crawl_page requires platform admin/operations/support role — not just any authenticated user", async () => {
  const src = await readSource("supabase", "migrations", "202606260003_website_crawl_pages.sql");
  const fn = src.match(/create or replace function public\.review_crawl_page[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  assert.match(fn, /has_platform_role\([\s\S]*?'platform_admin', 'operations', 'support'/);
});

test("review_crawl_page rejects any action other than 'approve' or 'reject'", async () => {
  const src = await readSource("supabase", "migrations", "202606260003_website_crawl_pages.sql");
  const fn = src.match(/create or replace function public\.review_crawl_page[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  assert.match(fn, /review_action not in \('approve', 'reject'\)/);
});

test("approved page syncs to ai_knowledge_sources via sync_location_website_knowledge (website origin, approved_for_ai=true)", async () => {
  const src = await readSource("supabase", "migrations", "202606260003_website_crawl_pages.sql");
  const syncFn = src.match(/create or replace function public\.sync_location_website_knowledge[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  assert.ok(syncFn.length > 0, "sync_location_website_knowledge function not found");
  assert.match(syncFn, /'website_knowledge', 'website'/);
  assert.match(syncFn, /approved_for_ai, last_reviewed_at/);
  assert.match(syncFn, /approved_for_ai = true/);
  assert.match(syncFn, /'ready', true, now\(\)/);
});

test("sync_location_website_knowledge archives the previous active website knowledge row before inserting", async () => {
  const src = await readSource("supabase", "migrations", "202606260003_website_crawl_pages.sql");
  const syncFn = src.match(/create or replace function public\.sync_location_website_knowledge[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  assert.match(syncFn, /set status = 'archived'/);
  assert.match(syncFn, /origin = 'website'/);
  assert.match(syncFn, /source_type = 'website_knowledge'/);
  const archiveIdx = syncFn.indexOf("set status = 'archived'");
  const insertIdx = syncFn.indexOf("insert into public.ai_knowledge_sources");
  assert.ok(archiveIdx > -1 && insertIdx > -1 && archiveIdx < insertIdx,
    "must archive before inserting the new row");
});

test("sync_location_website_knowledge skips the insert when zero pages are approved (produces no orphan knowledge source)", async () => {
  const src = await readSource("supabase", "migrations", "202606260003_website_crawl_pages.sql");
  const syncFn = src.match(/create or replace function public\.sync_location_website_knowledge[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  assert.match(syncFn, /if v_approved_count = 0 then/);
  assert.match(syncFn, /return null/);
});

test("sync_location_website_knowledge is revoked from authenticated — only the review RPC can call it", async () => {
  const src = await readSource("supabase", "migrations", "202606260003_website_crawl_pages.sql");
  assert.match(src, /revoke all on function public\.sync_location_website_knowledge\(uuid, uuid\)\s*\n\s*from public, anon, authenticated/);
  assert.match(src, /grant execute on function public\.sync_location_website_knowledge\(uuid, uuid\) to service_role/);
});

test("rejecting a page sets approved_for_ai = false and triggers a re-sync that removes it from the knowledge count", async () => {
  const src = await readSource("supabase", "migrations", "202606260003_website_crawl_pages.sql");
  const fn = src.match(/create or replace function public\.review_crawl_page[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  // Reject branch sets approved_for_ai = false then calls sync.
  assert.match(fn, /approved_for_ai = false/);
  assert.match(fn, /sync_location_website_knowledge/);
});

// ─── CRAWLER PROVIDER LAYER ───────────────────────────────────────────────────

test("CrawlerProvider interface defines crawlWebsite, isConfigured, and name", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "contracts.ts");
  assert.match(src, /export interface CrawlerProvider/);
  assert.match(src, /readonly name: string/);
  assert.match(src, /isConfigured\(\): boolean/);
  assert.match(src, /crawlWebsite\(/);
});

test("CrawlResult has success boolean, pages array, and optional errorMessage", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "contracts.ts");
  assert.match(src, /export interface CrawlResult/);
  assert.match(src, /success: boolean/);
  assert.match(src, /pages: ExtractedPage\[\]/);
  assert.match(src, /errorMessage\?:/);
});

test("NoopCrawlerProvider: name is 'noop', isConfigured returns false, crawlWebsite returns success with empty pages", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "noop.ts");
  assert.match(src, /readonly name = "noop"/);
  assert.match(src, /isConfigured\(\): boolean \{[\s\S]*?return false/);
  assert.match(src, /success: true, pages: \[\]/);
  // Must never make any network call.
  assert.doesNotMatch(src, /fetch\(/);
  assert.doesNotMatch(src, /https?:\/\//);
});

test("noop crawler is the default when no FIRECRAWL_API_KEY is configured", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "registry.ts");
  assert.match(src, /let _provider: CrawlerProvider = _noop/);
  assert.match(src, /function ensureCrawlerProviderRegistered/);
  // No live Firecrawl import or active registration call in Phase 5.5.
  assert.doesNotMatch(src, /from ["']@mendable\/firecrawl|from ["']firecrawl-js/i);
  assert.doesNotMatch(src, /process\.env\.FIRECRAWL_API_KEY/);
});

test("getCrawlerProvider returns the active provider; isRealCrawlerConfigured returns false when noop is active", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "registry.ts");
  assert.match(src, /export function getCrawlerProvider/);
  assert.match(src, /export function isRealCrawlerConfigured/);
  assert.match(src, /name !== "noop"/);
});

test("registry exposes resetCrawlerRegistry for test injection, matching the answer-provider pattern", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "registry.ts");
  assert.match(src, /export function registerCrawlerProvider/);
  assert.match(src, /export function resetCrawlerRegistry/);
});

// ─── CUSTOMER-FACING CRAWL QUERIES ────────────────────────────────────────────

test("getWebsiteCrawlStatus returns a safe shape — never exposes extracted_text, content_hash, or raw metadata", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl-queries.ts");
  assert.match(src, /export type CustomerCrawlJobView/);
  // Safe fields present.
  assert.match(src, /websiteUrl/);
  assert.match(src, /crawlStatus/);
  assert.match(src, /approvedPageCount/);
  // Unsafe fields absent from the returned type.
  const typeBlock = src.match(/export type CustomerCrawlJobView = \{[\s\S]*?\};/)?.[0] ?? "";
  assert.doesNotMatch(typeBlock, /extracted_text|extractedText|content_hash|contentHash/);
});

test("getWebsiteCrawlStatus scopes to the current workspace location", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl-queries.ts");
  assert.match(src, /\.eq\("location_id", workspace\.locationId\)/);
});

// ─── ADMIN CRAWL QUERIES ─────────────────────────────────────────────────────

test("admin crawl queries use the service-role client, matching role-visibility precedent", async () => {
  const src = await readSource("lib", "admin", "ai-front-desk-crawl-queries.ts");
  assert.match(src, /createAdminClient\(\)/);
});

test("admin crawl page detail includes extractedTextPreview (truncated to 300 chars) — never full raw text in the list", async () => {
  const src = await readSource("lib", "admin", "ai-front-desk-crawl-queries.ts");
  assert.match(src, /extractedTextPreview/);
  assert.match(src, /\.slice\(0, 300\)/);
});

// ─── ADMIN ACTIONS ───────────────────────────────────────────────────────────

test("reviewCrawlPageAction gate-checks ai_front_desk_manage before calling review_crawl_page RPC", async () => {
  const src = await readSource("app", "actions", "admin-ai-front-desk-crawl.ts");
  assert.match(src, /has_admin_capability/);
  assert.match(src, /ai_front_desk_manage/);
  assert.match(src, /rpc\("review_crawl_page"/);
  assert.match(src, /rpc\("reject_website_crawl_job"/);
});

test("reviewCrawlPageAction rejects any review_action that is not 'approve' or 'reject'", async () => {
  const src = await readSource("app", "actions", "admin-ai-front-desk-crawl.ts");
  assert.match(src, /action !== "approve" && action !== "reject"/);
  assert.match(src, /Invalid review action/);
});

// ─── CUSTOMER ACTION ──────────────────────────────────────────────────────────

test("submitWebsiteCrawlAction rejects blank URLs before calling the RPC", async () => {
  const src = await readSource("app", "actions", "ai-front-desk.ts");
  assert.match(src, /submitWebsiteCrawlAction/);
  assert.match(src, /Website URL is required/);
  assert.match(src, /rpc\("submit_website_crawl"/);
});

test("submitWebsiteCrawlAction uses the workspace location, never a hardcoded ID", async () => {
  const src = await readSource("app", "actions", "ai-front-desk.ts");
  assert.match(src, /workspace\.locationId/);
});

// ─── CUSTOMER UI ─────────────────────────────────────────────────────────────

test("customer AI answering page shows website section with crawl status and submit form", async () => {
  const src = await readSource("app", "(customer)", "(product)", "ai-front-desk", "page.tsx");
  assert.match(src, /Your Business Website|Website Knowledge/);
  assert.match(src, /WebsiteCrawlSubmitForm/);
  assert.match(src, /websiteCrawl/);
  assert.match(src, /getWebsiteCrawlStatus/);
});

test("customer page still shows knowledge panel and RefreshKnowledgeButton (no regression)", async () => {
  const src = await readSource("app", "(customer)", "(product)", "ai-front-desk", "page.tsx");
  assert.match(src, /Approved customer information|Knowledge Readiness/);
  assert.match(src, /RefreshKnowledgeButton/);
  assert.match(src, /view\.knowledge\.items\.map/);
});

test("customer website panel never exposes approved_for_ai write path or admin-level detail", async () => {
  const src = await readSource("components", "ai-front-desk-website-panel.tsx");
  assert.match(src, /submitWebsiteCrawlAction/);
  assert.doesNotMatch(src, /approved_for_ai|review_crawl_page|reviewCrawlPage/);
});

// ─── ADMIN UI ────────────────────────────────────────────────────────────────

test("admin crawl jobs list page imports getAdminCrawlJobs and links to per-job review", async () => {
  const src = await readSource("app", "(admin)", "admin", "ai-front-desk", "crawl", "page.tsx");
  assert.match(src, /getAdminCrawlJobs/);
  assert.match(src, /\/admin\/ai-front-desk\/crawl\//);
  assert.match(src, /Review pages/);
});

test("admin crawl jobs list page explains the review-before-use rule to the reviewer", async () => {
  const src = await readSource("app", "(admin)", "admin", "ai-front-desk", "crawl", "page.tsx");
  assert.match(src, /[Nn]o.*auto[-\s]?approv/i);
  assert.match(src, /review-before-use|Review-Before-Use/i);
});

test("admin crawl job detail page shows ReviewCrawlPageButtons and RejectCrawlJobButton", async () => {
  const src = await readSource("app", "(admin)", "admin", "ai-front-desk", "crawl", "[jobId]", "page.tsx");
  assert.match(src, /ReviewCrawlPageButtons/);
  assert.match(src, /RejectCrawlJobButton/);
  assert.match(src, /getAdminCrawlJobDetail/);
});

test("admin AI Front Desk overview page has a 'Website Crawl Jobs' link (Phase 5.5 addition)", async () => {
  const src = await readSource("app", "(admin)", "admin", "ai-front-desk", "page.tsx");
  assert.match(src, /Website Crawl Jobs/);
  assert.match(src, /\/admin\/ai-front-desk\/crawl/);
});

// ─── TENANT/LOCATION ISOLATION ───────────────────────────────────────────────

test("website_crawl_pages are scoped to organization_id + location_id via composite FK (no cross-tenant bleed)", async () => {
  const src = await readSource("supabase", "migrations", "202606260003_website_crawl_pages.sql");
  assert.match(src, /constraint website_crawl_pages_location_tenant_fk foreign key \(location_id, organization_id\)/);
});

test("admin crawl queries group pages strictly by job_id (no cross-location bleed)", async () => {
  const src = await readSource("lib", "admin", "ai-front-desk-crawl-queries.ts");
  assert.match(src, /pagesByJob\.get\(p\.job_id\)/);
  assert.match(src, /\.eq\("job_id", jobId\)/);
});

// ─── DATABASE TYPES ───────────────────────────────────────────────────────────

test("database.types.ts declares website_crawl_jobs and website_crawl_pages tables", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  assert.match(src, /website_crawl_jobs: \{/);
  assert.match(src, /website_crawl_pages: \{/);
  assert.match(src, /approved_for_ai: boolean/);
  assert.match(src, /website_crawl_status:/);
});

test("database.types.ts declares the three new enums for the crawl system", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  assert.match(src, /website_crawl_status: "pending" \| "processing" \| "completed" \| "failed" \| "rejected"/);
  assert.match(src, /website_crawl_review_status: "needs_review" \| "approved" \| "rejected"/);
  assert.match(src, /website_crawl_page_status: "pending" \| "processing" \| "ready" \| "failed"/);
});

test("database.types.ts declares the four new RPCs: submit, review page, reject job, sync", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  assert.match(src, /submit_website_crawl: \{/);
  assert.match(src, /review_crawl_page: \{/);
  assert.match(src, /reject_website_crawl_job: \{/);
  assert.match(src, /sync_location_website_knowledge: \{/);
});

// ─── ENV / BUILD WITHOUT FIRECRAWL KEY ───────────────────────────────────────

test("env example files document FIRECRAWL_API_KEY without a real value", async () => {
  const [envExample, envLocalExample] = await Promise.all([
    readSource(".env.example"),
    readSource(".env.local.example")
  ]);
  for (const src of [envExample, envLocalExample]) {
    assert.match(src, /FIRECRAWL_API_KEY=\s*$|FIRECRAWL_API_KEY=\n/m);
  }
  assert.doesNotMatch(envExample, /FIRECRAWL_API_KEY=fc-/);
  assert.doesNotMatch(envLocalExample, /FIRECRAWL_API_KEY=fc-/);
});

test("no FIRECRAWL_API_KEY is set in the current environment (sanity check for this test run)", () => {
  assert.equal(process.env.FIRECRAWL_API_KEY, undefined);
});

// ─── SCOPE GUARD ─────────────────────────────────────────────────────────────

test("Phase 5.5 crawl files contain no embeddings, vector search, or public chatbot work", async () => {
  const files = await Promise.all([
    readSource("lib", "ai-front-desk", "crawl", "contracts.ts"),
    readSource("lib", "ai-front-desk", "crawl", "noop.ts"),
    readSource("lib", "ai-front-desk", "crawl", "registry.ts"),
    readSource("lib", "ai-front-desk", "crawl-queries.ts"),
    readSource("lib", "admin", "ai-front-desk-crawl-queries.ts"),
    readSource("app", "actions", "admin-ai-front-desk-crawl.ts"),
    readSource("components", "admin-crawl-review-forms.tsx"),
    readSource("components", "ai-front-desk-website-panel.tsx")
  ]);
  const combined = files.join("\n");
  assert.doesNotMatch(combined, /pgvector|vector_search\(|\.embedding\(/i);
  assert.doesNotMatch(combined, /public.*chatbot|widget\.js|embed\.js/i);
  // No live Firecrawl SDK import yet (Phase 5.6+).
  assert.doesNotMatch(combined, /from ["']@mendable\/firecrawl|from ["']firecrawl-js/i);
});

test("answer-engine provider layer (Phase 5.4) is unchanged by Phase 5.5 — no Firecrawl in provider files", async () => {
  const files = await Promise.all([
    readSource("lib", "ai-front-desk", "providers", "contracts.ts"),
    readSource("lib", "ai-front-desk", "providers", "openai.ts"),
    readSource("lib", "ai-front-desk", "providers", "anthropic.ts"),
    readSource("lib", "ai-front-desk", "providers", "registry.ts"),
    readSource("lib", "ai-front-desk", "answer-engine.ts")
  ]);
  const combined = files.join("\n");
  assert.doesNotMatch(combined, /firecrawl/i);
  assert.doesNotMatch(combined, /crawlWebsite|CrawlerProvider/i);
});
