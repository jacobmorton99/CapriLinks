import { Badge } from "@/components/ui/badge";
import { getAvailabilityLabel, type WorkerAvailabilityState, type WorkerDefinition } from "@/lib/workers/registry";

/**
 * Single reusable rendering of a package's canonical Worker roster — the
 * pricing page, the packages page, and the homepage all import this so the
 * Worker names, ownership statements, responsibilities, limitations, and
 * availability labels a customer sees can never drift between surfaces.
 * Content itself lives in lib/workers/registry.ts (each Worker's
 * ownershipStatement/publicClaim/responsibilities/limitations/availabilityState).
 */

const AVAILABILITY_BADGE_VARIANT: Record<
  WorkerAvailabilityState,
  "success" | "warning" | "outline"
> = {
  available_now: "success",
  available_during_managed_activation: "warning",
  limited_or_preview: "warning",
  planned: "outline"
};

export function WorkerRoster({
  workers
}: {
  workers: readonly WorkerDefinition[];
}) {
  return (
    <ul className="space-y-4">
      {workers.map((worker) => (
        <li key={worker.roleId} className="border border-[#d7cbbb] bg-white/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-[#100f0d]">{worker.publicTitle}</p>
            <Badge variant={AVAILABILITY_BADGE_VARIANT[worker.availabilityState]}>
              {getAvailabilityLabel(worker.availabilityState)}
            </Badge>
          </div>
          {worker.ownershipStatement ? (
            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.1em] text-[#9b7435]">
              {worker.ownershipStatement}
            </p>
          ) : null}
          <p className="mt-2 text-sm leading-6 text-[#5d554b]">{worker.publicClaim}</p>
          {worker.responsibilities && worker.responsibilities.length > 0 ? (
            <details className="group mt-3">
              <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-semibold uppercase tracking-[0.1em] text-[#9b7435]">
                {worker.availabilityState === "planned" ? "Planned scope and boundaries" : "Verified responsibilities and boundaries"}
                <span className="transition group-open:rotate-45">+</span>
              </summary>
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
            </details>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
