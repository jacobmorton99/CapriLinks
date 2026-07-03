import "server-only";

import { getPortalQueryContext } from "@/lib/portal/context";

// Safe customer-facing shape — deliberately omits extracted_text, content_hash,
// metadata, and organization/location IDs. Customers can see whether a crawl
// exists, what URL was submitted, where it stands, and aggregate page counts.
export type CustomerCrawlJobView = {
  id: string;
  websiteUrl: string;
  crawlStatus: string;
  reviewStatus: string;
  approvedPageCount: number;
  pendingReviewCount: number;
  totalPageCount: number;
  submittedAt: string;
};

// Returns the most recent crawl job for the current workspace location, or null
// if none exists. Only one non-terminal job is allowed per location at a time
// (enforced by the partial unique index in the migration), so "most recent" is
// effectively "the active one".
export async function getWebsiteCrawlStatus(): Promise<CustomerCrawlJobView | null> {
  const { supabase, workspace } = await getPortalQueryContext();

  const { data: job, error: jobError } = await supabase
    .from("website_crawl_jobs")
    .select("id,website_url,crawl_status,review_status,created_at")
    .eq("location_id", workspace.locationId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (jobError) throw jobError;
  if (!job) return null;

  // Customers see aggregate page counts — never extracted_text or raw content.
  const { data: pages, error: pagesError } = await supabase
    .from("website_crawl_pages")
    .select("review_status")
    .eq("job_id", job.id);

  if (pagesError) throw pagesError;

  const allPages = pages ?? [];

  return {
    id: job.id,
    websiteUrl: job.website_url,
    crawlStatus: job.crawl_status,
    reviewStatus: job.review_status,
    approvedPageCount: allPages.filter((p) => p.review_status === "approved").length,
    pendingReviewCount: allPages.filter((p) => p.review_status === "needs_review").length,
    totalPageCount: allPages.length,
    submittedAt: job.created_at
  };
}
