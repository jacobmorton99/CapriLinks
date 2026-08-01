import type { ProductPlan } from "@/lib/site-data";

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

export function PackageAvailabilitySummary({
  plan,
  tone = "light",
  compact = false
}: {
  plan: ProductPlan;
  tone?: Tone;
  compact?: boolean;
}) {
  const styles = TONE_STYLES[tone];
  const available = plan.workers.filter(
    (worker) => worker.availabilityState === "available_during_managed_activation"
  );
  const planned = plan.workers.filter((worker) => worker.availabilityState === "planned");

  return (
    <section className={`border ${styles.shell} ${compact ? "p-4" : "p-5"}`} aria-label={`${plan.name} Worker availability`}>
      <p className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${styles.eyebrow}`}>
        Canonical roster and current availability
      </p>
      <p className={`mt-2 text-base font-semibold leading-6 ${styles.heading}`}>
        {plan.availabilityHeadline}
      </p>
      <p className={`mt-2 text-sm leading-6 ${styles.body}`}>{plan.availabilityDetail}</p>

      {plan.commercialStatus !== "contract_defined" ? (
        <div className="mt-4 grid gap-2">
          <div className={`border px-3 py-2 ${styles.row}`}>
            <p className={`text-xs font-semibold ${styles.heading}`}>Currently available through managed activation</p>
            <p className={`mt-1 text-xs leading-5 ${styles.body}`}>
              {available.map((worker) => worker.publicTitle).join(", ") || "None"}
            </p>
          </div>
          <div className={`border px-3 py-2 ${styles.row}`}>
            <p className={`text-xs font-semibold ${styles.heading}`}>Planned — not currently available</p>
            <p className={`mt-1 text-xs leading-5 ${styles.body}`}>
              {planned.map((worker) => worker.publicTitle).join(", ") || "None"}
            </p>
          </div>
        </div>
      ) : null}

      <p className={`mt-4 border-t pt-3 text-xs leading-5 ${styles.body} ${tone === "dark" ? "border-[#2a2925]" : "border-current/15"}`}>
        Package-roster inclusion is not proof of current availability or activation for your business. Customer activation happens only after configuration, testing, verification, and approval.
      </p>
    </section>
  );
}
