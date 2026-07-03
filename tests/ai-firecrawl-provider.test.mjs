import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// ─── CONTRACTS — PHASE 5.6 ADDITIONS ─────────────────────────────────────────

test("CrawlResult interface gains crawlJobId field for async provider tracking", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "contracts.ts");
  assert.match(src, /crawlJobId\?:/);
  assert.match(src, /string \| null/);
});

test("CrawlerProvider interface gains optional fetchCrawlResults method", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "contracts.ts");
  assert.match(src, /fetchCrawlResults\?\(/);
  assert.match(src, /externalJobId: string/);
  assert.match(src, /Promise<CrawlResult>/);
});

// ─── FIRECRAWL PROVIDER ───────────────────────────────────────────────────────

test("firecrawl.ts is a server-only module", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "firecrawl.ts");
  assert.match(src, /import "server-only"/);
});

test("firecrawl.ts exports FirecrawlCrawlerProvider class with all required members", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "firecrawl.ts");
  assert.match(src, /export class FirecrawlCrawlerProvider/);
  assert.match(src, /readonly name = "firecrawl"/);
  assert.match(src, /isConfigured\(\): boolean/);
  assert.match(src, /async crawlWebsite\(/);
  assert.match(src, /async fetchCrawlResults\(/);
});

test("fromEnvironment() checks FIRECRAWL_API_KEY and returns null when absent", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "firecrawl.ts");
  assert.match(src, /static fromEnvironment\(\)/);
  assert.match(src, /process\.env\.FIRECRAWL_API_KEY/);
  assert.match(src, /if \(!key\) return null/);
  assert.match(src, /return new FirecrawlCrawlerProvider\(key\)/);
});

test("firecrawl.ts uses raw fetch against the Firecrawl v1 REST API (no npm SDK)", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "firecrawl.ts");
  assert.match(src, /fetch\(/);
  assert.match(src, /api\.firecrawl\.dev/);
  assert.match(src, /\/v1\/crawl/);
  // No external SDK package imports.
  assert.doesNotMatch(src, /from ["']@mendable\/firecrawl/i);
  assert.doesNotMatch(src, /from ["']firecrawl-js/i);
});

test("crawlWebsite() uses Authorization bearer header with the API key", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "firecrawl.ts");
  assert.match(src, /Authorization.*Bearer.*apiKey/);
});

test("crawlWebsite() starts an async Firecrawl job and returns crawlJobId immediately", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "firecrawl.ts");
  assert.match(src, /success: true, pages: \[\], crawlJobId: data\.id/);
});

test("crawlWebsite() enforces a page limit to prevent unbounded crawls", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "firecrawl.ts");
  assert.match(src, /CRAWL_PAGE_LIMIT/);
  assert.match(src, /limit: CRAWL_PAGE_LIMIT/);
});

test("crawlWebsite() has a request timeout to avoid hanging indefinitely", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "firecrawl.ts");
  assert.match(src, /REQUEST_TIMEOUT_MS/);
  assert.match(src, /setTimeout\(.*abort\(\)/);
});

test("crawlWebsite() returns success:false with errorMessage on any API error (never throws)", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "firecrawl.ts");
  // try/catch wrapping the API call, returning error shape instead of re-throwing.
  assert.match(src, /return \{ success: false, pages: \[\], errorMessage: message \}/);
});

test("fetchCrawlResults() polls GET /v1/crawl/{id} and returns crawlJobId:null when complete", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "firecrawl.ts");
  assert.match(src, /\/v1\/crawl\/\$\{externalJobId\}/);
  assert.match(src, /crawlJobId: isComplete \? null : externalJobId/);
});

test("fetchCrawlResults() maps Firecrawl page data to ExtractedPage shape", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "firecrawl.ts");
  assert.match(src, /function parseFirecrawlPage/);
  assert.match(src, /metadata\?\.sourceURL.*url/);
  assert.match(src, /metadata\?\.title/);
  assert.match(src, /page\.markdown/);
});

test("content hash uses SHA-256 from node:crypto (no external hash library)", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "firecrawl.ts");
  assert.match(src, /from "node:crypto"/);
  assert.match(src, /createHash\("sha256"\)/);
});

