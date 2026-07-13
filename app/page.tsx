import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  BookOpenCheck,
  CheckCircle2,
  Network,
  PhoneCall,
  Route,
  ShieldCheck,
  UsersRound
} from "lucide-react";

import { PublicFooter, PublicNav } from "@/components/public-shell";
import { WorkerSystemExplorer } from "@/components/worker-system-explorer";
import { pricingPlans } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "AI Workers Built Around Your Business | CapriLinks",
  description:
    "CapriLinks configures approved AI roles for missed-call intake, live reception, lead coordination, and scoped operational follow-through."
};

const solutionGroups = [
  {
    icon: PhoneCall,
    eyebrow: "Customer access",
    title: "Help callers reach the business.",
    description:
      "Start with dependable missed-call intake or add a live AI Receptionist when the business is ready.",
    roles: ["Call Intake Specialist", "Customer Response Specialist"]
  },
  {
    icon: UsersRound,
    eyebrow: "Lead handling",
    title: "Turn demand into usable context.",
    description:
      "Capture the information a real person needs, organize the opportunity, and make ownership visible.",
    roles: ["Lead Coordinator", "Lead Specialist"]
  },
  {
    icon: Route,
    eyebrow: "Routing",
    title: "Move the conversation toward a person.",
    description:
      "Approved intake and qualification can support routing and a human handoff when that path is configured and tested.",
    roles: ["AI Receptionist", "Dispatcher"]
  },
  {
    icon: Network,
    eyebrow: "Pro+ follow-through",
    title: "Continue only the work you approve.",
    description:
      "Scope reminders, scheduling support, CRM support, tasks, and handoffs around the operating process—not a generic automation promise.",
    roles: ["Follow-Up Specialist", "Scheduling Coordinator", "CRM Specialist", "Operations Coordinator"]
  }
];

const activationSteps = [
  {
    number: "01",
    title: "Teach Your AI",
    body: "Add the hours, services, policies, locations, people, and rules that become your reviewed Business AI Profile."
  },
  {
    number: "02",
    title: "Connect missed or live calls",
    body: "Keep your existing number public. We configure a hidden destination and the routing method that fits your mobile, carrier, cloud-phone, or PBX environment."
  },
  {
    number: "03",
    title: "Hear the experience",
    body: "Place a voice test before relying on the setup. No-answer, busy, unreachable, caller ID, voicemail, alerts, and rollback are verified as applicable."
  },
  {
    number: "04",
    title: "Activate proven capabilities",
    body: "Calls and team notifications can move forward independently. Outbound SMS remains a separate capability and may wait on carrier approval."
  }
];

function Price({ plan }: { plan: (typeof pricingPlans)[number] }) {
  return (
    <p className="mt-5 flex flex-wrap items-baseline gap-x-2 text-[#f4efe7]">
      {plan.monthlyPrefix ? (
        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#c7a15d]">
          {plan.monthlyPrefix}
        </span>
      ) : null}
      <span className="font-serif text-3xl font-semibold">{plan.monthly}</span>
    </p>
  );
}

