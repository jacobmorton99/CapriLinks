import { NextResponse } from "next/server";

import { getCrawlerProvider } from "@/lib/ai-front-desk/crawl/registry";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function isAuthorized(request: Request): boolean {
  const auth = request.headers.get("Authorization");
  if (!auth || !auth.startsWith("Bearer ")) return false;
  const secret = process.env.CRON_SECRET;
  return Boolean(secret && auth.slice(7) === secret);
}

// Background cron route: starts pending crawl jobs and fetches results for
// in-progress jobs. Protected by CRON_SECRET in the Authorization header.
// No-ops when FIRECRAWL_API_KEY is absent so the app runs safely without it.
export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const provider = getCrawlerProvider();

  if (!provider.isConfigured()) {
    return NextResponse.json({ ok: true, skipped: "no crawler configured", started: 0, completed: 0, failed: 0 });
  }

  const admin = createAdminClient();
  let started = 0;
  let completed = 0;
  let failed = 0;

  // Start pending jobs (up to 5 per run)
  const { data: pendingJobs } = await admin
    .from("website_crawl_jobs")
    .select("id,organization_id,location_id,website_url")
    .eq("crawl_status", "pending")
    .order("created_at", { ascending: true })
    .limit(5);

  for (const job of pendingJobs ?? []) {
    const result = await provider.crawlWebsite(
      job.organization_id,
      job.location_id,
      job.id,
      job.website_url
    );

    if (result.success && result.crawlJobId) {
      await admin
        .from("website_crawl_jobs")
        .update({ crawl_status: "processing", metadata: { firecrawl_job_id: result.crawlJobId } })
        .eq("id", job.id);
      started++;
    } else if (!result.success) {
      await admin
        .from("website_crawl_jobs")
        .update({ crawl_status: "failed", error_message: result.errorMessage ?? "Crawl start failed" })
        .eq("id", job.id);
      failed++;
    }
  }

  // Fetch results for processing jobs (up to 10 per run)
  if (provider.fetchCrawlResults) {
    const { data: processingJobs } = await admin
      .from("website_crawl_jobs")
      .select("id,organization_id,location_id,metadata")
      .eq("crawl_status", "processing")
      .order("created_at", { ascending: true })
      .limit(10);

    for (const job of processingJobs ?? []) {
      const meta = job.metadata as Record<string, unknown> | null;
      const firecrawlJobId = typeof meta?.firecrawl_job_id === "string" ? meta.firecrawl_job_id : null;
      if (!firecrawlJobId) continue;

      const result = await provider.fetchCrawlResults(firecrawlJobId);

      if (!result.success) {
        await admin
          .from("website_crawl_jobs")
          .update({ crawl_status: "failed", error_message: result.errorMessage ?? "Crawl failed" })
          .eq("id", job.id);
        failed++;
        continue;
      }

      if (result.crawlJobId !== null) {
        // Still in progress — leave for next run
        continue;
      }

      // Crawl complete — insert pages with approved_for_ai = false
      if (result.pages.length > 0) {
        const { data: existingPages } = await admin
          .from("website_crawl_pages")
          .select("page_url")
          .eq("job_id", job.id);

        const existingUrls = new Set((existingPages ?? []).map((p) => p.page_url));
        const newPages = result.pages.filter((p) => p.pageUrl && !existingUrls.has(p.pageUrl));

        if (newPages.length > 0) {
          await admin.from("website_crawl_pages").insert(
            newPages.map((p) => ({
              job_id: job.id,
              organization_id: job.organization_id,
              location_id: job.location_id,
              page_url: p.pageUrl,
              title: p.title ?? null,
              extracted_text: p.extractedText ?? null,
              content_hash: p.contentHash ?? null,
              page_status: "ready" as const,
              review_status: "needs_review" as const,
              approved_for_ai: false,
              metadata: null
            }))
          );
        }
      }

      await admin
        .from("website_crawl_jobs")
        .update({ crawl_status: "completed" })
        .eq("id", job.id);

      completed++;
    }
  }

  return NextResponse.json({ ok: true, started, completed, failed });
}
