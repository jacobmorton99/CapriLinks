import Link from "next/link";

import { AdminRefreshKnowledgeButton } from "@/components/admin-ai-front-desk-forms";
import { getAiFrontDeskReadinessOverview } from "@/lib/admin/ai-front-desk-queries";
import { isRealAiFrontDeskProviderConfigured, getActiveAiFrontDeskProviderName } from "@/lib/ai-front-desk/providers/registry";
import type { AiFrontDeskReadiness } from "@/lib/ai-front-desk/readiness-policy.mjs";

const READINESS_LABELS: Record<AiFrontDeskReadiness, string> = {
  not_ready: "Not ready",
  ready_for_internal_test: "Ready for internal test",
  ready_for_activation_review: "Ready for activation review",
  active: "Active"
};

const READINESS_COLORS: Record<AiFrontDeskReadiness, string> = {
  not_ready: "bg-slate-100 text-slate-500",
  ready_for_internal_test: "bg-blue-50 text-blue-700",
  ready_for_activation_review: "bg-amber-50 text-amber-700",
  active: "bg-emerald-50 text-emerald-700"
};

function titleCase(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function ReadinessBadge({ value }: { value: AiFrontDeskReadiness }) {
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${READINESS_COLORS[value]}`}>
      {READINESS_LABELS[value]}
    </span>
  );
}

export default async function AdminAiFrontDeskPage() {
  const locations = await getAiFrontDeskReadinessOverview();
  const providerConfigured = isRealAiFrontDeskProviderConfigured();
  const providerName = getActiveAiFrontDeskProviderName();

  const activeCount = locations.filter((l) => l.readiness === "active").length;
  const reviewCount = locations.filter((l) => l.readiness === "ready_for_activation_review").length;
  const notReadyCount = locations.filter((l) => l.readiness === "not_ready").length;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">AI Front Desk</h1>
            <p className="mt-1 text-sm text-slate-500">
              Entitlement, service provisioning, and Business AI Profile readiness across all customer locations.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/admin/ai-front-desk/crawl"
              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Website Crawl Jobs
            </Link>
            <Link
              href="/admin/ai-front-desk/test"
              className="rounded-md bg-cyan-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-cyan-700"
            >
              Open Test Panel
            </Link>
          </div>
        </div>
        <div className="mt-3 inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs">
          <span className="font-medium text-slate-600">Answer provider:</span>
          <span className={providerConfigured ? "font-medium text-emerald-700" : "text-slate-500"}>
            {providerName}
          </span>
          <span className="text-slate-400">
            {providerConfigured ? "(used only in the admin test panel — still no public chatbot)" : "(safe mode — no live AI key configured)"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Entitled locations</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">{locations.length}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Active</p>
          <p className="mt-1 text-3xl font-semibold text-emerald-600">{activeCount}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Ready for activation review</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">{reviewCount}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Not ready</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">{notReadyCount}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-900">Locations</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Only locations with an AI Front Desk entitlement or a prior service record are shown.
          </p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left">
              <th className="px-4 py-3 font-medium text-slate-600">Location</th>
              <th className="px-4 py-3 font-medium text-slate-600">Organization</th>
              <th className="px-4 py-3 font-medium text-slate-600">Service status</th>
              <th className="px-4 py-3 font-medium text-slate-600">Profile</th>
              <th className="px-4 py-3 font-medium text-slate-600">Knowledge</th>
              <th className="px-4 py-3 font-medium text-slate-600">Readiness</th>
              <th className="px-4 py-3 font-medium text-slate-600">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {locations.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No locations have an AI Front Desk entitlement yet.
                </td>
              </tr>
            ) : (
              locations.map((location) => (
                <tr key={location.locationId} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{location.locationName}</td>
                  <td className="px-4 py-3 text-slate-500">{location.organizationName}</td>
                  <td className="px-4 py-3 text-slate-500">
                    {location.serviceStatus ? titleCase(location.serviceStatus) : "Not provisioned"}
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {location.profileBusinessName
                      ? `${location.profileBusinessName} — ${location.profileApproved ? "approved" : "not approved"}`
                      : "No profile yet"}
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {location.knowledgeSummary.total === 0
                      ? "Not generated"
                      : `${location.knowledgeSummary.counts.ready}/${location.knowledgeSummary.total} ready`}
                    {location.knowledgeSummary.hasBlockingGaps && location.knowledgeSummary.total > 0 && (
                      <span className="ml-1 text-amber-600">(gaps)</span>
                    )}
                  </td>
                  <td className="px-4 py-3"><ReadinessBadge value={location.readiness} /></td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-start gap-2">
                      <AdminRefreshKnowledgeButton locationId={location.locationId} />
                      <Link
                        href={`/admin/ai-front-desk/test?location=${location.locationId}`}
                        className="text-xs font-medium text-cyan-700 hover:underline"
                      >
                        Test
                      </Link>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-slate-900">Foundation Notes</h2>
        <ol className="mt-4 space-y-2 text-sm text-slate-700">
          <li><span className="font-medium">1. Entitlement:</span> the organization must have an active AI Front Desk subscription, separate from Communication Hub.</li>
          <li><span className="font-medium">2. Service record:</span> an <code className="rounded bg-slate-100 px-1">activated_services</code> row with <code className="rounded bg-slate-100 px-1">service_type = ai_front_desk</code> provisions the location. This phase is read-only inspection; provisioning controls land with managed activation (Phase 5.9).</li>
          <li><span className="font-medium">3. Knowledge source:</span> approving a profile revision automatically regenerates the location&apos;s <code className="rounded bg-slate-100 px-1">ai_knowledge_sources</code> rows; use Refresh if the profile changed without a new approval, or if generation failed silently.</li>
          <li><span className="font-medium">4. Answer engine:</span> OpenAI (primary) and Anthropic (secondary) register automatically when their API keys are set; without keys the noop provider is always safe. Either way, confidence/fallback/escalation are decided by the engine, never the provider, and there is still no public chatbot.</li>
        </ol>
      </div>
    </div>
  );
}
