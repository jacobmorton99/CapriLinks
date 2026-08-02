"use client";

import {
  CalendarCheck2,
  CheckCircle2,
  Database,
  Headphones,
  ListChecks,
  Route,
  ShieldCheck,
  Sparkles,
  type LucideIcon
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type KeyboardEvent,
  type ReactNode
} from "react";

import { Button } from "@/components/ui/button";
import type { PlanSlug, ProductPlan } from "@/lib/site-data";

const demoSectionId = "package-demo";
const demoPanelId = "package-demo-panel";
const packageOrder: PlanSlug[] = ["standard", "pro", "enterprise"];

type DemoStep = {
  title: string;
  description: string;
  icon: LucideIcon;
};

export type PackageDemo = {
  name: ProductPlan["name"];
  depth: string;
  scenarioLabel: string;
  scenario: string;
  customerRequest: string;
  summary: string;
  icon: LucideIcon;
  steps: DemoStep[];
  outcomes: readonly [string, string][];
  humanNextStep: string;
};

// Package demo content remapped 2026-07-27 (docs/caprilinks-phase0-reconciliation-2026-07.md
// §2): live answering/qualification is now baseline Standard, so the former
// "pro" scenario now demonstrates Standard. The former "pro_plus" scenario fits
// Enterprise's multi-location framing well and is kept largely as-is under that
// key. "pro" now has new content demonstrating single-location follow-through
// (Follow-Up Representative, Office Manager, Dispatcher).
export const packageDemos: Record<PlanSlug, PackageDemo> = {
  standard: {
    name: "Standard",
    depth: "Verified phone intake",
    scenarioLabel: "Approved inbound phone call",
    scenario:
      "During a packed morning, a homeowner calls because the air conditioner stopped cooling and asks whether the business serves their neighborhood.",
    customerRequest:
      "My air conditioner stopped cooling. Do you serve my neighborhood?",
    summary:
      "Standard's AI Receptionist can answer a verified inbound phone path, use approved business information, capture intake details, and save the call record. It has no connected booking, transfer, lead-creation, or staff-notification tools.",
    icon: Headphones,
    steps: [
      {
        title: "The AI Receptionist answers live",
        description:
          "The caller receives the business-approved greeting and an immediate response while the team stays focused on active work.",
        icon: Headphones
      },
      {
        title: "Approved questions and intake are handled",
        description:
          "The Receptionist confirms the service area, gathers the equipment issue and location, and stays inside approved answer boundaries.",
        icon: ShieldCheck
      },
      {
        title: "The call and intake evidence are saved",
        description:
          "The transcript, summary, and structured intake record are stored so a person can review the request and decide what happens next.",
        icon: Route
      }
    ],
    outcomes: [
      ["Customer", "Immediate approved response"],
      ["Team", "Transcript and intake record"],
      ["System", "No unconnected action is claimed"]
    ],
    humanNextStep: "The team reviews the context and owns the callback, booking, transfer, notification, and service decision."
  },
  pro: {
    name: "Pro",
    depth: "Five-role roster",
    scenarioLabel: "Pending estimate ownership",
    scenario:
      "A homeowner received an estimate three days ago and has not responded. This preview shows which Pro roles own the pending work and which of those roles are still planned.",
    customerRequest:
      "(No response yet — the opportunity is sitting in the pipeline.)",
    summary:
      "Pro includes all five Workers, but the Customer Care, Follow-Up, Office Manager, and Dispatcher runtimes are not available today. This demo explains ownership; it does not simulate those planned Workers taking production action.",
    icon: Sparkles,
    steps: [
      {
        title: "The Follow-Up role is defined",
        description:
          "The AI Follow-Up Representative owns pending conversations and opportunities, but no outreach sequence is implemented for it today.",
        icon: CalendarCheck2
      },
      {
        title: "The Office Manager role is defined",
        description:
          "The AI Office Manager owns digital administration and handoffs, but portal task controls remain staff-operated.",
        icon: Database
      },
      {
        title: "The Dispatcher role is defined",
        description:
          "The AI Dispatcher owns work assignment and service coordination, but no production dispatch runtime or field-service integration exists.",
        icon: ListChecks
      }
    ],
    outcomes: [
      ["Customer", "No automated follow-up claim"],
      ["Team", "Clear responsibility boundaries"],
      ["System", "Planned Workers stay visibly planned"]
    ],
    humanNextStep: "A person handles follow-up, record changes, task updates, assignment, and every commitment until those Workers have verified production runtimes."
  },
  enterprise: {
    name: "Enterprise",
    depth: "Contract-defined scope",
    scenarioLabel: "Custom requirements review",
    scenario:
      "A property manager calls about an HVAC issue at a second location and needs the request coordinated across a centrally governed, multi-location operation.",
    customerRequest:
      "This is for our second location. Please coordinate the service request with our property team.",
    summary:
      "Enterprise has no fixed public Worker roster, channel list, integration set, or availability promise. This preview illustrates the scoping conversation, not a committed production workflow.",
    icon: Sparkles,
    steps: [
      {
        title: "The requirement is documented",
        description:
          "CapriLinks records the locations, people, systems, responsibilities, and approval boundaries that would need a custom scope.",
        icon: Headphones
      },
      {
        title: "Worker assignments are confirmed in writing",
        description:
          "No Worker responsibility or availability is included until the confirmed engagement names it explicitly.",
        icon: ListChecks
      },
      {
        title: "Connections and tests are scoped",
        description:
          "Every proposed channel, integration, and action needs a supported implementation, test path, and approval rule before activation.",
        icon: CalendarCheck2
      },
      {
        title: "Commercial terms are quoted",
        description:
          "Pricing, availability, implementation, and customer commitments are contract-defined rather than inferred from the public site.",
        icon: Database
      }
    ],
    outcomes: [
      ["Customer", "A written, reviewable scope"],
      ["Team", "Explicit human and Worker boundaries"],
      ["System", "No unapproved integration promise"]
    ],
    humanNextStep: "The customer and CapriLinks confirm the engagement before any custom Worker or integration is represented as available."
  },
  // Legacy key retained only for Record<PlanSlug, PackageDemo> type completeness
  // (PlanSlug still includes "pro_plus" — lib/site-data.ts). Not in packageOrder,
  // so never rendered; identical content to "enterprise" above.
  pro_plus: {
    name: "Enterprise",
    depth: "Centralized & custom",
    scenarioLabel: "Multi-location coordination",
    scenario:
      "A property manager calls about an HVAC issue at a second location and needs the request coordinated across a centrally governed, multi-location operation.",
    customerRequest:
      "This is for our second location. Please coordinate the service request with our property team.",
    summary:
      "Enterprise carries the qualified conversation into a centrally governed, scoped deployment with cross-location routing, approved follow-through, and consolidated ownership.",
    icon: Sparkles,
    steps: [
      {
        title: "The caller is answered and qualified",
        description:
          "The AI Receptionist handles the live conversation, identifies the affected location, and gathers the approved service and urgency details.",
        icon: Headphones
      },
      {
        title: "The location-specific workflow is applied",
        description:
          "Central routing rules connect the request to the right branch, owner, and next-action requirements instead of leaving a generic message.",
        icon: ListChecks
      },
      {
        title: "Approved follow-through continues",
        description:
          "Configured reminders, scheduling support, CRM support, and status updates keep the agreed process moving after the call.",
        icon: CalendarCheck2
      },
      {
        title: "People retain control of commitments",
        description:
          "The team can review the task, confirm the service decision, and take over anywhere the workflow requires human approval.",
        icon: Database
      }
    ],
    outcomes: [
      ["Customer", "One coordinated experience"],
      ["Team", "Clear owner and next action across locations"],
      ["System", "Workflow status stays visible centrally"]
    ],
    humanNextStep: "The assigned person approves the final commitment while CapriLinks keeps the scoped, cross-location work organized."
  }
};

