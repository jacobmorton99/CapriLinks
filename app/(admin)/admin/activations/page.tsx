import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";

import { ActivateRowButton } from "@/components/activate-row-button";
import { PageHeading } from "@/components/page-heading";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { getAdminActivations } from "@/lib/admin/queries";

function titleCase(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function ReviewSignal({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-semibold ${
      ok ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
    }`}>
      {ok ? (
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
      ) : (
        <Circle className="h-3.5 w-3.5" aria-hidden />
      )}
      {label}
    </span>
  );
}

export default async function AdminActivationsPage() {
  const activations = await getAdminActivations();

  const liveCount   = activations.filter((a) => a.status === "live").length;
  const reviewCount = activations.filter((a) =>
    a.status === "needs_review" ||
    (a.status === "activation_pending" && !a.readyToActivate) ||
    (a.status === "live" && (!a.phoneConfigurationReady || !a.verificationReady))
  ).length;
  const failedCount = activations.filter((a) => ["activation_failed", "failed"].includes(a.status ?? "")).length;
  const readyCount  = activations.filter((a) => a.readyToActivate).length;

  return (
    <div className="page-shell">
      <PageHeading
        title="Activations"
        description="Managed activation queue. Verify payment, the exact approved profile, routing evidence, customer authorization, and compliance before go-live."
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Total</p>
            <p className="mt-1 text-3xl font-semibold text-slate-900">{activations.length}</p>
          </CardContent>
        </Card>
        <Card className="border-t-2 border-t-emerald-400">
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Live</p>
            <p className="mt-1 text-3xl font-semibold text-emerald-600">{liveCount}</p>
          </CardContent>
        </Card>
        <Card className={readyCount > 0 ? "border-t-2 border-t-emerald-400" : ""}>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Ready to activate</p>
            <p className={`mt-1 text-3xl font-semibold ${readyCount > 0 ? "text-emerald-600" : "text-slate-900"}`}>
              {readyCount}
            </p>
          </CardContent>
        </Card>
        <Card className="border-t-2 border-t-amber-400">
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Needs review</p>
            <p className="mt-1 text-3xl font-semibold text-amber-600">{reviewCount + failedCount}</p>
          </CardContent>
        </Card>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.08),0_1px_3px_rgba(15,23,42,0.05)]">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[1120px]">
            <thead>
              <tr>
                <th>Organization</th>
                <th>Location</th>
                <th>Status</th>
                <th>Plan</th>
                <th>Payment</th>
                <th>Essentials</th>
                <th>Forwarding</th>
                <th>Test</th>
                <th>Customer approval</th>
                <th>Profile</th>
                <th>Go-live</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {activations.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-slate-500">
                    No activations found.
                  </td>
                </tr>
              ) : (
                activations.map((a) => {
                  const paymentOk = a.paymentReady;
                  const essentialsOk = a.profileApproved;
                  const forwardingOk = a.phoneConfigurationReady;
                  const testOk = a.verificationReady;
                  return (
                    <tr key={a.id}>
                      <td className="font-medium text-slate-900">{a.organizationName}</td>
                      <td className="text-slate-500">{a.locationName}</td>
                      <td><StatusBadge value={titleCase(a.status ?? "unknown")} /></td>
                      <td className="capitalize text-slate-500">
                        {a.planCode ? a.planCode.replace(/_/g, " ") : "-"}
                      </td>
                      <td><ReviewSignal ok={paymentOk} label={a.billingStatus ? titleCase(a.billingStatus) : "Missing"} /></td>
                      <td><ReviewSignal ok={essentialsOk} label={a.profileApproved ? "Approved" : a.profileStrength != null ? `${a.profileStrength}%` : "Missing"} /></td>
                      <td><ReviewSignal ok={forwardingOk} label={forwardingOk ? a.endpointAddress ?? "Configured" : "Not verified"} /></td>
                      <td><ReviewSignal ok={testOk} label={`${a.verifiedScenarioCount}/${a.requiredScenarioCount} required`} /></td>
                      <td><ReviewSignal ok={a.customerApproved} label={a.customerApproved ? "Approved" : "Required"} /></td>
                      <td className="text-slate-700">{a.profileStrength != null ? `${a.profileStrength}%` : "-"}</td>
                      <td className="text-slate-500">
                        {a.go_live_at ? new Date(a.go_live_at).toLocaleDateString() : "-"}
                      </td>
                      <td>
                        {a.readyToActivate && a.profileId ? (
                          <div className="flex flex-col gap-1.5">
                            <ActivateRowButton profileId={a.profileId} />
                            {a.profileRevisionId && (
                              <Link
                                href={`/admin/business-profiles/${a.profileRevisionId}`}
                                className="text-xs text-slate-500 hover:underline"
                              >
                                View review
                              </Link>
                            )}
                          </div>
                        ) : a.profileRevisionId ? (
                          <Link
                            href={`/admin/business-profiles/${a.profileRevisionId}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-cyan-700 hover:underline"
                          >
                            Review setup
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                          </Link>
                        ) : (
                          <span className="text-xs text-slate-400">No profile</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
