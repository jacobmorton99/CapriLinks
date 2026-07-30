import Link from "next/link";
import { ArrowRight, ShieldAlert } from "lucide-react";

import { StatusBadge } from "@/components/status-badge";
import type { ProfileReviewAgentRunSummary } from "@/lib/profile-review-agent/admin-queries";

function formatTimestamp(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

function highestSeverityLabel(run: ProfileReviewAgentRunSummary) {
  if (run.recommendedResult === "changes_required") return "Blocker";
  if (run.recommendedResult === "human_review") return "Warning";
  if (run.recommendedResult === "pass") return "None";
  return "—";
}

function recommendationLabel(run: ProfileReviewAgentRunSummary) {
  if (!run.recommendedResult) return "—";
  return run.recommendedResult.replaceAll("_", " ");
}

export function ProfileReviewAgentQueueTable({
  runs
}: {
  runs: ProfileReviewAgentRunSummary[];
}) {
  if (runs.length === 0) {
    return (
      <div className="py-14 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
          <ShieldAlert className="h-6 w-6 text-slate-400" aria-hidden />
        </div>
        <p className="mt-3 font-medium text-slate-600">No Profile Review Agent runs yet.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Runs appear here once shadow-mode review is enabled and a profile is submitted.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[920px] text-left text-sm" aria-label="Profile Review Agent run queue">
        <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
          <tr>
            <th scope="col" className="border-b border-slate-200 px-4 py-3 font-medium">Business / Location</th>
            <th scope="col" className="border-b border-slate-200 px-4 py-3 font-medium">Revision</th>
            <th scope="col" className="border-b border-slate-200 px-4 py-3 font-medium">Run status</th>
            <th scope="col" className="border-b border-slate-200 px-4 py-3 font-medium">Recommendation</th>
            <th scope="col" className="border-b border-slate-200 px-4 py-3 font-medium">Highest severity</th>
            <th scope="col" className="border-b border-slate-200 px-4 py-3 font-medium">Trigger</th>
            <th scope="col" className="border-b border-slate-200 px-4 py-3 font-medium">Submitted</th>
            <th scope="col" className="border-b border-slate-200 px-4 py-3 font-medium">Completed / failed</th>
            <th scope="col" className="border-b border-slate-200 px-4 py-3 font-medium">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => (
            <tr key={run.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
              <td className="px-4 py-3 align-top">
                <p className="font-medium text-slate-900">{run.businessName ?? "Unknown business"}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{run.locationName ?? "Unknown location"}</p>
                {run.isStale && (
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                    Stale — newer revision submitted
                  </span>
                )}
              </td>
              <td className="px-4 py-3 align-top text-slate-700">v{run.revisionVersion}</td>
              <td className="px-4 py-3 align-top"><StatusBadge value={run.status.replaceAll("_", " ")} /></td>
              <td className="px-4 py-3 align-top text-slate-700">{recommendationLabel(run)}</td>
              <td className="px-4 py-3 align-top text-slate-700">{highestSeverityLabel(run)}</td>
              <td className="px-4 py-3 align-top text-slate-700">{run.triggerKind}</td>
              <td className="px-4 py-3 align-top text-slate-700">{formatTimestamp(run.queuedAt)}</td>
              <td className="px-4 py-3 align-top text-slate-700">
                {formatTimestamp(run.completedAt ?? (run.failureClassification ? run.startedAt : null))}
              </td>
              <td className="px-4 py-3 align-top">
                <Link
                  href={`/admin/profile-review-agent/${run.id}`}
                  className="inline-flex items-center gap-1 text-sm font-medium text-[#9b7435] hover:text-[#7a5a29]"
                >
                  Open
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