export default function LandingPage() {
  return (
    <div className="public-site min-h-screen overflow-x-clip bg-[#050505] text-[#f4efe7]">
      <PublicNav />
      <main id="main-content">
        <section className="surface-grid relative isolate overflow-hidden border-b border-[#c7a15d]/15 bg-[#050505]">
          <div
            className="pointer-events-none absolute -right-48 -top-48 h-[34rem] w-[34rem] rounded-full bg-[#c7a15d]/10 blur-3xl"
            aria-hidden
          />
          <div className="relative mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[0.82fr_1.18fr] lg:items-center lg:px-8 lg:py-24">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 border border-[#c7a15d]/25 bg-[#c7a15d]/[0.06] px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#d8b46f]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#d8b46f]" aria-hidden />
                A connected workforce of approved AI roles
              </p>
              <h1 className="mt-7 font-serif text-5xl font-semibold uppercase leading-[0.95] tracking-[-0.04em] text-[#f4efe7] sm:text-6xl lg:text-7xl">
                AI Workers built around
                <span className="mt-2 block text-[#c7a15d]">how your business runs.</span>
              </h1>
              <p className="mt-7 max-w-xl text-base leading-8 text-[#cfc6b8] sm:text-lg">
                CapriLinks configures AI roles for customer communication and approved follow-through—starting with missed-call intake, expanding into live reception, and keeping people in control of commitments.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/packages"
                  className="inline-flex min-h-12 items-center justify-center gap-3 border border-[#d8b46f] bg-[#d8b46f] px-6 text-xs font-bold uppercase tracking-[0.16em] text-[#080705] transition-colors hover:bg-[#efcf8a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4efe7] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505] motion-reduce:transition-none"
                >
                  Explore packages
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
                <Link
                  href="#worker-system"
                  className="inline-flex min-h-12 items-center justify-center border border-[#6b5b42] px-6 text-xs font-bold uppercase tracking-[0.16em] text-[#f4efe7] transition-colors hover:border-[#c7a15d] hover:text-[#d8b46f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8b46f] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505] motion-reduce:transition-none"
                >
                  See the system
                </Link>
              </div>
              <p className="mt-6 max-w-lg text-xs leading-5 text-[#8f8578]">
                Managed activation is required. Runtime access follows the approved package, location, and tested configuration—not the marketing label alone.
              </p>
            </div>

            <div id="worker-system" className="scroll-mt-36">
              <WorkerSystemExplorer />
            </div>
          </div>
        </section>

        <section id="solutions" className="bg-[#eee8dd] px-4 py-20 text-[#100f0d] sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="grid gap-8 lg:grid-cols-[0.72fr_1.28fr] lg:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#9b7435]">
                  Start with the problem
                </p>
                <h2 className="mt-5 font-serif text-4xl font-semibold leading-tight tracking-[-0.03em] sm:text-5xl">
                  Deploy the right roles at the right depth.
                </h2>
              </div>
              <p className="max-w-2xl text-base leading-8 text-[#5d554b] lg:justify-self-end">
                CapriLinks is a connected system, but each package has a firm boundary. Caller-facing roles speak with one consistent voice; coordination roles work behind the conversation.
              </p>
            </div>

            <div className="mt-12 grid gap-px border border-[#2a2925] bg-[#2a2925] md:grid-cols-2">
              {solutionGroups.map(({ icon: Icon, eyebrow, title, description, roles }) => (
                <article key={title} className="bg-[#f6f0e6] p-6 sm:p-8">
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#9b7435]">
                      {eyebrow}
                    </p>
                    <Icon className="h-6 w-6 text-[#9b7435]" aria-hidden />
                  </div>
                  <h3 className="mt-7 font-serif text-2xl font-semibold">{title}</h3>
                  <p className="mt-3 max-w-xl text-sm leading-7 text-[#5d554b]">{description}</p>
                  <ul className="mt-6 flex flex-wrap gap-2" aria-label="Approved roles">
                    {roles.map((role) => (
                      <li key={role} className="border border-[#b58d45]/35 bg-[#eee6da] px-3 py-2 text-xs font-semibold text-[#5d4930]">
                        {role}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="profile" className="border-y border-[#c7a15d]/15 bg-[#080807] px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">
                One reviewed source of truth
              </p>
              <h2 className="mt-5 max-w-xl font-serif text-4xl font-semibold leading-tight tracking-[-0.03em] text-[#f4efe7] sm:text-5xl">
                Teach Your AI once. Keep every role inside the rules.
              </h2>
              <p className="mt-6 max-w-xl text-base leading-8 text-[#b8afa2]">
                Your Business AI Profile holds approved services, hours, policies, locations, people, source priorities, and escalation rules. Changes are reviewed before they shape a live experience.
              </p>
              <Link
                href="/how-it-works"
                className="mt-8 inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[0.16em] text-[#d8b46f] underline decoration-[#c7a15d]/55 underline-offset-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8b46f]"
              >
                How managed activation works
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>

            <div className="border border-[#c7a15d]/20 bg-[#0d0c0a] p-5 sm:p-7">
              <div className="flex items-center gap-3 border-b border-white/10 pb-5">
                <span className="flex h-11 w-11 items-center justify-center border border-[#c7a15d]/30 bg-[#c7a15d]/10 text-[#d8b46f]">
                  <BookOpenCheck className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h3 className="text-base font-semibold text-[#f4efe7]">Business AI Profile</h3>
                  <p className="mt-1 text-xs text-[#92887b]">Reviewed knowledge, rules, and ownership</p>
                </div>
              </div>
              <div className="grid gap-px bg-white/10 sm:grid-cols-2">
                {[
                  ["Business knowledge", "Hours, services, policies, locations, staff"],
                  ["Communication rules", "What may be said, collected, or escalated"],
                  ["Operational routing", "Who owns the next human action"],
                  ["Human oversight", "Where the AI must ask, stop, or hand off"]
                ].map(([title, body]) => (
                  <div key={title} className="bg-[#0d0c0a] px-4 py-5">
                    <p className="text-sm font-semibold text-[#eee8dd]">{title}</p>
                    <p className="mt-2 text-xs leading-5 text-[#958b7e]">{body}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {[
                  [PhoneCall, "AI calls", "Configured and voice-tested"],
                  [BellRing, "Team notifications", "Configured and verified"],
                  [ShieldCheck, "Outbound SMS", "Separate carrier approval"]
                ].map(([Icon, label, status]) => {
                  const StatusIcon = Icon as typeof PhoneCall;
                  return (
                    <div key={label as string} className="border border-white/10 bg-white/[0.025] p-3">
                      <StatusIcon className="h-4 w-4 text-[#c7a15d]" aria-hidden />
                      <p className="mt-3 text-xs font-semibold text-[#eee8dd]">{label as string}</p>
                      <p className="mt-1 text-[10px] leading-4 text-[#8e8477]">{status as string}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section id="deployment" className="bg-[#eee8dd] px-4 py-20 text-[#100f0d] sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#9b7435]">Deployment depth</p>
              <h2 className="mt-5 font-serif text-4xl font-semibold leading-tight tracking-[-0.03em] sm:text-5xl">
                Begin with the capability you need. Expand when the business is ready.
              </h2>
              <p className="mt-6 text-base leading-8 text-[#5d554b]">
                The packages define what the system may do. Managed setup, approval, and testing determine when each capability is ready to rely on.
              </p>
            </div>

            <div className="mt-12 grid gap-5 lg:grid-cols-3">
              {pricingPlans.map((plan) => (
                <article
                  key={plan.slug}
                  className="flex min-h-full flex-col border border-[#2a2925] bg-[#0b0a08] p-6 text-[#f4efe7] shadow-[0_24px_70px_rgba(16,15,13,0.12)]"
                >
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#c7a15d]">{plan.name}</p>
                    {plan.name === "Pro" ? (
                      <span className="border border-[#c7a15d]/35 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#d8b46f]">
                        Live answering
                      </span>
                    ) : null}
                  </div>
                  <Price plan={plan} />
                  <p className="mt-5 text-sm leading-7 text-[#cfc6b8]">{plan.publicFraming}</p>
                  <ul className="mt-6 flex-1 space-y-3 border-t border-white/10 pt-5">
                    {plan.features.slice(0, 4).map((feature) => (
                      <li key={feature} className="flex gap-3 text-xs leading-5 text-[#aaa093]">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#c7a15d]" aria-hidden />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={plan.selfServe ? `/setup?plan=${plan.slug}` : "/contact"}
                    className="mt-7 inline-flex min-h-11 items-center justify-between border-t border-[#c7a15d]/25 pt-5 text-xs font-bold uppercase tracking-[0.15em] text-[#d8b46f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8b46f]"
                  >
                    {plan.selfServe ? `Explore ${plan.name}` : "Scope Pro+"}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#090908] px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">Managed activation</p>
              <h2 className="mt-5 font-serif text-4xl font-semibold leading-tight text-[#f4efe7] sm:text-5xl">
                See the system take shape before it goes live.
              </h2>
              <p className="mt-6 text-base leading-8 text-[#b8afa2]">
                Activation is evidence-based: teach the system, connect the right phone path, hear a real test, and confirm each capability separately.
              </p>
            </div>
            <ol className="mt-12 grid gap-px border border-white/10 bg-white/10 md:grid-cols-2 lg:grid-cols-4">
              {activationSteps.map((step) => (
                <li key={step.number} className="bg-[#0c0b09] p-6">
                  <span className="font-serif text-3xl font-semibold text-[#655336]">{step.number}</span>
                  <h3 className="mt-8 text-base font-semibold text-[#f4efe7]">{step.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-[#a99f91]">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="border-t border-[#c7a15d]/20 bg-[#050505] px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">Build what the business needs next</p>
              <h2 className="mt-5 max-w-4xl font-serif text-4xl font-semibold uppercase leading-[1.02] tracking-[-0.03em] text-[#f4efe7] sm:text-6xl">
                Start focused. Expand with evidence.
              </h2>
              <p className="mt-6 max-w-2xl text-base leading-8 text-[#b8afa2]">
                Compare the package boundaries, then choose a managed activation path that fits the customer experience you actually need.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              <Link
                href="/get-started"
                className="inline-flex min-h-12 items-center justify-center gap-3 bg-[#d8b46f] px-6 text-xs font-bold uppercase tracking-[0.16em] text-[#080705] hover:bg-[#efcf8a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4efe7]"
              >
                Find your package
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link
                href="/contact"
                className="inline-flex min-h-12 items-center justify-center border border-[#6b5b42] px-6 text-xs font-bold uppercase tracking-[0.16em] text-[#f4efe7] hover:border-[#c7a15d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8b46f]"
              >
                Talk to CapriLinks
              </Link>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
