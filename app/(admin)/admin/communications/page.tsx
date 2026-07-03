import Link from "next/link";

import { ProvisionEndpointForm, EndpointStatusForm } from "@/components/admin-communication-forms";
import { PageHeading } from "@/components/page-heading";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAdminCommunicationLocations } from "@/lib/admin/communication-queries";
import { getCommunicationReadinessOverview, getProvisioningCandidates } from "@/lib/admin/communication-provisioning-queries";
import { getSmsOutboundMode } from "@/lib/communications/outbound-policy.mjs";
import type { LocationReadiness, EndpointMode } from "@/lib/communications/readiness-policy.mjs";

const READINESS_LABELS: Record<LocationReadiness, string> = {
  not_ready: "Not ready",
  ready_for_internal_test: "Ready for internal test",
  ready_for_live_provider: "Ready for live provider"
};

const READINESS_COLORS: Record<LocationReadiness, string> = {
  not_ready: "bg-slate-100 text-slate-500",
  ready_for_internal_test: "bg-blue-50 text-blue-700",
  ready_for_live_provider: "bg-emerald-50 text-emerald-700"
};

const MODE_LABELS: Record<EndpointMode, string> = {
  manual: "Manual / Noop",
  test_internal: "Test / Internal",
  live_ready: "Live-ready",
  provisioning: "Provisioning"
};

function ReadinessBadge({ value }: { value: LocationReadiness }) {
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${READINESS_COLORS[value]}`}>
      {READINESS_LABELS[value]}
    </span>
  );
}

function EndpointStatusBadge({ status }: { status: string }) {
  const color =
    status === "active"
      ? "bg-emerald-50 text-emerald-700"
      : status === "paused"
      ? "bg-amber-50 text-amber-700"
      : "bg-slate-100 text-slate-500";
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${color}`}>
      {status}
    </span>
  );
}