// ─── REGISTRY — PHASE 5.6 WIRING ─────────────────────────────────────────────

test("registry imports FirecrawlCrawlerProvider from the local crawl module", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "registry.ts");
  assert.match(src, /import \{ FirecrawlCrawlerProvider \} from "\.\/firecrawl"/);
});

test("registry calls fromEnvironment() and registers Firecrawl when the key is present", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "registry.ts");
  assert.match(src, /FirecrawlCrawlerProvider\.fromEnvironment\(\)/);
  assert.match(src, /if \(fc\) _provider = fc/);
});

test("noop is still the safe default when FIRECRAWL_API_KEY is absent", async () => {
  const src = await readSource("lib", "ai-front-desk", "crawl", "registry.ts");
  assert.match(src, /let _provider: CrawlerProvider = _noop/);
  // No external SDK package imported — only the local firecrawl module.
  assert.doesNotMatch(src, /from ["']@mendable\/firecrawl/i);
  assert.doesNotMatch(src, /from ["']firecrawl-js/i);
  // registry.ts itself does not read the env key (firecrawl.ts does).
  assert.doesNotMatch(src, /process\.env\.FIRECRAWL_API_KEY/);
});

// ─── ADMIN ACTIONS ────────────────────────────────────────────────────────────

test("admin crawl actions file exports processCrawlJobAction and fetchCrawlResultsAction", async () => {
  const src = await readSource("app", "actions", "admin-ai-front-desk-crawl.ts");
  assert.match(src, /export async function processCrawlJobAction/);
  assert.match(src, /export async function fetchCrawlResultsAction/);
  assert.match(src, /export const processCrawlInitialState/);
  assert.match(src, /export const fetchResultsInitialState/);
});

test("processCrawlJobAction gates on ai_front_desk_manage capability", async () => {
  const src = await readSource("app", "actions", "admin-ai-front-desk-crawl.ts");
  const fnBlock = src.match(/export async function processCrawlJobAction[\s\S]+?^}/m)?.[0] ?? src;
  assert.match(fnBlock, /has_admin_capability/);
  assert.match(fnBlock, /ai_front_desk_manage/);
});

test("processCrawlJobAction rejects jobs that are not in pending status", async () => {
  const src = await readSource("app", "actions", "admin-ai-front-desk-crawl.ts");
  assert.match(src, /crawl_status !== "pending"/);
  assert.match(src, /Only pending jobs can be started/);
});

test("processCrawlJobAction checks isConfigured before calling the provider", async () => {
  const src = await readSource("app", "actions", "admin-ai-front-desk-crawl.ts");
  assert.match(src, /provider\.isConfigured\(\)/);
  assert.match(src, /FIRECRAWL_API_KEY/);
});

test("fetchCrawlResultsAction gates on ai_front_desk_manage capability", async () => {
  const src = await readSource("app", "actions", "admin-ai-front-desk-crawl.ts");
  const fnBlock = src.match(/export async function fetchCrawlResultsAction[\s\S]+?^}/m)?.[0] ?? src;
  assert.match(fnBlock, /has_admin_capability/);
  assert.match(fnBlock, /ai_front_desk_manage/);
});

test("fetchCrawlResultsAction inserts pages with approved_for_ai: false (review-before-use)", async () => {
  const src = await readSource("app", "actions", "admin-ai-front-desk-crawl.ts");
  assert.match(src, /approved_for_ai: false/);
  assert.match(src, /review_status: "needs_review"/);
});

test("fetchCrawlResultsAction deduplicates pages before insert by checking existing URLs", async () => {
  const src = await readSource("app", "actions", "admin-ai-front-desk-crawl.ts");
  assert.match(src, /existingUrls/);
  assert.match(src, /existingUrls\.has\(/);
});

// ─── ADMIN UI COMPONENTS ─────────────────────────────────────────────────────

test("admin crawl review forms exports ProcessCrawlButton and FetchResultsButton", async () => {
  const src = await readSource("components", "admin-crawl-review-forms.tsx");
  assert.match(src, /export function ProcessCrawlButton/);
  assert.match(src, /export function FetchResultsButton/);
});

test("admin job detail page imports isRealCrawlerConfigured to gate Start Crawl button", async () => {
  const src = await readSource("app", "(admin)", "admin", "ai-front-desk", "crawl", "[jobId]", "page.tsx");
  assert.match(src, /isRealCrawlerConfigured/);
  assert.match(src, /ProcessCrawlButton/);
  assert.match(src, /FetchResultsButton/);
  assert.match(src, /showStartCrawl/);
  assert.match(src, /showFetchResults/);
});

// ─── BACKGROUND CRON ROUTE ───────────────────────────────────────────────────

test("cron route exists at the correct path for scheduled invocation", async () => {
  const src = await readSource(
    "app", "api", "cron", "ai-front-desk", "process-crawl-jobs", "route.ts"
  );
  assert.match(src, /export async function GET/);
  assert.match(src, /export const dynamic = "force-dynamic"/);
});

test("cron route is protected by CRON_SECRET in the Authorization header", async () => {
  const src = await readSource(
    "app", "api", "cron", "ai-front-desk", "process-crawl-jobs", "route.ts"
  );
  assert.match(src, /CRON_SECRET/);
  assert.match(src, /Authorization/);
  assert.match(src, /Unauthorized/);
  assert.match(src, /status: 401/);
});

test("cron route skips processing and returns ok when no crawler is configured", async () => {
  const src = await readSource(
    "app", "api", "cron", "ai-front-desk", "process-crawl-jobs", "route.ts"
  );
  assert.match(src, /provider\.isConfigured\(\)/);
  assert.match(src, /no crawler configured/);
});

test("cron route inserts pages with approved_for_ai = false (review-before-use)", async () => {
  const src = await readSource(
    "app", "api", "cron", "ai-front-desk", "process-crawl-jobs", "route.ts"
  );
  assert.match(src, /approved_for_ai: false/);
  assert.match(src, /review_status: "needs_review"/);
});

test("cron route limits pending and processing jobs per run to avoid timeouts", async () => {
  const src = await readSource(
    "app", "api", "cron", "ai-front-desk", "process-crawl-jobs", "route.ts"
  );
  assert.match(src, /\.limit\(5\)/);
  assert.match(src, /\.limit\(10\)/);
});

// ─── SCOPE GUARDS ────────────────────────────────────────────────────────────

test("Phase 5.6 files contain no embeddings, vector search, or public chatbot work", async () => {
  const files = await Promise.all([
    readSource("lib", "ai-front-desk", "crawl", "firecrawl.ts"),
    readSource("lib", "ai-front-desk", "crawl", "registry.ts"),
    readSource("lib", "ai-front-desk", "crawl", "contracts.ts"),
    readSource("app", "actions", "admin-ai-front-desk-crawl.ts"),
    readSource("app", "api", "cron", "ai-front-desk", "process-crawl-jobs", "route.ts")
  ]);
  const combined = files.join("\n");
  assert.doesNotMatch(combined, /pgvector|vector_search\(|\.embedding\(/i);
  assert.doesNotMatch(combined, /public.*chatbot|widget\.js|embed\.js/i);
  // Implementation uses raw fetch, not the Firecrawl npm SDK.
  assert.doesNotMatch(combined, /from ["']@mendable\/firecrawl/i);
  assert.doesNotMatch(combined, /from ["']firecrawl-js/i);
});

test("no FIRECRAWL_API_KEY is set in the test environment (safe build without key)", () => {
  assert.equal(process.env.FIRECRAWL_API_KEY, undefined);
});

test("answer-engine provider layer (Phase 5.4) is untouched by Phase 5.6 work", async () => {
  const files = await Promise.all([
    readSource("lib", "ai-front-desk", "providers", "openai.ts"),
    readSource("lib", "ai-front-desk", "providers", "anthropic.ts"),
    readSource("lib", "ai-front-desk", "answer-engine.ts")
  ]);
  const combined = files.join("\n");
  assert.doesNotMatch(combined, /firecrawl/i);
  assert.doesNotMatch(combined, /crawlWebsite|crawl_job/i);
});
