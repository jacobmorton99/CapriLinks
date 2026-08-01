import type { ProductPlan } from "@/lib/site-data";
import { getProAddedWorkerDefinitions, type WorkerDefinition } from "@/lib/workers/registry";

type Tone = "light" | "dark" | "portal";

const TONE_STYLES: Record<Tone, { shell: string; eyebrow: string; heading: string; body: string; row: string }> = {
  light: {
    shell: "border-[#c7a15d]/35 bg-[#fffaf2]",
    eyebrow: "text-[#8a642d]",
    heading: "text-[#100f0d]",
    body: "text-[#5d554b]",
    row: "border-[#d7cbbb] bg-white/70"
  },
  dark: {
    shell: "border-[#c7a15d]/30 bg-[#0b0a08]",
    eyebrow: "text-[#c7a15d]",
    heading: "text-[#f4efe7]",
    body: "text-[#b8afa2]",
    row: "border-[#2a2925] bg-[#100f0d]"
  },
  portal: {
    shell: "border-amber-300 bg-amber-50",
    eyebrow: "text-amber-800",
    heading: "text-amber-950",
    body: "text-amber-900",
    row: "border-amber-200 bg-white/75"
  }
};

/**
 * Package-level "what's included" summary — every package presents its full
 * Worker roster as CapriLinks' complete product (2026-07-31 customer-facing
 * website doctrine). This intentionally carries no build-status, readiness,
 * or availability language; internal commercial routing (selfServe/
 * commercialStatus) only ever selects which CTA a page renders next to it.
 */
export function PackageWorkerSummary({
  plan,
  tone = "light",
  compact = false
}: {
  plan: ProductPlan;
  tone?: Tone;
  compact?: boolean;
}) {
  const styles = TONE_STYLES[tone];
  // Pro's roster is cumulative (Standard's two Workers plus its own three) --
  // showing all five here would repeat Standard's Workers verbatim. Say
  // "Standard included" once instead of re-listing them.
  const isProTier = plan.slug === "pro";
  const displayWorkers: readonly WorkerDefinition[] = isProTier
    ? getProAddedWorkerDefinitions()
    : (plan.workers as readonly WorkerDefinition[]);

  return (
    <section className={`border ${styles.shell} ${compact ? "p-4" : "p-5"}`} aria-label={`${plan.name} Workers included`}>
      <p className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${styles.eyebrow}`}>
        {plan.commercialStatus === "contract_defined" ? "Roster scoped in your written engagement" : "Included in this package"}
      </p>

      {plan.commercialStatus !== "contract_defined" ? (
        <div className="mt-3 grid gap-2">
          {isProTier ? (
            <div className={`border px-3 py-2 ${styles.row}`}>
              <p className={`text-xs font-semibold ${styles.heading}`}>Standard included</p>
              <p className={`mt-1 text-xs leading-5 ${styles.body}`}>Everything in Standard, plus:</p>
            </div>
          ) : null}
          {displayWorkers.map((worker) => (
            <div key={worker.roleId} className={`border px-3 py-2 ${styles.row}`}>
              <p className={`text-xs font-semibold ${styles.heading}`}>{worker.publicTitle}</p>
              <p className={`mt-1 text-xs leading-5 ${styles.body}`}>{worker.ownershipStatement}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className={`mt-2 text-sm leading-6 ${styles.body}`}>
          Worker responsibilities, integrations, and terms are confirmed in your written engagement.
        </p>
      )}
    </section>
  );
}
