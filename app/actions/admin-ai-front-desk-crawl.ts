"use server";

import { revalidatePath } from "next/cache";

import { getCrawlerProvider } from "@/lib/ai-front-desk/crawl/registry";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type CrawlReviewActionState = { message: string; error: boolean };
export const crawlReviewActionInitialState: CrawlReviewActionState = { message: "", error: false };

export type RejectJobActionState = { message: string; error: boolean };
export const rejectJobActionInitialState: RejectJobActionState = { message: "", error: false };

// Admin page review: approve or reject an individual extracted crawl page.
// Requires ai_front_desk_manage capability (gates the admin page). The RPC
// itself additionally enforces platform_admin/operations/support role.
// Approval syncs the page into ai_knowledge_sources (via the SQL RPC); rejection
// removes any previously-synced knowledge source row for that page.
export async function reviewCrawlPageAction(
  _previousState: CrawlReviewActionState,
  formData: FormData
): Promise<CrawlReviewActionState> {
  const pageId = String(formData.get("page_id") ?? "");
  const action = String(formData.get("review_action") ?? "");
  const jobId = String(formData.get("job_id") ?? "");

  if (!pageId) return { message: "Page ID is required.", error: true };
  if (action !== "approve" && action !== "reject") {
    return { message: "Invalid review action.", error: true };
  }

  const supabase = await createClient();

  const { data: allowed, error: capabilityError } = await supabase.rpc("has_admin_capability", {
    required_capability: "ai_front_desk_manage"
  });
  if (capabilityError || !allowed) {
    return { message: "AI Front Desk management access is required.", error: true };
  }

  const { data, error } = await supabase.rpc("review_crawl_page", {
    target_page_id: pageId,
    review_action: action
  });

  if (error) return { message: error.message, error: true };

  if (jobId) {
    revalidatePath(`/admin/ai-front-desk/crawl/${jobId}`);
  }
  revalidatePath("/admin/ai-front-desk/crawl");
  revalidatePath("/admin/ai-front-desk");

  const result = data as { status?: string } | null;
  return {
    message:
      result?.status === "approved"
        ? "Page approved and synced to AI knowledge sources."
        : "Page rejected and removed from AI knowledge sources.",
    error: false
  };
}

// Admin job rejection: reject an entire crawl job and all unreviewed pages.
// Requires ai_front_desk_manage + platform_admin/operations (enforced by the RPC).
export async function rejectCrawlJobAction(
  _previousState: RejectJobActionState,
  formData: FormData
): Promise<RejectJobActionState> {
  const jobId = String(formData.get("job_id") ?? "");
  if (!jobId) return { message: "Job ID is required.", error: true };

  const supabase = await createClient();

  const { data: allowed, error: capabilityError } = await supabase.rpc("has_admin_capability", {
    required_capability: "ai_front_desk_manage"
  });
  if (capabilityError || !allowed) {
    return { message: "AI Front Desk management access is required.", error: true };
  }

  const { error } = await supabase.rpc("reject_website_crawl_job", {
    target_job_id: jobId
  });

  if (error) return { message: error.message, error: true };

  revalidatePath("/admin/ai-front-desk/crawl");
  revalidatePath("/admin/ai-front-desk");
  return { message: "Crawl job rejected.", error: false };
}

// ─── PROCESS CRAWL JOB ───────────────────────────────────────────────────────

export type ProcessCrawlActionState = { message: string; error: boolean };
export const processCrawlInitialState: ProcessCrawlActionState = { message: "", error: false };

// Starts a crawl of a pending website_crawl_jobs row by calling the active
// crawler provider. If FIRECRAWL_API_KEY is configured, the Firecrawl job is
// started and its external ID stored in metadata. If no provider is configured,
// the action returns an informational message without mutating the job.
// Requires ai_front_desk_manage capability.
export async function processCrawlJobAction(
  _previousState: ProcessCrawlActionState,
  formData: FormData
): Promise<ProcessCrawlActionState> {
  const jobId = String(formData.get("job_id") ?? "");
  if (!jobId) return { message: "Job ID is required.", error: true };

  const supabase = await createClient();
  const { data: allowed, error: capabilityError } = await supabase.rpc("has_admin_capability", {
    required_capability: "ai_front_desk_manage"
  });
  if (capabilityError || !allowed) {
    return { message: "AI Front Desk management access is required.", error: true };
  }

  const admin = createAdminClient();

  const { data: job, error: jobError } = await admin
    .from("website_crawl_jobs")
    .select("id,organization_id,location_id,website_url,crawl_status")
    .eq("id", jobId)
    .maybeSingle();

  if (jobError) return { message: jobError.message, error: true };
  if (!job) return { message: "Crawl job not found.", error: true };
  if (job.crawl_status !== "pending") {
    return {
      message: `Job is in '${job.crawl_status}' status. Only pending jobs can be started.`,
      error: true
    };
  }

  const provider = getCrawlerProvider();

  if (!provider.isConfigured()) {
    return {
      message: "No crawler is configured. Set FIRECRAWL_API_KEY to enable real crawling.",
      error: true
    };
  }

  // Optimistically mark as processing before the API call
  await admin
    .from("website_crawl_jobs")
    .update({ crawl_status: "processing" })
    .eq("id", jobId);

  const result = await provider.crawlWebsite(
    job.organization_id,
    job.location_id,
    jobId,
    job.website_url
  );

  if (!result.success) {
    await admin
      .from("website_crawl_jobs")
      .update({ crawl_status: "failed", error_message: result.errorMessage ?? "Crawl start failed" })
      .eq("id", jobId);
    revalidatePath(`/admin/ai-front-desk/crawl/${jobId}`);
    return { message: result.errorMessage ?? "Crawl start failed.", error: true };
  }

  // Store the external Firecrawl job ID so we can poll for results later
  await admin
    .from("website_crawl_jobs")
    .update({ metadata: { firecrawl_job_id: result.crawlJobId ?? null } })
    .eq("id", jobId);

  revalidatePath(`/admin/ai-front-desk/crawl/${jobId}`);
  revalidatePath("/admin/ai-front-desk/crawl");

  return {
    message: `Crawl started (${provider.name}). Click "Check Crawl Status" to retrieve pages once the crawl finishes.`,
    error: false
  };
}

