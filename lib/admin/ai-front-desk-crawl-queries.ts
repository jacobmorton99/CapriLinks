import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

// Admin-only shapes: full crawl job and page details including extracted_text.
// Uses the service-role client since admin roles (support) are not covered by
// can_access_location()-scoped RLS — same pattern as lib/admin/queries.ts.

export type AdminCrawlJobRow = {
  id: string;
  organizationId: string;
  organizationName: string;
  locationId: string;
  locationName: string;
  websiteUrl: string;
  crawlStatus: string;
  reviewStatus: string;
  submittedAt: string;
  pageCount: number;
  approvedCount: number;
  pendingReviewCount: number;
};

export async function getAdminCrawlJobs(): Promise<AdminCrawlJobRow[]> {
  const supabase = createAdminClient();

  const [jobsResult, pagesResult, locsResult, orgsResult] = await Promise.all([
    supabase
      .from("website_crawl_jobs")
      .select("id,organization_id,location_id,website_url,crawl_status,review_status,created_at")
      .order("created_at", { ascending: false }),
    supabase.from("website_crawl_pages").select("job_id,review_status"),
    supabase.from("locations").select("id,name,organization_id"),
    supabase.from("organizations").select("id,name")
  ]);

  for (const r of [jobsResult, pagesResult, locsResult, orgsResult]) {
    if (r.error) throw r.error;
  }

  const orgNames = new Map((orgsResult.data ?? []).map((o) => [o.id, o.name]));
  const locNames = new Map((locsResult.data ?? []).map((l) => [l.id, l.name]));

  const pagesByJob = new Map<string, { review_status: string }[]>();
  for (const p of pagesResult.data ?? []) {
    const list = pagesByJob.get(p.job_id) ?? [];
    list.push(p);
    pagesByJob.set(p.job_id, list);
  }

  return (jobsResult.data ?? []).map((job) => {
    const pages = pagesByJob.get(job.id) ?? [];
    return {
      id: job.id,
      organizationId: job.organization_id,
      organizationName: orgNames.get(job.organization_id) ?? job.organization_id,
      locationId: job.location_id,
      locationName: locNames.get(job.location_id) ?? job.location_id,
      websiteUrl: job.website_url,
      crawlStatus: job.crawl_status,
      reviewStatus: job.review_status,
      submittedAt: job.created_at,
      pageCount: pages.length,
      approvedCount: pages.filter((p) => p.review_status === "approved").length,
      pendingReviewCount: pages.filter((p) => p.review_status === "needs_review").length
    };
  });
}

export type AdminCrawlJobDetail = {
  id: string;
  organizationId: string;
  locationId: string;
  websiteUrl: string;
  crawlStatus: string;
  reviewStatus: string;
  errorMessage: string | null;
  firecrawlJobId: string | null;
  submittedAt: string;
};

export type AdminCrawlPageRow = {
  id: string;
  pageUrl: string;
  title: string | null;
  extractedTextPreview: string | null;
  pageStatus: string;
  reviewStatus: string;
  approvedForAi: boolean;
  createdAt: string;
};

export async function getAdminCrawlJobDetail(jobId: string): Promise<{
  job: AdminCrawlJobDetail | null;
  pages: AdminCrawlPageRow[];
}> {
  const supabase = createAdminClient();

  const [jobResult, pagesResult] = await Promise.all([
    supabase
      .from("website_crawl_jobs")
      .select("id,organization_id,location_id,website_url,crawl_status,review_status,error_message,metadata,created_at")
      .eq("id", jobId)
      .maybeSingle(),
    supabase
      .from("website_crawl_pages")
      .select("id,page_url,title,extracted_text,page_status,review_status,approved_for_ai,created_at")
      .eq("job_id", jobId)
      .order("created_at", { ascending: true })
  ]);

  if (jobResult.error) throw jobResult.error;
  if (pagesResult.error) throw pagesResult.error;

  const meta = jobResult.data?.metadata as Record<string, unknown> | null;
  const job = jobResult.data
    ? {
        id: jobResult.data.id,
        organizationId: jobResult.data.organization_id,
        locationId: jobResult.data.location_id,
        websiteUrl: jobResult.data.website_url,
        crawlStatus: jobResult.data.crawl_status,
        reviewStatus: jobResult.data.review_status,
        errorMessage: jobResult.data.error_message,
        firecrawlJobId: typeof meta?.firecrawl_job_id === "string" ? meta.firecrawl_job_id : null,
        submittedAt: jobResult.data.created_at
      }
    : null;

  const pages: AdminCrawlPageRow[] = (pagesResult.data ?? []).map((p) => ({
    id: p.id,
    pageUrl: p.page_url,
    title: p.title,
    // First 300 characters for the review list; full text is not surfaced in UI
    extractedTextPreview: p.extracted_text ? p.extracted_text.slice(0, 300) : null,
    pageStatus: p.page_status,
    reviewStatus: p.review_status,
    approvedForAi: p.approved_for_ai,
    createdAt: p.created_at
  }));

  return { job, pages };
}

export type AdminCrawlJobRow2 = AdminCrawlJobRow;
