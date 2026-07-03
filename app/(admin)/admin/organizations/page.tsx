import { PageHeading } from "@/components/page-heading";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { getAdminOrganizations } from "@/lib/admin/queries";

function titleCase(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default async function AdminOrganizationsPage() {
  const orgs = await getAdminOrganizations();

  const activeCount    = orgs.filter((o) => o.subscription && ["active", "trialing"].includes(o.subscription.status)).length;
  const noSubCount     = orgs.filter((o) => !o.subscription).length;
  const totalLocations = orgs.reduce((acc, o) => acc + o.locationCount, 0);

  return (
    <div className="page-shell">
      <PageHeading
        title="Organizations"
        description="Companies using the platform — plan, location counts, and subscription status."
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Total orgs</p>
            <p className="mt-1 text-3xl font-semibold text-slate-900">{orgs.length}</p>
          </CardContent>
        </Card>
        <Card className="border-t-2 border-t-emerald-400">
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Active subscriptions</p>
            <p className="mt-1 text-3xl font-semibold text-emerald-600">{activeCount}</p>
          </CardContent>
        </Card>
        <Card className="border-t-2 border-t-slate-300">
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">No subscription</p>
            <p className="mt-1 text-3xl font-semibold text-slate-600">{noSubCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Total locations</p>
            <p className="mt-1 text-3xl font-semibold text-slate-900">{totalLocations}</p>
          </CardContent>
        </Card>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.08),0_1px_3px_rgba(15,23,42,0.05)]">
        <table className="data-table">
          <thead>
            <tr>
              <th>Organization</th>
              <th>Website</th>
              <th>Plan</th>
              <th>Locations</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {orgs.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-slate-500">
                  No organizations found.
                </td>
              </tr>
            ) : (
              orgs.map((org) => (
                <tr key={org.id}>
                  <td className="font-medium text-slate-900">{org.name}</td>
                  <td className="text-slate-500">{org.website_url ?? "—"}</td>
                  <td>
                    {org.subscription ? (
                      <StatusBadge
                        value={`${titleCase(org.subscription.plan_code)} · ${titleCase(org.subscription.status)}`}
                      />
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="text-slate-700">{org.locationCount}</td>
                  <td className="text-slate-500">
                    {org.created_at ? new Date(org.created_at).toLocaleDateString() : "—"}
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
