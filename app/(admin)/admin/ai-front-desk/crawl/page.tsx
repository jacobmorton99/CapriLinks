import Link from "next/link";

import { getAdminCrawlJobs } from "@/lib/admin/ai-front-desk-crawl-queries";

function statusColor(status: string) {
  if (status === "completed") return "text-emerald-700 bg-emerald-50 border-emerald-200";
  if (status === "processing") return "text-blue-700 bg-blue-50 border-blue-200";
  if (status === "pending") return "text-slate-600 bg-slate-50 border-slate-200";
  if (status === "rejected") return "text-red-700 bg-red-50 border-red-200";
  if (status === "failed") return "text-orange-700 bg-orange-50 border-orange-200";
  if (status === "approved") return "text-emerald-700 bg-emerald-50 border-emerald-200";
  if (status === "needs_review") return "text-amber-700 bg-amber-50 border-amber-200";
  return "text-slate-500 bg-slate-50 border-slate-200";
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${statusColor(status)}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

export default async function AdminCrawlJobsPage() {
  const jobs = await getAdminCrawlJobs();
  const pendingCount = jobs.filter((j) => j.crawlStatus === "pending").length;
  const needsReviewCount = jobs.filter((j) => j.reviewStatus === "needs_review" && j.pendingReviewCount > 0).length;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Website Crawl Jobs</h1>
            <p className="mt-1 text-sm text-slate-500">
              Customer-submitted website URLs awaiting crawl, review, and approval into AI knowledge sources.
              No page content becomes AI-ready until explicitly approved below.
            </p>
          </div>
          <Link
            href="/admin/ai-front-desk"
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            ← AI Front Desk
          </Link>
        </div>
        <div className="mt-4 flex gap-4 text-sm">
          <span className="text-slate-600">
            <span className="font-semibold text-slate-900">{jobs.length}</span> total jobs
          </span>
          <span className="text-slate-600">
            <span className="font-semibold text-amber-700">{pendingCount}</span> awaiting crawl
          </span>
          <span className="text-slate-600">
            <span className="font-semibold text-amber-700">{needsReviewCount}</span> with pages needing review
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left">
              <th className="px-4 py-3 font-medium text-slate-600">Location / Org</th>
              <th className="px-4 py-3 font-medium text-slate-600">Website URL</th>
              <th className="px-4 py-3 font-medium text-slate-600">Crawl</th>
              <th className="px-4 py-3 font-medium text-slate-600">Review</th>
              <th className="px-4 py-3 font-medium text-slate-600">Pages</th>
              <th className="px-4 py-3 font-medium text-slate-600">Submitted</th>
              <th className="px-4 py-3 font-medium text-slate-600">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {jobs.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No website crawl jobs submitted yet.
                </td>
              </tr>
            ) : (
              jobs.map((job) => (
                <tr key={job.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{job.locationName}</p>
                    <p className="text-slate-500">{job.organizationName}</p>
                  </td>
                  <td className="max-w-[200px] px-4 py-3">
                    <span className="block truncate text-slate-700" title={job.websiteUrl}>
                      {job.websiteUrl}
                    </span>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={job.crawlStatus} /></td>
                  <td className="px-4 py-3"><StatusBadge status={job.reviewStatus} /></td>
                  <td className="px-4 py-3">
                    <span className="text-slate-700">{job.pageCount} total</span>
                    {job.pendingReviewCount > 0 && (
                      <span className="ml-1 text-amber-700">({job.pendingReviewCount} pending)</span>
                    )}
                    {job.approvedCount > 0 && (
                      <span className="ml-1 text-emerald-700">({job.approvedCount} approved)</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {new Date(job.submittedAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/ai-front-desk/crawl/${job.id}`}
                      className="text-xs font-medium text-cyan-700 hover:underline"
                    >
                      Review pages →
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-slate-900">Review-Before-Use Rules</h2>
        <ol className="mt-4 space-y-2 text-sm text-slate-700">
          <li><span className="font-medium">1. No auto-approval:</span> extracted website pages are never automatically approved for AI use, regardless of content quality or crawl status.</li>
          <li><span className="font-medium">2. Explicit approval only:</span> platform admin, operations, or support must approve each page individually before it becomes an AI knowledge source.</li>
          <li><span className="font-medium">3. Business AI Profile takes priority:</span> approved profile content always outranks website knowledge in conflict resolution (priority 10 vs 30).</li>
          <li><span className="font-medium">4. Rejection propagates:</span> rejecting a job rejects all unreviewed pages; rejecting a page removes it from AI knowledge sources if it was previously approved.</li>
        </ol>
      </div>
    </div>
  );
}
