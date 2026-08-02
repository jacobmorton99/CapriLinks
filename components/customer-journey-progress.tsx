import { Check } from "lucide-react";

import { PUBLIC_CUSTOMER_JOURNEY } from "@/lib/customer-journey";
import { cn } from "@/lib/utils";

export function CustomerJourneyProgress({
  currentStage,
  compact = false
}: {
  currentStage?: number;
  compact?: boolean;
}) {
  return (
    <nav aria-label="Customer journey">
      <ol className={cn("grid gap-2", compact ? "sm:grid-cols-4 lg:grid-cols-7" : "md:grid-cols-2 lg:grid-cols-7")}>
        {PUBLIC_CUSTOMER_JOURNEY.map((stage, index) => {
          const complete = currentStage !== undefined && index < currentStage;
          const active = currentStage === index;

          return (
            <li
              key={stage.title}
              aria-current={active ? "step" : undefined}
              className={cn(
                "group rounded-cl-control border px-3 py-3",
                active
                  ? "border-[#d8b46f]/65 bg-[#d8b46f]/10"
                  : complete
                    ? "border-[#35312c] bg-[#12110e]"
                    : "border-[#2a2925] bg-[#0b0a08]"
              )}
            >
              <div className="flex items-start gap-2.5">
                <span
                  className={cn(
                    "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold",
                    active
                      ? "border-[#d8b46f] bg-[#d8b46f] text-[#080705]"
                      : complete
                        ? "border-[#d8b15d]/35 bg-[#d8b15d]/10 text-[#efd18d]"
                        : "border-[#4a443b] text-[#7d7469]"
                  )}
                  aria-hidden
                >
                  {complete ? <Check className="h-3 w-3" /> : index + 1}
                </span>
                <p
                  className={cn(
                    "text-[11px] font-semibold leading-4",
                    active ? "text-[#f4efe7]" : complete ? "text-[#d8d0c2]" : "text-[#857f75]"
                  )}
                >
                  {stage.title}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