// ─── FETCH CRAWL RESULTS ─────────────────────────────────────────────────────

export type FetchResultsActionState = { message: string; error: boolean };
export const fetchResultsInitialState: FetchResultsActionState = { message: "", error: false };

// Retrieves results from an in-progress Firecrawl job, inserts extracted pages
// with approved_for_ai = false (never auto-approved), and updates the job to
// completed/failed. Requires ai_front_desk_manage capability.
export async function fetchCrawlResultsAction(
  _previousState: FetchResultsActionState,
  formData: FormData
): Promise<FetchResultsActionState> {
  const jobId = String(formData.get("job_id") ?? "");
  if (!jobId) return { message: "Job ID is required.", error: true };

  const supabase = await createClient();
  const { data: allowed, error: capabilityError } = await supabase.rpc("has_admin_capability", {
    required_capability: "ai_front_desk_manage"
  });
  if (capabilityError || !allowed) {
    return { message: "AI Front Desk management access is required.", error: true };
  }

  const admin = createAdminClient();

  const { data: job, error: jobError } = await admin
    .from("website_crawl_jobs")
    .select("id,organization_id,location_id,crawl_status,metadata")
    .eq("id", jobId)
    .maybeSingle();

  if (jobError) return { message: jobError.message, error: true };
  if (!job) return { message: "Crawl job not found.", error: true };
  if (job.crawl_status !== "processing") {
    return {
      message: `Job is in '${job.crawl_status}' status. Only processing jobs can be fetched.`,
      error: true
    };
  }

  const meta = job.metadata as Record<string, unknown> | null;
  const firecrawlJobId = typeof meta?.firecrawl_job_id === "string" ? meta.firecrawl_job_id : null;
  if (!firecrawlJobId) {
    return { message: "No external crawl job ID found. Try starting the crawl again.", error: true };
  }

  const provider = getCrawlerProvider();
  if (!provider.fetchCrawlResults) {
    return { message: "Active provider does not support result fetching.", error: true };
  }

  const result = await provider.fetchCrawlResults(firecrawlJobId);

  if (!result.success) {
    await admin
      .from("website_crawl_jobs")
      .update({ crawl_status: "failed", error_message: result.errorMessage ?? "Crawl failed" })
      .eq("id", jobId);
    revalidatePath(`/admin/ai-front-desk/crawl/${jobId}`);
    return { message: result.errorMessage ?? "Crawl failed.", error: true };
  }

  // crawlJobId === null means complete; non-null means still in progress
  if (result.crawlJobId !== null) {
    return {
      message: "The crawl is still in progress. Check again in a moment.",
      error: false
    };
  }

  // Crawl complete — insert pages, skipping any URL already present for this job
  if (result.pages.length > 0) {
    const { data: existingPages } = await admin
      .from("website_crawl_pages")
      .select("page_url")
      .eq("job_id", jobId);

    const existingUrls = new Set((existingPages ?? []).map((p) => p.page_url));
    const newPages = result.pages.filter((p) => p.pageUrl && !existingUrls.has(p.pageUrl));

    if (newPages.length > 0) {
      await admin.from("website_crawl_pages").insert(
        newPages.map((p) => ({
          job_id: jobId,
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
    .eq("id", jobId);

  revalidatePath(`/admin/ai-front-desk/crawl/${jobId}`);
  revalidatePath("/admin/ai-front-desk/crawl");

  return {
    message: `Crawl complete. ${result.pages.length} page${result.pages.length === 1 ? "" : "s"} extracted and ready for review.`,
    error: false
  };
}
