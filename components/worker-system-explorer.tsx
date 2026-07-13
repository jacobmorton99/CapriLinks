"use client";

import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/utils";

const systems = [
  {
    id: "communication",
    tab: "Communication",
    context: "Customer communication",
    kicker: "One connected system",
    title: "Customer demand enters. Workers move it toward action.",
    inputs: [
      ["Calls", "Answered, missed, or after-hours"],
      ["Messages", "Questions, replies, and requests"],
      ["Customer needs", "Service, support, or sales"]
    ],
    outputs: [
      ["Conversations", "Handled with context"],
      ["Leads", "Captured and assigned"],
      ["Next actions", "Clear for the team"]
    ]
  },
  {
    id: "growth",
    tab: "Growth",
    context: "Lead handling and growth",
    kicker: "From interest to ownership",
    title: "Workers turn customer interest into visible, qualified opportunities.",
    inputs: [
      ["New inquiries", "Phone, message, or voice"],
      ["Service requests", "Need, location, and urgency"],
      ["Sales questions", "Fit, scope, and timing"]
    ],
    outputs: [
      ["Qualified leads", "Useful context attached"],
      ["Clear ownership", "Assigned to the right person"],
      ["Follow-up", "The next move stays visible"]
    ]
  },
  {
    id: "operations",
    tab: "Operations",
    context: "Connected business operations",
    kicker: "Communication becomes action",
    title: "Workers carry qualified work into the systems and processes behind it.",
    inputs: [
      ["Qualified requests", "Ready for the next step"],
      ["Customer commitments", "Dates, preferences, and details"],
      ["Internal rules", "Location and workflow logic"]
    ],
    outputs: [
      ["Scheduling support", "Move toward booked time"],
      ["CRM support", "Keep records connected"],
      ["Workflow actions", "Trigger repeatable next steps"]
    ]
  }
] as const;

const coreItems = [
  ["Business AI Profile", "Hours, services, policies, staff, locations, and rules"],
  ["AI Workers", "Specialized roles working from the same source of truth"],
  ["Plan controls", "Only approved capabilities act for the business"]
] as const;

function MapColumn({
  title,
  items,
  core = false
}: {
  title: string;
  items: readonly (readonly [string, string])[];
  core?: boolean;
}) {
  return (
    <div
      className={cn(
        "min-h-0 rounded-[1.15rem] border border-[#232323] bg-[#101010] p-3 sm:p-4 md:min-h-[15rem]",
        core && "border-[#493c25] bg-gradient-to-b from-[#17130d] to-[#100e0b]"
      )}
    >
      <span className="mb-3 block text-[0.48rem] font-semibold uppercase tracking-[0.17em] text-[#7f776a]">
        {title}
      </span>
      <div className="grid gap-2">
        {items.map(([label, description]) => (
          <div
            key={label}
            className={cn(
              "rounded-xl border border-[#232323] bg-[#131313] p-2.5",
              core && "border-[#40351f] bg-[#d8b15d]/[0.035]"
            )}
          >
            <b className="block text-[0.68rem] font-semibold text-[#f5f5f1]">{label}</b>
            <small className="mt-1 block text-[0.56rem] leading-[1.35] text-[#a29f98]">{description}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

export function WorkerSystemExplorer() {
  const [activeIndex, setActiveIndex] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const active = systems[activeIndex];

  function selectAndFocus(index: number) {
    const next = (index + systems.length) % systems.length;
    setActiveIndex(next);
    tabRefs.current[next]?.focus();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      selectAndFocus(index + 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      selectAndFocus(index - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectAndFocus(0);
    } else if (event.key === "End") {
      event.preventDefault();
      selectAndFocus(systems.length - 1);
    }
  }

  return (
    <aside className="overflow-hidden rounded-[2rem] border border-[#35312c] bg-gradient-to-b from-[#101010] to-[#090909] shadow-[0_30px_80px_rgba(0,0,0,0.46)]">
      <div className="flex min-h-[3.75rem] items-center justify-between gap-4 border-b border-[#232323] px-4 text-[0.56rem] font-semibold uppercase tracking-[0.14em] text-[#8d8372] sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#d8b15d] shadow-[0_0_0_5px_rgba(216,177,93,0.08)]" aria-hidden />
          <span>CapriLinks Worker system</span>
        </div>
        <span className="hidden text-right sm:block">{active.context}</span>
      </div>

      <div role="tablist" aria-label="CapriLinks Worker System" className="grid grid-cols-3 border-b border-[#232323] bg-[#0c0c0c]">
        {systems.map((system, index) => {
          const selected = index === activeIndex;
          return (
            <button
              key={system.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              id={`system-tab-${system.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`system-panel-${system.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveIndex(index)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                "min-h-11 border-r border-[#232323] px-2 text-[0.62rem] font-semibold text-[#77736c] transition-colors last:border-r-0 hover:text-[#f5f5f1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#efd18d] motion-reduce:transition-none sm:min-h-12 sm:text-[0.68rem]",
                selected && "bg-[#15120e] text-[#ead5a0]"
              )}
            >
              {system.tab}
            </button>
          );
        })}
      </div>

      <div
        id={`system-panel-${active.id}`}
        role="tabpanel"
        aria-labelledby={`system-tab-${active.id}`}
        tabIndex={0}
        className="grid gap-4 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#efd18d] sm:p-5 lg:p-6"
      >
        <div className="rounded-[1.3rem] border border-[#232323] bg-gradient-to-b from-[#15120e] to-[#0e0d0b] p-4 sm:p-5">
          <span className="mb-2.5 block text-[0.5rem] font-semibold uppercase tracking-[0.16em] text-[#968b78]">{active.kicker}</span>
          <h2 className="max-w-2xl text-[1.55rem] font-medium leading-[1.04] tracking-[-0.045em] text-[#f5f5f1] sm:text-[1.9rem]">
            {active.title}
          </h2>
        </div>

        <div className="grid items-center gap-2 md:grid-cols-[0.75fr_2.5rem_1.1fr_2.5rem_0.82fr]">
          <MapColumn title="What enters" items={active.inputs} />
          <span className="mx-auto grid h-9 w-9 rotate-90 place-items-center rounded-full border border-[#d8b15d]/25 bg-[#d8b15d]/[0.035] text-[#d8b15d] md:rotate-0" aria-hidden>
            <ArrowRight className="h-4 w-4" />
          </span>
          <MapColumn title="What powers it" items={coreItems} core />
          <span className="mx-auto grid h-9 w-9 rotate-90 place-items-center rounded-full border border-[#d8b15d]/25 bg-[#d8b15d]/[0.035] text-[#d8b15d] md:rotate-0" aria-hidden>
            <ArrowRight className="h-4 w-4" />
          </span>
          <MapColumn title="What moves forward" items={active.outputs} />
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          {[
            ["Customer", "Gets a clear next step"],
            ["Team", "Receives context and ownership"],
            ["Business", "Moves with less manual coordination"]
          ].map(([label, result]) => (
            <div key={label} className="rounded-[0.95rem] border border-[#232323] bg-[#101010] p-3">
              <span className="mb-1.5 block text-[0.48rem] font-semibold uppercase tracking-[0.14em] text-[#797166]">{label}</span>
              <b className="block text-[0.68rem] leading-[1.4] text-[#f5f5f1]">{result}</b>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
