import { getAdminLocations } from "@/lib/admin/queries";

function titleCase(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function HealthBadge({ health }: { health: string | null | undefined }) {
  if (!health) return <span className="text-slate-400">—</span>;
  const color =
    health === "healthy"
      ? "bg-emerald-50 text-emerald-700"
      : health === "needs_review"
      ? "bg-amber-50 text-amber-700"
      : "bg-red-50 text-red-700";
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${color}`}>
      {titleCase(health)}
    </span>
  );
}

export default async function AdminLocationsPage() {
  const locations = await getAdminLocations();

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">Locations</h1>
        <p className="mt-1 text-sm text-slate-500">All provisioned locations with activation and profile health status.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Total locations</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">{locations.length}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Active</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">
            {locations.filter((l) => l.is_active).length}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Live</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">
            {locations.filter((l) => l.activationStatus === "live").length}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Profile action required</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">
            {locations.filter((l) => l.profile?.profile_health === "action_required").length}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left">
              <th className="px-4 py-3 font-medium text-slate-600">Location</th>
              <th className="px-4 py-3 font-medium text-slate-600">Organization</th>
              <th className="px-4 py-3 font-medium text-slate-600">Timezone</th>
              <th className="px-4 py-3 font-medium text-slate-600">Activation</th>
              <th className="px-4 py-3 font-medium text-slate-600">Profile health</th>
              <th className="px-4 py-3 font-medium text-slate-600">Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {locations.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No locations found.
                </td>
              </tr>
            ) : (
              locations.map((loc) => (
                <tr key={loc.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{loc.name}</td>
                  <td className="px-4 py-3 text-slate-500">{loc.organizationName}</td>
                  <td className="px-4 py-3 text-slate-500">{loc.timezone ?? "—"}</td>
                  <td className="px-4 py-3">
                    {loc.activationStatus ? (
                      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {titleCase(loc.activationStatus)}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <HealthBadge health={loc.profile?.profile_health} />
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex h-2 w-2 rounded-full ${loc.is_active ? "bg-emerald-500" : "bg-slate-300"}`}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
