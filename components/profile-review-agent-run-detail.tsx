import { StatusBadge } from "@/components/status-badge";
import { ProfileReviewAgentDispositionForm } from "@/components/profile-review-agent-disposition-form";
import { ProfileReviewAgentRerunForm } from "@/components/profile-review-agent-rerun-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  ProfileReviewAgentFinding,
  ProfileReviewAgentRunDetail
} from "@/lib/profile-review-agent/admin-queries";

const SEVERITY_ORDER = ["blocker", "warning", "info"] as const;
const SEVERITY_LABEL: Record<string, string> = {
  blocker: "Blockers",
  warning: "Warnings",
  info: "Informational"
};
const TERMINAL_STATUSES = new Set(["succeeded", "failed", "cancelled"]);

function formatTimestamp(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit"
  });
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium text-slate-800 break-all">{value}</span>
    </div>
  );
}

function groupFindingsBySeverity(findings: ProfileReviewAgentFinding[]) {
  const groups = new Map<string, ProfileReviewAgentFinding[]>();
  for (const severity of SEVERITY_ORDER) groups.set(severity, []);
  for (const finding of findings) {
    const group = groups.get(finding.severity) ?? [];
    group.push(finding);
    groups.set(finding.severity, group);
  }
  return groups;
}

function EvidenceItem({ evidence }: { evidence: ProfileReviewAgentFinding["evidence"][number] }) {
  return (
    <li className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {evidence.fieldRef}
      </p>
      {evidence.kind === "missing_field" ? (
        <p className="mt-1 italic text-slate-500">Field is missing.</p>
      ) : (
        // React escapes all interpolated text by default — this excerpt is
        // rendered as inert text even if the source profile contained
        // hostile HTML/script-like content. Never replace this with
        // dangerouslySetInnerHTML.
        <p className="mt-1 text-slate-700">&ldquo;{evidence.excerpt}&rdquo;</p>
      )}
    </li>
  );
}

function DispositionHistory({
  dispositions
}: {
  dispositions: ProfileReviewAgentFinding["dispositions"];
}) {
  if (dispositions.length === 0) {
    return <p className="text-xs text-muted-foreground">No disposition recorded yet.</p>;
  }
  return (
    <ol className="space-y-2" aria-label="Disposition history (append-only)">
      {dispositions.map((disposition) => (
        <li
          key={disposition.id}
          className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium capitalize text-slate-800">
              #{disposition.sequenceNumber} · {disposition.disposition}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatTimestamp(disposition.createdAt)} · {disposition.actorPlatformRole}
            </span>
          </div>
          {disposition.note && <p className="mt-1 text-slate-700">{disposition.note}</p>}
        </li>
      ))}
    </ol>
  );
}

function FindingCard({
  runId,
  finding
}: {
  runId: string;
  finding: ProfileReviewAgentFinding;
}) {
  const latestDisposition =
    finding.dispositions.length > 0
      ? finding.dispositions[finding.dispositions.length - 1]
      : null;
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base">{finding.title}</CardTitle>
            <CardDescription className="mt-1">{finding.explanation}</CardDescription>
          </div>
          <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
            {finding.source === "deterministic" ? "Deterministic" : "Model-derived"}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="grid gap-2 sm:grid-cols-2">
          <MetaRow label="Category" value={finding.category.replaceAll("_", " ")} />
          <MetaRow label="Primary field" value={finding.primaryFieldRef} />
          {finding.relatedFieldRefs.length > 0 && (
            <MetaRow label="Related fields" value={finding.relatedFieldRefs.join(", ")} />
          )}
          <MetaRow
            label="Requires human confirmation"
            value={finding.requiresHumanConfirmation ? "Yes" : "No"}
          />
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Requested correction
          </p>
          <p className="mt-1 text-slate-700">{finding.requestedCorrection}</p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Evidence</p>
          <ul className="mt-1.5 space-y-1.5">
            {finding.evidence.map((evidence, index) => (
              <EvidenceItem key={`${finding.id}-${index}`} evidence={evidence} />
            ))}
          </ul>
        </div>

        <div className="border-t border-slate-100 pt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Disposition history
          </p>
          <div className="mt-1.5">
            <DispositionHistory dispositions={finding.dispositions} />
          </div>
        </div>

        <div className="border-t border-slate-100 pt-3">
          <ProfileReviewAgentDispositionForm
            runId={runId}
            findingId={finding.id}
            latestDispositionId={latestDisposition?.id ?? null}
          />
        </div>
      </CardContent>
    </Card>
  );
}

