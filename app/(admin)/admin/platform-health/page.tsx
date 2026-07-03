import { getAdminPlatformHealth } from "@/lib/admin/queries";

function titleCase(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default async function AdminPlatformHealthPage() {
  const health = await getAdminPlatformHealth();
  const endpointPct =
    health.endpoints.total > 0
      ? Math.round((health.endpoints.active / health.endpoints.total) * 100)
      : 0;

  const signals = [
    {
      area: "Communication Endpoints",
      status: endpointPct >= 90 ? "Healthy" : endpointPct >= 70 ? "Degraded" : "Critical",
      detail: `${health.endpoints.active} of ${health.endpoints.total} active (${endpointPct}%)`,
      ok: endpointPct >= 90
    },
    {
      area: "Activations In Progress",
      status: health.activations.inProgress > 0 ? "Active" : "Idle",
      detail: `${health.activations.inProgress} queued · ${health.activations.live} live`,
      ok: true
    },
    {
      area: "Open Reliability Events",
      status: health.reliability.highSeverity > 0 ? "Critical" : health.reliability.open > 0 ? "Warning" : "Clear",
      detail: `${health.reliability.open} open · ${health.reliability.highSeverity} high/critical`,
      ok: health.reliability.open === 0
    },
    {
      area: "Outbox Failed Messages",
      status: health.outboxFailed > 0 ? "Warning" : "Clear",
      detail: `${health.outboxFailed} failed or dead-letter`,
      ok: health.outboxFailed === 0
    }
  ];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">Platform Health</h1>
        <p className="mt-1 text-sm text-slate-500">Internal service health signals in operational language.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Endpoints active</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">
            {health.endpoints.active}/{health.endpoints.total}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Live activations</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">{health.activations.live}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Open events</p>
          <p className={`mt-1 text-3xl font-semibold ${health.reliability.open > 0 ? "text-amber-600" : "text-slate-900"}`}>
            {health.reliability.open}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Outbox failed</p>
          <p className={`mt-1 text-3xl font-semibold ${health.outboxFailed > 0 ? "text-red-600" : "text-slate-900"}`}>
            {health.outboxFailed}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left">
              <th className="px-4 py-3 font-medium text-slate-600">Area</th>
              <th className="px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="px-4 py-3 font-medium text-slate-600">Detail</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {signals.map((s) => (
              <tr key={s.area} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-900">{s.area}</td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                      s.ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {s.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-500">{s.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {health.recentOpenEvents.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="font-semibold text-slate-900">Recent Open Events</h2>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left">
                <th className="px-4 py-3 font-medium text-slate-600">Summary</th>
                <th className="px-4 py-3 font-medium text-slate-600">Severity</th>
                <th className="px-4 py-3 font-medium text-slate-600">Status</th>
                <th className="px-4 py-3 font-medium text-slate-600">Detected</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {health.recentOpenEvents.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-900">{ev.summary}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                      {titleCase(ev.severity ?? "")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{titleCase(ev.status ?? "")}</td>
                  <td className="px-4 py-3 text-slate-500">
                    {ev.detected_at ? new Date(ev.detected_at).toLocaleString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
