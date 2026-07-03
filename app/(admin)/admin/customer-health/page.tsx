import { getAdminCustomerHealth } from "@/lib/admin/queries";

function HealthBadge({ health }: { health: string | null }) {
  if (!health) return <span className="text-slate-400">No profile</span>;
  const color =
    health === "healthy"
      ? "bg-emerald-50 text-emerald-700"
      : health === "needs_review"
      ? "bg-amber-50 text-amber-700"
      : "bg-red-50 text-red-700";
  const label =
    health === "healthy" ? "Healthy" : health === "needs_review" ? "Needs review" : "Action required";
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${color}`}>
      {label}
    </span>
  );
}

export default async function AdminCustomerHealthPage() {
  const customers = await getAdminCustomerHealth();
  const live = customers.filter((c) => c.isLive);
  const actionRequired = customers.filter((c) => c.worstHealth === "action_required");
  const noProfile = customers.filter((c) => c.profileCount === 0);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">Customer Health</h1>
        <p className="mt-1 text-sm text-slate-500">
          Adoption, readiness, and risk signals across all customer organizations.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Total organizations</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">{customers.length}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Live</p>
          <p className="mt-1 text-3xl font-semibold text-emerald-600">{live.length}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Action required</p>
          <p className="mt-1 text-3xl font-semibold text-red-600">{actionRequired.length}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">No profile</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">{noProfile.length}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left">
              <th className="px-4 py-3 font-medium text-slate-600">Organization</th>
              <th className="px-4 py-3 font-medium text-slate-600">Profile health</th>
              <th className="px-4 py-3 font-medium text-slate-600">Profiles</th>
              <th className="px-4 py-3 font-medium text-slate-600">Active services</th>
              <th className="px-4 py-3 font-medium text-slate-600">Live</th>
              <th className="px-4 py-3 font-medium text-slate-600">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {customers.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No organizations found.
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                  <td className="px-4 py-3">
                    <HealthBadge health={c.worstHealth} />
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {c.profileCount > 0 ? `${c.healthyProfileCount}/${c.profileCount} healthy` : "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{c.activeServiceCount || "—"}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex h-2 w-2 rounded-full ${c.isLive ? "bg-emerald-500" : "bg-slate-300"}`}
                    />
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {c.created_at ? new Date(c.created_at).toLocaleDateString() : "—"}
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