type PackageDemoContextValue = {
  activeSlug: PlanSlug;
  selectPlan: (slug: PlanSlug) => void;
  openDemo: (slug: PlanSlug) => void;
};

const PackageDemoContext = createContext<PackageDemoContextValue | null>(null);

function usePackageDemo() {
  const context = useContext(PackageDemoContext);

  if (!context) {
    throw new Error("Package demo controls must be rendered inside PackageDemoProvider.");
  }

  return context;
}

export function PackageDemoProvider({ children }: { children: ReactNode }) {
  const [activeSlug, setActiveSlug] = useState<PlanSlug>("standard");

  const selectPlan = useCallback((slug: PlanSlug) => {
    setActiveSlug(slug);
  }, []);

  const openDemo = useCallback((slug: PlanSlug) => {
    setActiveSlug(slug);

    const section = document.getElementById(demoSectionId);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });

    window.requestAnimationFrame(() => {
      document.getElementById(`package-demo-tab-${slug}`)?.focus({ preventScroll: true });
    });
  }, []);

  return (
    <PackageDemoContext.Provider value={{ activeSlug, selectPlan, openDemo }}>
      {children}
    </PackageDemoContext.Provider>
  );
}

export function DemoPackageButton({
  planSlug,
  planName
}: {
  planSlug: PlanSlug;
  planName: ProductPlan["name"];
}) {
  const { openDemo } = usePackageDemo();

  return (
    <Button
      type="button"
      variant="outline"
      className="w-full border-[#c7a15d]/35 bg-transparent px-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#d8b46f] hover:bg-[#c7a15d]/10 hover:text-[#f4efe7]"
      aria-controls={demoPanelId}
      onClick={() => openDemo(planSlug)}
    >
      Demo {planName}
    </Button>
  );
}

