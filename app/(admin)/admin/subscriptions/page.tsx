import { getAdminSubscriptions } from "@/lib/admin/queries";

function titleCase(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default async function AdminSubscriptionsPage() {
  const subs = await getAdminSubscriptions();

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">Subscriptions</h1>
        <p className="mt-1 text-sm text-slate-500">Plan, billing status, and entitlement visibility across all accounts.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Total</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">{subs.length}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Active</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">
            {subs.filter((s) => s.status === "active").length}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Trialing</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">
            {subs.filter((s) => s.status === "trialing").length}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Canceled / past due</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">
            {subs.filter((s) => ["canceled", "past_due"].includes(s.status ?? "")).length}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left">
              <th className="px-4 py-3 font-medium text-slate-600">Organization</th>
              <th className="px-4 py-3 font-medium text-slate-600">Location</th>
              <th className="px-4 py-3 font-medium text-slate-600">Plan</th>
              <th className="px-4 py-3 font-medium text-slate-600">Scope</th>
              <th className="px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="px-4 py-3 font-medium text-slate-600">Period end</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {subs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No subscriptions found.
                </td>
              </tr>
            ) : (
              subs.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{s.organizationName}</td>
                  <td className="px-4 py-3 text-slate-500">{s.locationName ?? "—"}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center rounded-md bg-cyan-50 px-2 py-0.5 text-xs font-medium text-cyan-700">
                      {titleCase(s.plan_code ?? "")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{titleCase(s.scope ?? "")}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                        s.status === "active"
                          ? "bg-emerald-50 text-emerald-700"
                          : s.status === "trialing"
                          ? "bg-blue-50 text-blue-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {titleCase(s.status ?? "")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {s.current_period_end ? new Date(s.current_period_end).toLocaleDateString() : "—"}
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
