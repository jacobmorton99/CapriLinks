import Link from "next/link";

import { AdminAiFrontDeskTestForm } from "@/components/admin-ai-front-desk-test-form";
import { getAiFrontDeskReadinessOverview } from "@/lib/admin/ai-front-desk-queries";
import type { AiFrontDeskReadiness } from "@/lib/ai-front-desk/readiness-policy.mjs";

const READINESS_NOTES: Record<AiFrontDeskReadiness, string> = {
  not_ready: "This location is Not Ready — entitlement, service provisioning, or knowledge are incomplete. Test results below are exploratory only.",
  ready_for_internal_test: "This location is Ready for Internal Test — exactly what this panel is for.",
  ready_for_activation_review: "This location is Ready for Activation Review — knowledge looks solid; use this panel to spot-check before approving activation.",
  active: "This location is Active. This panel still never sends a live answer to a real customer — it only exercises the safe test engine."
};

export default async function AdminAiFrontDeskTestPage({
  searchParams
}: {
  searchParams: Promise<{ location?: string }>;
}) {
  const { location } = await searchParams;
  const locations = await getAiFrontDeskReadinessOverview();
  const selected = location ? locations.find((item) => item.locationId === location) : undefined;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <Link href="/admin/ai-front-desk" className="text-xs font-medium text-cyan-700 hover:underline">← AI Front Desk readiness</Link>
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">AI Front Desk Test Panel</h1>
        <p className="mt-1 text-sm text-slate-500">
          Run sample questions through the safe, source-grounded test engine. A live provider (OpenAI or Anthropic)
          only ever phrases an answer the engine has already judged safe to give — confidence, fallback, and
          escalation are always decided by the engine, never the provider. Nothing here is ever shown to a real customer.
        </p>
      </div>

      {selected && (
        <div className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
          {READINESS_NOTES[selected.readiness]}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        {locations.length === 0 ? (
          <p className="text-sm text-slate-500">No locations have an AI Front Desk entitlement yet.</p>
        ) : (
          <AdminAiFrontDeskTestForm
            locations={locations.map((item) => ({
              locationId: item.locationId,
              locationName: item.locationName,
              organizationName: item.organizationName
            }))}
            defaultLocationId={location}
          />
        )}
      </div>
    </div>
  );
}
