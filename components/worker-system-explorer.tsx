"use client";

import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  BellRing,
  BookOpenCheck,
  Headphones,
  PhoneForwarded,
  Route,
  UserRoundCheck
} from "lucide-react";

import { cn } from "@/lib/utils";

const experiences = [
  {
    id: "standard",
    tab: "After a missed call",
    label: "Standard",
    title: "A missed call becomes a clear callback request.",
    description:
      "The caller reaches one Call Intake Specialist, who acknowledges the missed call and collects only the essentials your team needs to respond.",
    stages: [
      {
        icon: PhoneForwarded,
        kicker: "Your public number",
        title: "Your team gets the first chance to answer",
        body: "Your existing business number stays public. Conditional or no-answer routing sends only missed calls to a hidden CapriLinks destination."
      },
      {
        icon: Headphones,
        kicker: "Caller-facing role",
        title: "Call Intake Specialist",
        body: "Collects name, callback number, reason, service or location, basic urgency, and optional callback timing."
      },
      {
        icon: BellRing,
        kicker: "Behind the conversation",
        title: "Lead Coordinator",
        body: "Creates organized context and notifies the team. Detailed answers, quotes, diagnosis, and scheduling stay with your people."
      }
    ]
  },
  {
    id: "pro",
    tab: "Live conversation",
    label: "Pro",
    title: "An AI Receptionist handles the live first conversation.",
    description:
      "One caller-facing voice works from approved business information, gathers deeper service context, and moves the caller toward the right human-owned next step.",
    stages: [
      {
        icon: BookOpenCheck,
        kicker: "Approved source of truth",
        title: "Teach Your AI",
        body: "Reviewed hours, services, policies, locations, and rules shape what the AI Receptionist may say."
      },
      {
        icon: Headphones,
        kicker: "Caller-facing role",
        title: "AI Receptionist",
        body: "Handles approved questions and service intake, then captures urgency, fit, and the information needed for routing."
      },
      {
        icon: Route,
        kicker: "Behind the conversation",
        title: "Lead Specialist + Dispatcher",
        body: "Organize the opportunity and route it toward an approved next step or human handoff when the configured path is available."
      }
    ]
  },
  {
    id: "pro-plus",
    tab: "After the conversation",
    label: "Pro+",
    title: "Approved follow-through keeps work from stalling.",
    description:
      "Pro+ is scoped around the business process. It can extend approved work into reminders, scheduling support, CRM support, tasks, updates, and coordinated handoffs.",
    stages: [
      {
        icon: UserRoundCheck,
        kicker: "Human-owned rules",
        title: "Approval before commitment",
        body: "People define where the system may act, where it must ask, and when it must stop or hand off."
      },
      {
        icon: BellRing,
        kicker: "Approved roles",
        title: "Follow-Up + Scheduling Coordinators",
        body: "Support agreed reminders, follow-up, and scheduling steps without silently expanding the package scope."
      },
      {
        icon: Route,
        kicker: "Connected operations",
        title: "CRM Specialist + Operations Coordinator",
        body: "Support agreed updates, tasks, and handoffs. Custom integrations are reviewed and scoped before activation."
      }
    ]
  }
] as const;

export function WorkerSystemExplorer() {
  const [activeIndex, setActiveIndex] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const active = experiences[activeIndex];

  function selectAndFocus(index: number) {
    const next = (index + experiences.length) % experiences.length;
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
      selectAndFocus(experiences.length - 1);
    }
  }

  return (
    <div className="overflow-hidden border border-[#c7a15d]/25 bg-[#0a0a09] shadow-[0_40px_120px_rgba(0,0,0,0.45)]">
      <div className="flex flex-col gap-4 border-b border-[#c7a15d]/20 px-4 py-4 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#d8b46f]">
            CapriLinks Worker system
          </p>
          <span className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.15em] text-[#a99f91]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden />
            One voice per caller
          </span>
        </div>
        <div
          role="tablist"
          aria-label="CapriLinks package experiences"
          className="grid gap-1 bg-white/[0.035] p-1 sm:grid-cols-3"
        >
          {experiences.map((experience, index) => {
            const selected = index === activeIndex;
            return (
              <button
                key={experience.id}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                id={`worker-tab-${experience.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`worker-panel-${experience.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveIndex(index)}
                onKeyDown={(event) => handleKeyDown(event, index)}
                className={cn(
                  "min-h-11 px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8c87a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090908] motion-reduce:transition-none sm:text-center",
                  selected
                    ? "bg-[#d8b46f] text-[#080705]"
                    : "text-[#bdb3a5] hover:bg-white/[0.055] hover:text-white"
                )}
              >
                {experience.tab}
              </button>
            );
          })}
        </div>
      </div>

      <div
        id={`worker-panel-${active.id}`}
        role="tabpanel"
        aria-labelledby={`worker-tab-${active.id}`}
        tabIndex={0}
        className="p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#e8c87a] sm:p-6"
      >
        <div className="grid gap-6 lg:grid-cols-[0.78fr_1.22fr] lg:items-start">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">
              {active.label} experience
            </p>
            <h2 className="mt-3 font-serif text-2xl font-semibold leading-tight text-[#f4efe7] sm:text-3xl">
              {active.title}
            </h2>
            <p className="mt-4 text-sm leading-6 text-[#b8afa2]">{active.description}</p>
            <div className="mt-6 border-l border-[#c7a15d]/35 pl-4">
              <p className="text-xs font-semibold text-[#eee8dd]">Business AI Profile</p>
              <p className="mt-1 text-xs leading-5 text-[#91877a]">
                The reviewed source of truth behind every approved answer, intake rule, and handoff.
              </p>
            </div>
          </div>

          <div className="grid gap-2">
            {active.stages.map(({ icon: Icon, kicker, title, body }, index) => (
              <div key={title}>
                <article className="grid gap-3 border border-white/10 bg-white/[0.035] p-4 sm:grid-cols-[auto_1fr]">
                  <span className="flex h-10 w-10 items-center justify-center border border-[#c7a15d]/35 bg-[#c7a15d]/10 text-[#d8b46f]">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-[#a98b58]">
                      {kicker}
                    </p>
                    <h3 className="mt-1 text-sm font-semibold text-[#f4efe7]">{title}</h3>
                    <p className="mt-1.5 text-xs leading-5 text-[#a99f91]">{body}</p>
                  </div>
                </article>
                {index < active.stages.length - 1 ? (
                  <div className="flex h-5 items-center justify-center text-[#8b7042]" aria-hidden>
                    <ArrowDown className="h-4 w-4" />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        <p className="mt-5 flex items-center gap-2 border-t border-white/10 pt-4 text-[11px] leading-5 text-[#9c9285]">
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#c7a15d]" aria-hidden />
          Package access and approved setup determine which capabilities may run; a label never grants runtime access.
        </p>
      </div>
    </div>
  );
}
