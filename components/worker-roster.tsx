import { WorkerExpandDetails } from "@/components/worker-expand-details";
import type { ProductPlan } from "@/lib/site-data";
import { getProAddedWorkerDefinitions, type WorkerDefinition } from "@/lib/workers/registry";

/**
 * Single reusable rendering of a package's canonical Worker roster — the
 * pricing page and the packages page both import this so the Worker names,
 * ownership statements, responsibilities, and limitations a customer sees
 * can never drift between surfaces. Content itself lives in
 * lib/workers/registry.ts (each Worker's ownershipStatement/publicClaim/
 * responsibilities/limitations) and presents the canonical roster as
 * CapriLinks' complete product per the 2026-07-31 customer-facing website
 * doctrine — no build-status or availability label is rendered here.
 *
 * Pro's roster is cumulative (Standard's two Workers plus its own three);
 * this renders a single "Standard included" line instead of repeating
 * Standard's two Workers verbatim inside Pro's list.
 */

export function WorkerRoster({
  plan
}: {
  plan: ProductPlan;
}) {
  const isProTier = plan.slug === "pro";
  const workers: readonly WorkerDefinition[] = isProTier
    ? getProAddedWorkerDefinitions()
    : (plan.workers as readonly WorkerDefinition[]);

  return (
    <ul className="space-y-4">
      {isProTier ? (
        <li className="border border-[#d7cbbb] bg-[#f8f2e8] p-4">
          <p className="font-semibold text-[#100f0d]">Standard included</p>
          <p className="mt-1 text-sm leading-6 text-[#5d554b]">
            Everything in Standard&apos;s roster, plus the three Workers below.
          </p>
        </li>
      ) : null}
      {workers.map((worker) => (
        <li key={worker.roleId} className="border border-[#d7cbbb] bg-white/50 p-4">
          <p className="font-semibold text-[#100f0d]">{worker.publicTitle}</p>
          {worker.ownershipStatement ? (
            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.1em] text-[#9b7435]">
              {worker.ownershipStatement}
            </p>
          ) : null}
          <p className="mt-2 text-sm leading-6 text-[#5d554b]">{worker.publicClaim}</p>
          {worker.responsibilities && worker.responsibilities.length > 0 ? (
            <WorkerExpandDetails
              roleId={worker.roleId}
              className="group mt-3"
              summaryClassName="flex cursor-pointer list-none items-center gap-1 rounded-md text-xs font-semibold uppercase tracking-[0.1em] text-[#9b7435] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c7a15d]"
              summary={
                <>
                  Responsibilities and boundaries
                  <span className="transition group-open:rotate-45">+</span>
                </>
              }
            >
              <ul className="mt-2 space-y-1.5">
                {worker.responsibilities.map((item) => (
                  <li key={item} className="text-sm leading-6 text-[#2a241d]">
                    {item}
                  </li>
                ))}
              </ul>
              {worker.limitations && worker.limitations.length > 0 ? (
                <>
                  <p className="mt-3 text-xs font-semibold uppercase tracking-[0.1em] text-[#9b7435]">
                    Limitations
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {worker.limitations.map((item) => (
                      <li key={item} className="text-sm leading-6 text-[#7d7469]">
                        {item}
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </WorkerExpandDetails>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
