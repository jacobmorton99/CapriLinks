import { notFound } from "next/navigation";
import Link from "next/link";

import {
  ReviewCrawlPageButtons,
  RejectCrawlJobButton,
  ProcessCrawlButton,
  FetchResultsButton
} from "@/components/admin-crawl-review-forms";
import { getAdminCrawlJobDetail } from "@/lib/admin/ai-front-desk-crawl-queries";
import { isRealCrawlerConfigured } from "@/lib/ai-front-desk/crawl/registry";

function StatusBadge({ status }: { status: string }) {
  const color =
    status === "approved" ? "text-emerald-700 bg-emerald-50 border-emerald-200" :
    status === "rejected" ? "text-red-700 bg-red-50 border-red-200" :
    status === "needs_review" ? "text-amber-700 bg-amber-50 border-amber-200" :
    status === "ready" ? "text-emerald-700 bg-emerald-50 border-emerald-200" :
    status === "processing" ? "text-cyan-700 bg-cyan-50 border-cyan-200" :
    status === "completed" ? "text-emerald-700 bg-emerald-50 border-emerald-200" :
    "text-slate-600 bg-slate-50 border-slate-200";
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${color}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

export default async function AdminCrawlJobDetailPage({
  params
}: {
  params: Promise<{ jobId: string }>;
}) {
  const { jobId } = await params;
  const [{ job, pages }, crawlerConfigured] = await Promise.all([
    getAdminCrawlJobDetail(jobId),
    Promise.resolve(isRealCrawlerConfigured())
  ]);

  if (!job) notFound();

  const pendingCount = pages.filter((p) => p.reviewStatus === "needs_review").length;
  const approvedCount = pages.filter((p) => p.approvedForAi).length;

  const showStartCrawl = job.crawlStatus === "pending";
  const showFetchResults = job.crawlStatus === "processing" && Boolean(job.firecrawlJobId);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link
              href="/admin/ai-front-desk/crawl"
              className="mb-2 block text-xs font-medium text-slate-500 hover:text-slate-700"
            >
              ← Crawl Jobs
            </Link>
            <h1 className="text-2xl font-semibold text-slate-900">Website Crawl Review</h1>
            <p className="mt-1 max-w-lg truncate text-sm text-slate-500">{job.websiteUrl}</p>
          </div>
          <div className="flex flex-wrap items-start gap-2">
            {showStartCrawl && (
              crawlerConfigured
                ? <ProcessCrawlButton jobId={job.id} />
                : (
                  <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-700">
                    No crawler configured — set FIRECRAWL_API_KEY
                  </p>
                )
            )}
            {showFetchResults && <FetchResultsButton jobId={job.id} />}
            <RejectCrawlJobButton jobId={job.id} />
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <dt className="text-xs font-medium text-slate-500">Crawl status</dt>
            <dd className="mt-1"><StatusBadge status={job.crawlStatus} /></dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <dt className="text-xs font-medium text-slate-500">Review status</dt>
            <dd className="mt-1"><StatusBadge status={job.reviewStatus} /></dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <dt className="text-xs font-medium text-slate-500">Pending review</dt>
            <dd className="mt-1 text-lg font-semibold text-amber-700">{pendingCount}</dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <dt className="text-xs font-medium text-slate-500">Approved for AI</dt>
            <dd className="mt-1 text-lg font-semibold text-emerald-700">{approvedCount}</dd>
          </div>
        </dl>

        {job.errorMessage && (
          <div className="mt-4 rounded-md border border-orange-200 bg-orange-50 p-3 text-sm text-orange-800">
            <span className="font-medium">Crawl error:</span> {job.errorMessage}
          </div>
        )}
      </div>

      {pages.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <p className="text-sm text-slate-500">
            {job.crawlStatus === "pending"
              ? "No pages yet. Use \"Start Crawl\" above to send this URL to the Firecrawl crawler."
              : job.crawlStatus === "processing"
              ? "Crawl is in progress. Use \"Check Crawl Status\" to retrieve extracted pages."
              : "No pages were extracted for this crawl job."}
          </p>
          {!crawlerConfigured && job.crawlStatus === "pending" && (
            <p className="mt-2 text-xs text-slate-400">
              FIRECRAWL_API_KEY is not set — configure it to enable real website crawling.
            </p>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="font-semibold text-slate-900">Extracted Pages ({pages.length})</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Approve pages to add them to AI knowledge sources. Reject pages that are irrelevant, inaccurate, or off-topic.
              No page is used for AI answers until explicitly approved here.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {pages.map((page) => (
              <div key={page.id} className="flex items-start gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900">
                    {page.title ?? <span className="italic text-slate-400">No title</span>}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">{page.pageUrl}</p>
                  {page.extractedTextPreview && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">{page.extractedTextPreview}</p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <StatusBadge status={page.reviewStatus} />
                  <ReviewCrawlPageButtons
                    pageId={page.id}
                    jobId={job.id}
                    reviewStatus={page.reviewStatus}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
