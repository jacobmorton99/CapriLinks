import type { WorkerAvailabilityState } from "@/lib/workers/registry";
import { getAvailabilityLabel } from "@/lib/workers/registry";

const STYLES: Record<WorkerAvailabilityState, string> = {
  available_now: "border-[#c7a15d] bg-[#c7a15d] text-[#100f0d]",
  available_during_managed_activation: "border-[#c7a15d]/60 bg-[#c7a15d]/10 text-[#d8b46f]",
  limited_or_preview: "border-dashed border-[#b8afa2]/50 bg-transparent text-[#b8afa2]",
  planned: "border-[#2a2925] bg-transparent text-[#a29f98]"
};

export function WorkerAvailabilityBadge({ state }: { state: WorkerAvailabilityState }) {
  return (
    <span
      className={`inline-flex max-w-full items-center rounded-full border px-2.5 py-1 text-center text-[10px] font-semibold uppercase leading-4 tracking-[0.1em] ${STYLES[state]}`}
    >
      {getAvailabilityLabel(state)}
    </span>
  );
}