function ServiceStatusBadge({ status }: { status: string | null }) {
  if (!status) return <span className="text-xs text-slate-400">not provisioned</span>;
  const color =
    status === "active"
      ? "bg-emerald-50 text-emerald-700"
      : status === "setup"
      ? "bg-blue-50 text-blue-700"
      : "bg-slate-100 text-slate-500";
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${color}`}>
      {status}
    </span>
  );
}

export default async function AdminCommunicationsPage() {
  const [locations, outboundMode, readinessOverview, provisioningCandidates] = await Promise.all([
    getAdminCommunicationLocations(),
    Promise.resolve(getSmsOutboundMode()),
    getCommunicationReadinessOverview(),
    getProvisioningCandidates()
  ]);

  const pilotReadyCount = locations.filter((l) => l.pilotReady).length;
  const activeCount     = locations.filter((l) => l.endpointStatus === "active").length;
  const totalDeadLetter = locations.reduce((sum, l) => sum + l.deadLetterCount, 0);

  return (
    <div className="page-shell">
      {/* Page heading + outbound mode pill */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeading
          title="Communications"
          description="SMS endpoint status, conversation activity, and pilot readiness across all customer locations."
        />
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
          outboundMode === "production"
            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
            : outboundMode === "disabled"
            ? "border-slate-200 bg-slate-100 text-slate-500"
            : "border-blue-200 bg-blue-50 text-blue-700"
        }`}>
          <span className={`h-1.5 w-1.5 rounded-full ${
            outboundMode === "production" ? "bg-emerald-500"
            : outboundMode === "disabled" ? "bg-slate-400"
            : "bg-blue-500"
          }`} aria-hidden />
          Outbound mode: {outboundMode}
        </span>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Total endpoints</p>
            <p className="mt-1 text-3xl font-semibold text-slate-900">{locations.length}</p>
          </CardContent>
        </Card>
        <Card className="border-t-2 border-t-emerald-400">
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Active endpoints</p>
            <p className="mt-1 text-3xl font-semibold text-emerald-600">{activeCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Pilot-ready locations</p>
            <p className="mt-1 text-3xl font-semibold text-slate-900">{pilotReadyCount}</p>
          </CardContent>
        </Card>
        <Card className={totalDeadLetter > 0 ? "border-t-2 border-t-red-400" : ""}>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Dead-letter / failed</p>
            <p className={`mt-1 text-3xl font-semibold ${totalDeadLetter > 0 ? "text-red-600" : "text-slate-900"}`}>
              {totalDeadLetter}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* SMS Endpoints by Location */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.08),0_1px_3px_rgba(15,23,42,0.05)]">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">SMS Endpoints by Location</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Pilot ready = endpoint active + Communication Hub service active.
          </p>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Location</th>
              <th>Organization</th>
              <th>Endpoint</th>
              <th>Service</th>
              <th>Conv. (7d / total)</th>
              <th>Dead-letter</th>
              <th>Pilot ready</th>
            </tr>
          </thead>
          <tbody>
            {locations.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-500">
                  No SMS endpoints provisioned. Provision a communication endpoint for a location to begin pilot setup.
                </td>
              </tr>
            ) : (
              locations.map((loc) => (
                <tr key={`${loc.locationId}-${loc.providerKey}`}>
                  <td className="font-medium text-slate-900">{loc.locationName}</td>
                  <td className="text-slate-500">{loc.organizationName}</td>
                  <td>
                    <div className="flex flex-col gap-1">
                      <EndpointStatusBadge status={loc.endpointStatus} />
                      <span className="text-xs text-slate-400">{loc.providerKey} / {loc.endpointChannel}</span>
                    </div>
                  </td>
                  <td><ServiceStatusBadge status={loc.serviceStatus} /></td>
                  <td className="text-slate-500">{loc.recentConversations} / {loc.totalConversations}</td>
                  <td>
                    {loc.deadLetterCount > 0 ? (
                      <span className="font-medium text-red-600">{loc.deadLetterCount}</span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td>
                    {loc.pilotReady ? (
                      <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        Ready
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
                        Not ready
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Communication Hub Readiness */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.08),0_1px_3px_rgba(15,23,42,0.05)]">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Communication Hub Readiness</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Every entitled location (active Communication Hub service), regardless of whether an endpoint has been provisioned yet.
          </p>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Location</th>
              <th>Organization</th>
              <th>Endpoint mode</th>
              <th>Readiness</th>
              <th>Manage</th>
            </tr>
          </thead>
          <tbody>
            {readinessOverview.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-slate-500">
                  No locations have an active Communication Hub service yet.
                </td>
              </tr>
            ) : (
              readinessOverview.map((item) => (
                <tr key={item.locationId}>
                  <td className="font-medium text-slate-900">
                    <Link className="hover:underline" href={`/admin/communications/${item.locationId}`}>
                      {item.locationName}
                    </Link>
                  </td>
                  <td className="text-slate-500">{item.organizationName}</td>
                  <td className="text-slate-500">
                    {item.endpoint ? MODE_LABELS[item.endpoint.mode ?? "provisioning"] : "Not provisioned"}
                  </td>
                  <td><ReadinessBadge value={item.readiness} /></td>
                  <td>
                    {item.endpoint ? (
                      <EndpointStatusForm endpointId={item.endpoint.id} currentStatus={item.endpoint.status} />
                    ) : (
                      <span className="text-xs text-slate-400">Provision below</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Provision endpoint */}
      <Card>
        <CardHeader>
          <CardTitle>Provision a Communication Endpoint</CardTitle>
          <CardDescription>
            Creates a provider-neutral SMS endpoint for an entitled location. Manual and Test/Internal modes never enable live outbound SMS.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProvisionEndpointForm candidates={provisioningCandidates} />
        </CardContent>
      </Card>

      {/* Pre-pilot checklist */}
      <Card>
        <CardHeader>
          <CardTitle>Pre-pilot Checklist</CardTitle>
          <CardDescription>Steps to make a location pilot-ready for Communication Hub.</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="space-y-2 text-sm text-slate-700">
            <li><span className="font-medium">1. Subscription:</span> Customer must have an active subscription with Communication Hub entitlement.</li>
            <li><span className="font-medium">2. Activated service:</span> Approve activation — this creates the <code className="rounded bg-slate-100 px-1">communication_hub</code> activated_service record.</li>
            <li><span className="font-medium">3. SMS endpoint:</span> Provision a <code className="rounded bg-slate-100 px-1">communication_endpoints</code> row for the location (<code className="rounded bg-slate-100 px-1">status=active</code>, <code className="rounded bg-slate-100 px-1">provider_key=twilio</code>).</li>
            <li><span className="font-medium">4. Test mode:</span> Set <code className="rounded bg-slate-100 px-1">COMMUNICATION_SMS_OUTBOUND_MODE=test_allowlist</code> and add test phone numbers to <code className="rounded bg-slate-100 px-1">COMMUNICATION_SMS_TEST_ALLOWLIST</code>.</li>
            <li><span className="font-medium">5. Twilio credentials:</span> Configure <code className="rounded bg-slate-100 px-1">TWILIO_ACCOUNT_SID</code>, <code className="rounded bg-slate-100 px-1">TWILIO_AUTH_TOKEN</code>, <code className="rounded bg-slate-100 px-1">TWILIO_PHONE_NUMBER</code>, and register the webhook URLs.</li>
          </ol>
          <p className="mt-4 text-xs text-slate-400">
            Steps 1–3 can be completed without live Twilio credentials and will make this page show &ldquo;Pilot ready.&rdquo; Steps 4–5 are required for live SMS.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
