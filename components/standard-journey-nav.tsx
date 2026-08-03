import Link from "next/link";
import { BrainCircuit, Check, PhoneForwarded, RadioTower } from "lucide-react";

import { cn } from "@/lib/utils";

const STEPS = [
  {
    key: "profile",
    href: "/business-ai-profile",
    title: "Complete Setup Brief",
    command: "Stage 4",
    detail: "Build and review the Business AI Profile: hours, services, approved answers, people, knowledge, and rules.",
    icon: BrainCircuit
  },
  {
    key: "activation",
    href: "/activation",
    title: "Review, Test & Approve",
    command: "Stages 5-7",
    detail: "Review Worker behavior, verify routing and evidence, approve activation, and track go-live.",
    icon: PhoneForwarded
  }
] as const;

export function StandardJourneyNav({ active }: { active: "profile" | "activation" }) {
  return (
    <nav
      aria-label="Managed activation navigation"
      className="relative overflow-hidden rounded-xl border border-[#c7a15d]/25 bg-[#050505] text-[#f4efe7] shadow-[0_26px_90px_rgba(16,15,13,0.22)]"
    >
      <div className="pointer-events-none absolute inset-0 opacity-35 [background-image:linear-gradient(rgba(216,180,111,0.13)_1px,transparent_1px),linear-gradient(90deg,rgba(216,180,111,0.10)_1px,transparent_1px)] [background-size:26px_26px]" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d8b46f] to-transparent" aria-hidden />
      <div className="pointer-events-none absolute inset-y-0 left-0 w-px bg-gradient-to-b from-transparent via-[#d8b46f]/70 to-transparent" aria-hidden />

      <div className="relative grid gap-0 lg:grid-cols-[0.72fr_1.28fr]">
        <div className="border-b border-white/10 p-5 lg:border-b-0 lg:border-r">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#d8b46f]/35 bg-[#d8b46f]/10">
              <RadioTower className="h-4 w-4 text-[#d8b46f]" aria-hidden />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#d8b46f]">CapriLinks AI</p>
              <h2 className="mt-1 text-base font-semibold text-white">Managed launch sequence</h2>
            </div>
          </div>
          <p className="mt-4 max-w-md text-sm leading-6 text-[#9f968a]">
            Complete the approved business context, then review, test, and authorize the exact configuration for this location.
          </p>
        </div>

        <div className="grid sm:grid-cols-2">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            const selected = step.key === active;
            const complete = active === "activation" && step.key === "profile";

            return (
              <Link
                key={step.key}
                href={step.href}
                aria-current={selected ? "page" : undefined}
                className={cn(
                  "group relative min-h-[150px] border-white/10 p-5 transition-all sm:border-l",
                  selected
                    ? "bg-[#d8b46f]/12"
                    : "bg-white/[0.025] hover:bg-white/[0.055]"
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={cn(
                      "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border",
                      selected
                        ? "border-[#d8b46f] bg-[#d8b46f] text-[#050505]"
                        : complete
                          ? "border-emerald-300/45 bg-emerald-300/12 text-emerald-200"
                          : "border-white/12 bg-[#070605] text-[#d8b46f]"
                    )}
                  >
                    {complete ? <Check className="h-4 w-4" aria-hidden /> : <Icon className="h-4 w-4" aria-hidden />}
                  </span>
                  <span className="font-mono text-[11px] text-[#6b6257]">0{index + 1}</span>
                </div>

                <div className="mt-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#d8b46f]">{step.command}</p>
                  <h3 className="mt-2 text-lg font-semibold text-white">{step.title}</h3>
                  <p className="mt-2 text-xs leading-5 text-[#9f968a]">{step.detail}</p>
                </div>

                <div className="mt-5 flex items-center gap-2">
                  <span className={cn("h-1.5 w-1.5 rounded-full", selected ? "bg-[#d8b46f]" : complete ? "bg-emerald-300" : "bg-[#5d554b]")} aria-hidden />
                  <span className="text-[11px] font-medium text-[#8f8578]">
                    {selected ? "Current mode" : complete ? "Context ready" : "Next mode"}
                  </span>
                </div>

                {selected && (
                  <span className="absolute inset-x-5 bottom-0 h-px bg-gradient-to-r from-transparent via-[#d8b46f] to-transparent" aria-hidden />
                )}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
