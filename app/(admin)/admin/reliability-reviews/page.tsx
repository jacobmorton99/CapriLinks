import { getAdminReliabilityEvents } from "@/lib/admin/queries";
import { ReliabilityEventStatusForm } from "@/components/admin-mutation-forms";

function titleCase(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function SeverityBadge({ severity }: { severity: string | null }) {
  if (!severity) return <span className="text-slate-400">—</span>;
  const color =
    severity === "critical"
      ? "bg-red-100 text-red-800"
      : severity === "high"
      ? "bg-red-50 text-red-700"
      : severity === "medium"
      ? "bg-amber-50 text-amber-700"
      : severity === "low"
      ? "bg-yellow-50 text-yellow-700"
      : "bg-slate-100 text-slate-600";
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${color}`}>
      {titleCase(severity)}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const color =
    status === "resolved"
      ? "bg-emerald-50 text-emerald-700"
      : status === "mitigated"
      ? "bg-blue-50 text-blue-700"
      : status === "investigating"
      ? "bg-amber-50 text-amber-700"
      : "bg-red-50 text-red-700";
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${color}`}>
      {titleCase(status)}
    </span>
  );
}

export default async function AdminReliabilityReviewsPage() {
  const events = await getAdminReliabilityEvents();
  const open = events.filter((e) => ["open", "investigating"].includes(e.status ?? ""));

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">Reliability Reviews</h1>
        <p className="mt-1 text-sm text-slate-500">Quality events requiring supervisory attention before resolution.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Total</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">{events.length}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Open / investigating</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">{open.length}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">High / critical</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">
            {events.filter((e) => ["high", "critical"].includes(e.severity ?? "")).length}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Resolved</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">
            {events.filter((e) => e.status === "resolved").length}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {events.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500 shadow-sm">
            No reliability events found.
          </div>
        ) : (
          events.map((ev) => (
            <div
              key={ev.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-5">
                <div>
                  <p className="font-medium text-slate-900">{ev.summary}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {titleCase(ev.event_type ?? "")}
                    {ev.organizationName ? ` · ${ev.organizationName}` : ""}
                    {ev.locationName ? ` · ${ev.locationName}` : ""}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    Detected {ev.detected_at ? new Date(ev.detected_at).toLocaleString() : "—"}
                    {ev.resolved_at
                      ? ` · Resolved ${new Date(ev.resolved_at).toLocaleString()}`
                      : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <StatusBadge status={ev.status ?? ""} />
                  <SeverityBadge severity={ev.severity} />
                </div>
              </div>
              <div className="p-5">
                <ReliabilityEventStatusForm
                  eventId={ev.id}
                  currentStatus={ev.status ?? "open"}
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