export function PackageDemoExplorer() {
  const { activeSlug, selectPlan } = usePackageDemo();
  const activeIndex = packageOrder.indexOf(activeSlug);
  const activeDemo = packageDemos[activeSlug];
  const ActiveIcon = activeDemo.icon;

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % packageOrder.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + packageOrder.length) % packageOrder.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = packageOrder.length - 1;
    }

    if (nextIndex === null) return;

    event.preventDefault();
    const nextSlug = packageOrder[nextIndex];
    selectPlan(nextSlug);
    document.getElementById(`package-demo-tab-${nextSlug}`)?.focus();
  }

  return (
    <section
      id={demoSectionId}
      aria-labelledby="package-demo-title"
      className="scroll-mt-24 border-y border-[#c7a15d]/10 bg-[#080807] text-[#f4efe7]"
    >
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-5 lg:grid-cols-[0.72fr_1.28fr] lg:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">Package Demo</p>
            <h2 id="package-demo-title" className="mt-4 font-serif text-4xl font-semibold leading-tight md:text-5xl">
              Compare verified behavior, planned roles, and custom scope.
            </h2>
          </div>
          <p className="max-w-2xl text-sm leading-7 text-[#b8afa2] lg:justify-self-end">
            Standard shows the bounded phone capability available during managed activation. Pro shows its five-role roster without simulating planned Workers. Enterprise shows a contract-defined scoping path.
          </p>
        </div>

        <div className="mt-10 rounded-[2rem] border border-[#c7a15d]/20 bg-[linear-gradient(145deg,#11100d,#090909)] p-4 shadow-2xl shadow-black/30 sm:p-6 lg:p-8">
          <div className="grid gap-7 lg:grid-cols-[0.72fr_1.28fr] lg:items-start">
            <div className="space-y-5">
              <div
                role="tablist"
                aria-label="Choose a package demo"
                className="grid grid-cols-3 gap-1.5 rounded-full border border-[#2f2b24] bg-[#090909] p-1.5"
              >
                {packageOrder.map((slug, index) => {
                  const demo = packageDemos[slug];
                  const selected = slug === activeSlug;

                  return (
                    <button
                      key={slug}
                      id={`package-demo-tab-${slug}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls={demoPanelId}
                      tabIndex={selected ? 0 : -1}
                      className={`min-h-11 rounded-full px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d] ${
                        selected
                          ? "bg-[#d8b46f] text-[#100f0d]"
                          : "text-[#a29f98] hover:bg-[#c7a15d]/10 hover:text-[#f4efe7]"
                      }`}
                      onClick={() => selectPlan(slug)}
                      onKeyDown={(event) => handleTabKeyDown(event, index)}
                    >
                      {demo.name}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-3xl border border-[#2f2b24] bg-[#0b0a08] p-5 sm:p-6">
                <div className="flex items-center justify-between gap-4">
                  <label htmlFor="package-demo-depth" className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c7a15d]">
                    Package depth
                  </label>
                  <output htmlFor="package-demo-depth" className="text-sm font-semibold text-[#f4efe7]">
                    {activeDemo.name}
                  </output>
                </div>
                <input
                  id="package-demo-depth"
                  type="range"
                  min={0}
                  max={packageOrder.length - 1}
                  step={1}
                  value={activeIndex}
                  aria-describedby="package-demo-depth-help"
                  aria-valuetext={`${activeDemo.name}: ${activeDemo.depth}`}
                  className="mt-5 h-2 w-full cursor-pointer appearance-none rounded-full bg-[#2f2b24] accent-[#d8b46f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d] focus-visible:ring-offset-4 focus-visible:ring-offset-[#0b0a08]"
                  onChange={(event) => selectPlan(packageOrder[Number(event.target.value)])}
                />
                <div aria-hidden className="mt-3 grid grid-cols-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#716d66]">
                  {packageOrder.map((slug) => (
                    <span
                      key={slug}
                      className={`${slug === activeSlug ? "text-[#d8b46f]" : ""} ${
                        slug === "pro" ? "text-center" : slug === "enterprise" ? "text-right" : ""
                      }`}
                    >
                      {packageDemos[slug].name}
                    </span>
                  ))}
                </div>
                <p id="package-demo-depth-help" className="mt-4 text-xs leading-5 text-[#857f75]">
                  Use the slider or package tabs to compare. Arrow keys also move between levels.
                </p>
              </div>

              <div className="rounded-3xl border border-[#c7a15d]/18 bg-[#c7a15d]/[0.06] p-5">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#d8b46f]/15 text-[#d8b46f]">
                    <ActiveIcon className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#f4efe7]">{activeDemo.depth}</p>
                    <p className="mt-1 text-xs leading-5 text-[#a29f98]">Configured from your approved business profile and routing rules.</p>
                  </div>
                </div>
              </div>

              <p className="px-1 text-xs leading-5 text-[#716d66]">
                This is an illustrative walkthrough. Exact routing, answers, integrations, and follow-through are reviewed for your business before activation.
              </p>
            </div>

            <div
              id={demoPanelId}
              role="tabpanel"
              aria-labelledby={`package-demo-tab-${activeSlug}`}
              tabIndex={0}
              className="rounded-[1.75rem] border border-[#2f2b24] bg-[#0b0a08] p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d] sm:p-7"
            >
              <div className="flex flex-col gap-5 border-b border-[#2f2b24] pb-6 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#c7a15d]">{activeDemo.name} scenario</p>
                  <h3 className="mt-3 font-serif text-3xl font-semibold leading-tight text-[#f4efe7]">{activeDemo.scenarioLabel}</h3>
                </div>
                <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#c7a15d]/25 bg-[#c7a15d]/[0.06] px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#d8b46f]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#d8b46f]" aria-hidden />
                  Guided walkthrough
                </span>
              </div>

              <p className="mt-6 text-base leading-7 text-[#d8d0c2]">{activeDemo.scenario}</p>
              <p className="mt-3 text-sm leading-6 text-[#918a80]">{activeDemo.summary}</p>

              <ol className="mt-7 grid gap-3">
                {activeDemo.steps.map((step, index) => {
                  const StepIcon = step.icon;

                  return (
                    <li key={step.title} className="grid gap-4 rounded-2xl border border-[#292620] bg-[#11100e] p-4 sm:grid-cols-[auto_1fr] sm:p-5">
                      <div className="flex items-center gap-3 sm:block">
                        <span className="grid h-10 w-10 place-items-center rounded-full border border-[#c7a15d]/25 bg-[#c7a15d]/[0.07] text-[#d8b46f]">
                          <StepIcon className="h-4 w-4" aria-hidden />
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#716d66] sm:mt-2 sm:block sm:text-center">
                          0{index + 1}
                        </span>
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-[#f4efe7]">{step.title}</h4>
                        <p className="mt-2 text-sm leading-6 text-[#a29f98]">{step.description}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>

              <div className="mt-7 grid gap-3 sm:grid-cols-3">
                {activeDemo.outcomes.map(([label, value]) => (
                  <div key={label} className="rounded-2xl border border-[#c7a15d]/18 bg-[#c7a15d]/[0.05] p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8f826f]">{label}</p>
                    <p className="mt-2 text-sm font-semibold leading-5 text-[#eee8dd]">{value}</p>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex items-start gap-3 rounded-2xl bg-[#15130f] p-4">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#c7a15d]" aria-hidden />
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8f826f]">Human control</p>
                  <p className="mt-1 text-sm leading-6 text-[#cfc6b8]">{activeDemo.humanNextStep}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
