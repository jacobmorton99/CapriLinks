"use client";

import { useActionState } from "react";

import {
  reviewCrawlPageAction,
  crawlReviewActionInitialState,
  rejectCrawlJobAction,
  rejectJobActionInitialState,
  processCrawlJobAction,
  processCrawlInitialState,
  fetchCrawlResultsAction,
  fetchResultsInitialState
} from "@/app/actions/admin-ai-front-desk-crawl";

export function ReviewCrawlPageButtons({
  pageId,
  jobId,
  reviewStatus
}: {
  pageId: string;
  jobId: string;
  reviewStatus: string;
}) {
  const [state, action, pending] = useActionState(reviewCrawlPageAction, crawlReviewActionInitialState);
  return (
    <form action={action} className="space-y-1">
      <input type="hidden" name="page_id" value={pageId} />
      <input type="hidden" name="job_id" value={jobId} />
      <div className="flex items-center gap-2">
        <button
          type="submit"
          name="review_action"
          value="approve"
          disabled={pending || reviewStatus === "approved"}
          className="rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-40"
        >
          {pending ? "..." : "Approve"}
        </button>
        <button
          type="submit"
          name="review_action"
          value="reject"
          disabled={pending || reviewStatus === "rejected"}
          className="rounded-md border border-red-300 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-40"
        >
          {pending ? "..." : "Reject"}
        </button>
      </div>
      {state.message && (
        <p className={`text-xs ${state.error ? "text-red-600" : "text-emerald-600"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}

export function RejectCrawlJobButton({ jobId }: { jobId: string }) {
  const [state, action, pending] = useActionState(rejectCrawlJobAction, rejectJobActionInitialState);
  return (
    <form action={action} className="flex flex-col items-start gap-1">
      <input type="hidden" name="job_id" value={jobId} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-40"
      >
        {pending ? "Rejecting..." : "Reject entire job"}
      </button>
      {state.message && (
        <span className={`text-xs ${state.error ? "text-red-600" : "text-emerald-600"}`}>
          {state.message}
        </span>
      )}
    </form>
  );
}

export function ProcessCrawlButton({ jobId }: { jobId: string }) {
  const [state, action, pending] = useActionState(processCrawlJobAction, processCrawlInitialState);
  return (
    <form action={action} className="flex flex-col items-start gap-1">
      <input type="hidden" name="job_id" value={jobId} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border border-cyan-300 bg-cyan-50 px-3 py-1.5 text-xs font-medium text-cyan-700 hover:bg-cyan-100 disabled:opacity-40"
      >
        {pending ? "Starting..." : "Start Crawl"}
      </button>
      {state.message && (
        <span className={`text-xs ${state.error ? "text-red-600" : "text-cyan-700"}`}>
          {state.message}
        </span>
      )}
    </form>
  );
}

export function FetchResultsButton({ jobId }: { jobId: string }) {
  const [state, action, pending] = useActionState(fetchCrawlResultsAction, fetchResultsInitialState);
  return (
    <form action={action} className="flex flex-col items-start gap-1">
      <input type="hidden" name="job_id" value={jobId} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
      >
        {pending ? "Checking..." : "Check Crawl Status"}
      </button>
      {state.message && (
        <span className={`text-xs ${state.error ? "text-red-600" : "text-slate-600"}`}>
          {state.message}
        </span>
      )}
    </form>
  );
}

export function WebsiteCrawlSubmitForm() {
  return null; // placeholder; actual form is in ai-front-desk-website-panel.tsx
}
