import { WorkerExpandDetails } from "@/components/worker-expand-details";
import type { ProductPlan } from "@/lib/site-data";
import { getProAddedWorkerDefinitions, type WorkerDefinition } from "@/lib/workers/registry";

/**
 * Single reusable rendering of a package's canonical Worker roster — the
 * homepage, pricing page, and packages page all import this so the Worker
 * names, ownership statements, responsibilities, and limitations a customer
 * sees can never drift between surfaces. Content itself lives in
 * lib/workers/registry.ts (each Worker's ownershipStatement/publicClaim/
 * responsibilities/limitations) and presents the canonical roster as
 * CapriLinks' complete product per the 2026-07-31 customer-facing website
 * doctrine — no build-status or availability label is rendered here.
 *
 * Pro's roster is cumulative (Standard's two Workers plus its own three);
 * this renders a single "Standard included" line instead of repeating
 * Standard's two Workers verbatim inside Pro's list.
 *
 * `tone` is required rather than defaulted: this renders on both the cream
 * package pages and the black homepage, and a wrong default produced
 * near-illegible dark-on-dark text once already. Making the caller state the
 * surface keeps that from silently regressing.
 */

type Tone = "light" | "dark";

const TONE: Record<
  Tone,
  {
    card: string;
    included: string;
    title: string;
    ownership: string;
    body: string;
    detail: string;
    limitation: string;
  }
> = {
  light: {
    card: "border-[#d7cbbb] bg-white/50",
    included: "border-[#d7cbbb] bg-[#f8f2e8]",
    title: "text-[#100f0d]",
    ownership: "text-[#9b7435]",
    body: "text-[#5d554b]",
    detail: "text-[#2a241d]",
    limitation: "text-[#7d7469]"
  },
  dark: {
    card: "border-[#2a2925] bg-[#100f0d]",
    included: "border-[#c7a15d]/35 bg-[#c7a15d]/10",
    title: "text-[#f4efe7]",
    ownership: "text-[#d8b46f]",
    body: "text-[#b8afa2]",
    detail: "text-[#e8e0d2]",
    limitation: "text-[#8f8578]"
  }
};

export function WorkerRoster({
  plan,
  tone
}: {
  plan: ProductPlan;
  tone: Tone;
}) {
  const t = TONE[tone];

  // Enterprise scope is established in a written engagement. Listing a fixed
  // set of Workers here would contradict that and imply capabilities are
  // automatically included, so the roster is deliberately not enumerated.
  // plan.workers still resolves cumulatively for entitlement logic; only the
  // customer-facing presentation differs.
  if (plan.commercialStatus === "contract_defined") {
    return (
      <div className={`border p-4 ${t.card}`}>
        <p className={`font-semibold ${t.title}`}>Scoped to your organization</p>
        <p className={`mt-2 text-sm leading-6 ${t.body}`}>
          Worker responsibilities, integrations, and commercial terms are defined and
          confirmed in your written engagement before anything is charged.
        </p>
      </div>
    );
  }

  const isProTier = plan.slug === "pro";
  const workers: readonly WorkerDefinition[] = isProTier
    ? getProAddedWorkerDefinitions()
    : (plan.workers as readonly WorkerDefinition[]);

  return (
    <ul className="space-y-4">
      {isProTier ? (
        <li className={`border p-4 ${t.included}`}>
          <p className={`font-semibold ${t.title}`}>Standard included</p>
          <p className={`mt-1 text-sm leading-6 ${t.body}`}>
            Everything in Standard&apos;s roster, plus the three Workers below.
          </p>
        </li>
      ) : null}
      {workers.map((worker) => (
        <li key={worker.roleId} className={`border p-4 ${t.card}`}>
          <p className={`font-semibold ${t.title}`}>{worker.publicTitle}</p>
          {worker.ownershipStatement ? (
            <p className={`mt-1 text-xs font-semibold uppercase tracking-[0.1em] ${t.ownership}`}>
              {worker.ownershipStatement}
            </p>
          ) : null}
          <p className={`mt-2 text-sm leading-6 ${t.body}`}>{worker.publicClaim}</p>
          {worker.responsibilities && worker.responsibilities.length > 0 ? (
            <WorkerExpandDetails
              roleId={worker.roleId}
              className="group mt-3"
              summaryClassName={`flex cursor-pointer list-none items-center gap-1 rounded-md text-xs font-semibold uppercase tracking-[0.1em] ${t.ownership} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c7a15d]`}
              summary={
                <>
                  Responsibilities and boundaries
                  <span className="transition group-open:rotate-45">+</span>
                </>
              }
            >
              <ul className="mt-2 space-y-1.5">
                {worker.responsibilities.map((item) => (
                  <li key={item} className={`text-sm leading-6 ${t.detail}`}>
                    {item}
                  </li>
                ))}
              </ul>
              {worker.limitations && worker.limitations.length > 0 ? (
                <>
                  <p className={`mt-3 text-xs font-semibold uppercase tracking-[0.1em] ${t.ownership}`}>
                    Limitations
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {worker.limitations.map((item) => (
                      <li key={item} className={`text-sm leading-6 ${t.limitation}`}>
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
