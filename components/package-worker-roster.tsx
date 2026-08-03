import { CheckCircle2, ChevronDown, ShieldAlert } from "lucide-react";

import { WorkerAvailabilityBadge } from "@/components/worker-availability-badge";
import { WorkerExpandDetails } from "@/components/worker-expand-details";
import type { ProductPlan } from "@/lib/site-data";

export function PackageWorkerRoster({
  workers,
  className
}: {
  workers: ProductPlan["workers"];
  className?: string;
}) {
  return (
    <div className={`grid gap-2 ${className ?? ""}`}>
      {workers.map((worker) => (
        <WorkerExpandDetails
          key={worker.roleId}
          roleId={worker.roleId}
          summary={
            <span className="flex min-w-0 flex-1 items-start justify-between gap-3">
              <span className="min-w-0">
                <span className="block text-sm font-semibold leading-5 text-[#f4efe7]">
                  {worker.publicTitle}
                </span>
                {worker.ownershipStatement ? (
                  <span className="mt-1 block text-xs leading-5 text-[#a29f98]">
                    {worker.ownershipStatement}
                  </span>
                ) : null}
              </span>
              <ChevronDown
                className="h-4 w-4 shrink-0 text-[#c7a15d] transition-transform duration-200 group-open:rotate-180"
                aria-hidden
              />
            </span>
          }
        >
          <div className="mt-3 space-y-4 border-t border-[#2a2925] pt-3">
            <p className="text-sm leading-6 text-[#b8afa2]">{worker.plainDescription}</p>

            {worker.publicResponsibilities.length ? (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#c7a15d]">
                  Verified responsibilities today
                </p>
                <ul className="mt-2 space-y-2">
                  {worker.publicResponsibilities.map((responsibility) => (
                    <li key={responsibility} className="flex items-start gap-2 text-xs leading-5 text-[#b8afa2]">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#c7a15d]" aria-hidden />
                      <span>{responsibility}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="rounded-xl border border-[#2a2925] bg-[#080807] px-3 py-2 text-xs leading-5 text-[#a29f98]">
                No production responsibilities are enabled for this Worker yet.
              </p>
            )}

            {worker.publicLimitations.length ? (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#c7a15d]">
                  Boundaries
                </p>
                <ul className="mt-2 space-y-2">
                  {worker.publicLimitations.map((limitation) => (
                    <li key={limitation} className="flex items-start gap-2 text-xs leading-5 text-[#8f877c]">
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9f875b]" aria-hidden />
                      <span>{limitation}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-3 border-t border-[#2a2925] pt-3">
              <WorkerAvailabilityBadge state={worker.availabilityState} />
              <p className="text-xs leading-5 text-[#8f877c]">{worker.publicClaim}</p>
            </div>
          </div>
        </WorkerExpandDetails>
      ))}
    </div>
  );
}