function FailureCard({ detail }: { detail: ProfileReviewAgentRunDetail }) {
  const { run, details, failures } = detail;
  if (run.status !== "failed" && run.status !== "cancelled") return null;
  const latestFailure = failures[failures.length - 1] ?? null;
  return (
    <Card className="border-red-200 bg-red-50">
      <CardHeader className="pb-3">
        <CardTitle className="text-red-900">
          {run.status === "cancelled" ? "Run cancelled" : "Run failed"}
        </CardTitle>
        <CardDescription className="text-red-800">
          {run.failureClassification
            ? run.failureClassification.replaceAll("_", " ")
            : "No classification recorded."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-red-900">
        {run.providerHttpStatus && <MetaRow label="Provider HTTP status" value={String(run.providerHttpStatus)} />}
        {latestFailure ? (
          <>
            <MetaRow label="Safe summary" value={latestFailure.safeSummary} />
            {Object.entries(latestFailure.safeDetail ?? {}).map(([key, value]) => (
              <MetaRow key={key} label={key.replaceAll("_", " ")} value={String(value)} />
            ))}
          </>
        ) : (
          details?.safeFailureDetail &&
          Object.entries(details.safeFailureDetail).map(([key, value]) => (
            <MetaRow key={`detail-${key}`} label={key.replaceAll("_", " ")} value={String(value)} />
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function ProfileReviewAgentRunDetailView({ detail }: { detail: ProfileReviewAgentRunDetail }) {
  const { run, details, findings } = detail;
  const grouped = groupFindingsBySeverity(findings);
  const isTerminal = TERMINAL_STATUSES.has(run.status);

  return (
    <div className="space-y-6">
      {run.isStale && (
        <Card className="border-amber-300 bg-amber-50">
          <CardHeader className="pb-3">
            <CardTitle className="text-amber-900">Stale run</CardTitle>
            <CardDescription className="text-amber-800">
              A newer profile revision has been submitted since this run started. This
              result reflects an earlier revision and must not be treated as the current
              review — open the latest run for this business instead.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <FailureCard detail={detail} />

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {SEVERITY_ORDER.map((severity) => {
            const items = grouped.get(severity) ?? [];
            if (items.length === 0) return null;
            return (
              <div key={severity} className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                  {SEVERITY_LABEL[severity]} ({items.length})
                </h2>
                {items.map((finding) => (
                  <FindingCard key={finding.id} runId={run.id} finding={finding} />
                ))}
              </div>
            );
          })}
          {findings.length === 0 && (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No findings were recorded for this run.
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-4 xl:sticky xl:top-7 xl:h-fit">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Run lifecycle</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Status</span>
                <StatusBadge value={run.status.replaceAll("_", " ")} />
              </div>
              <MetaRow label="Recommendation" value={run.recommendedResult?.replaceAll("_", " ") ?? "—"} />
              <MetaRow label="Trigger" value={run.triggerKind} />
              <MetaRow label="Queued" value={formatTimestamp(run.queuedAt)} />
              <MetaRow label="Started" value={formatTimestamp(run.startedAt)} />
              <MetaRow label="Completed" value={formatTimestamp(run.completedAt)} />
              {run.retryOfRunId && <MetaRow label="Retry of run" value={run.retryOfRunId} />}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Technical details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <MetaRow label="Prompt version" value={run.promptVersion} />
              <MetaRow label="Input schema" value={run.inputSchemaVersion} />
              <MetaRow label="Output schema" value={run.outputSchemaVersion} />
              <MetaRow label="Rules version" value={run.rulesVersion} />
              <MetaRow label="Requested model" value={run.requestedModel} />
              <MetaRow label="Actual model" value={run.actualModel ?? "—"} />
              <MetaRow label="Input snapshot hash" value={run.inputSnapshotSha256.slice(0, 16) + "…"} />
            </CardContent>
          </Card>

          {details?.assessmentSummary && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">Assessment summary</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-slate-700">
                {details.assessmentSummary}
              </CardContent>
            </Card>
          )}

          {isTerminal && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">Manual rerun</CardTitle>
              </CardHeader>
              <CardContent>
                <ProfileReviewAgentRerunForm runId={run.id} />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
