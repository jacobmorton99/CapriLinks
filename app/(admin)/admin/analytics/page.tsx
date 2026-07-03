import { getAdminAnalytics } from "@/lib/admin/queries";

export default async function AdminAnalyticsPage() {
  const metrics = await getAdminAnalytics();

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">Analytics</h1>
        <p className="mt-1 text-sm text-slate-500">
          Business outcome metrics across conversations, leads, tasks, and profile health.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {metrics.map((m) => (
          <div key={m.label} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">{m.label}</p>
            <p className="mt-1 text-3xl font-semibold text-slate-900">{m.value}</p>
            <p className="mt-1 text-xs text-slate-400">{m.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
