import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, CircleCheck, MoveDown } from "lucide-react";

import { PublicFooter, PublicNav } from "@/components/public-shell";
import { WorkerSystemExplorer } from "@/components/worker-system-explorer";
import { pricingPlans } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "AI Workers Built Around Your Business | CapriLinks",
  description:
    "CapriLinks configures approved AI roles for missed-call intake, live reception, lead coordination, and scoped operational follow-through."
};

const outcomes = [
  ["01", "Customer access", "Every customer gets a clear next step."],
  ["02", "Lead handling", "Useful context reaches the right person."],
  ["03", "Follow-through", "Approved work keeps moving after the call."],
  ["04", "Operations", "Ownership and handoffs stay visible."]
] as const;

const solutions = [
  {
    number: "01",
    eyebrow: "Access",
    title: "Be easier to reach.",
    body: "Start with dependable missed-call intake or add a live AI Receptionist when your business is ready. CapriLinks keeps your existing public number and configures the call path behind it.",
    detail: "Missed-call intake · Live reception · Voice-tested routing",
    href: "/solutions/communication-hub"
  },
  {
    number: "02",
    eyebrow: "Growth",
    title: "Turn conversations into usable context.",
    body: "Approved intake can collect the information your team needs, organize the opportunity, and support a clear human handoff without making promises outside your rules.",
    detail: "Lead capture · Qualification support · Human handoff",
    href: "/solutions/ai-front-desk"
  },
  {
    number: "03",
    eyebrow: "Follow-through",
    title: "Keep the next step from disappearing.",
    body: "Scoped AI Workers can support reminders, scheduling coordination, CRM updates, and follow-up around the process you approve.",
    detail: "Reminders · Scheduling support · CRM support",
    href: "/solutions/ai-business-operations"
  },
  {
    number: "04",
    eyebrow: "Operations",
    title: "Connect the work behind the conversation.",
    body: "Pro+ is shaped around the operating process: defined responsibilities, controlled handoffs, and the human checkpoints your business requires.",
    detail: "Scoped roles · Defined ownership · Managed activation",
    href: "/solutions"
  }
] as const;

const profilePrinciples = [
  ["Grounded", "Services, hours, policies, locations, and approved source material."],
  ["Controlled", "Clear rules for what AI Workers may say, collect, route, or escalate."],
  ["Connected", "One reviewed profile can guide every approved role in the system."],
  ["Available", "Your team can review the setup and request managed changes as the business evolves."]
] as const;

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-[#d8b15d]">
      {children}
    </p>
  );
}

export default function LandingPage() {
  return (
    <div className="public-site min-h-screen overflow-x-clip bg-[#060606] text-[#f5f5f1]">
      <PublicNav />
      <main id="main-content">
        <section className="border-b border-[#232323]">
          <div className="mx-auto grid max-w-[1560px] lg:min-h-[690px] lg:grid-cols-[0.86fr_1.14fr]">
            <div className="flex flex-col justify-center border-b border-[#232323] px-4 py-20 sm:px-6 sm:py-24 lg:border-b-0 lg:border-r lg:px-9 lg:py-28 xl:px-14">
              <div className="max-w-2xl">
                <p className="inline-flex items-center gap-2 rounded-full border border-[#35312c] bg-[#0d0d0d] px-3 py-2 text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-[#c9c7c1]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#d8b15d]" aria-hidden />
                  A connected workforce of AI Workers
                </p>
                <h1 className="mt-8 text-[clamp(3.15rem,6.2vw,6.5rem)] font-medium uppercase leading-[0.84] tracking-[-0.075em]">
                  AI Workers built around
                  <span className="mt-2 block text-[#716d66]">how your business runs.</span>
                </h1>
                <p className="mt-8 max-w-xl text-sm leading-7 text-[#a29f98] sm:text-base sm:leading-8">
                  CapriLinks configures customer communication and approved operational support around your business knowledge, rules, and people—so every role works from the same reviewed source of truth.
                </p>
                <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                  <Link href="/packages" className="inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-[#d8b15d] px-6 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[#111111] transition hover:bg-[#efd18d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#060606]">
                    Explore packages
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                  <Link href="#worker-system" className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#35312c] px-6 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[#f5f5f1] transition hover:border-[#d8b15d] hover:text-[#efd18d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d]">
                    See the system
                  </Link>
                </div>
              </div>
            </div>
            <div id="worker-system" className="scroll-mt-24 bg-[#090909] p-4 sm:p-6 lg:flex lg:items-center lg:p-9 xl:p-14">
              <WorkerSystemExplorer />
            </div>
          </div>

          <div className="mx-auto grid max-w-[1560px] border-t border-[#232323] sm:grid-cols-2 xl:grid-cols-4">
            {outcomes.map(([number, title, body], index) => (
              <article key={number} className={`min-h-40 px-4 py-7 sm:px-6 lg:px-9 ${index ? "border-t border-[#232323] sm:border-l sm:border-t-0" : ""} ${index === 2 ? "sm:border-t xl:border-t-0" : ""}`}>
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="text-sm font-medium text-[#f5f5f1]">{title}</h2>
                  <span className="text-[0.56rem] tracking-[0.18em] text-[#716d66]">{number}</span>
                </div>
                <p className="mt-8 max-w-xs text-xs leading-5 text-[#8d8982]">{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="solutions" className="mx-auto max-w-[1560px] border-x border-[#232323]">
          <div className="grid border-b border-[#232323] lg:grid-cols-[0.38fr_0.62fr]">
            <div className="px-4 py-16 sm:px-6 lg:border-r lg:border-[#232323] lg:px-9 lg:py-24 xl:px-14">
              <SectionLabel>Built around the work</SectionLabel>
              <h2 className="mt-6 max-w-lg text-4xl font-medium uppercase leading-[0.92] tracking-[-0.055em] sm:text-5xl lg:text-6xl">
                One system. Four business outcomes.
              </h2>
            </div>
            <div className="flex items-end px-4 pb-16 sm:px-6 lg:px-9 lg:py-24 xl:px-14">
              <p className="max-w-2xl text-sm leading-7 text-[#a29f98] sm:text-base sm:leading-8">
                Begin with the communication capability you need today. Add connected roles only when their boundaries, ownership, and activation path are defined.
              </p>
            </div>
          </div>

          <div>
            {solutions.map((solution) => (
              <article key={solution.number} className="group grid border-b border-[#232323] transition-colors hover:bg-[#0a0a0a] md:grid-cols-[7.5rem_0.7fr_1fr] lg:grid-cols-[9rem_0.68fr_1fr]">
                <div className="flex items-start justify-between border-b border-[#232323] px-4 py-8 md:block md:border-b-0 md:border-r sm:px-6 lg:px-9 lg:py-12">
                  <span className="text-xs tracking-[0.2em] text-[#716d66]">{solution.number}</span>
                  <p className="text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-[#d8b15d] md:mt-16">{solution.eyebrow}</p>
                </div>
                <div className="border-b border-[#232323] px-4 py-8 sm:px-6 md:border-b-0 md:border-r lg:px-9 lg:py-12 xl:px-14">
                  <h3 className="max-w-md text-3xl font-medium leading-[0.95] tracking-[-0.045em] sm:text-4xl lg:text-5xl">{solution.title}</h3>
                </div>
                <div className="flex flex-col justify-between px-4 py-8 sm:px-6 lg:px-9 lg:py-12 xl:px-14">
                  <p className="max-w-xl text-sm leading-7 text-[#a29f98]">{solution.body}</p>
                  <div className="mt-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                    <p className="text-[0.58rem] uppercase leading-5 tracking-[0.16em] text-[#716d66]">{solution.detail}</p>
                    <Link href={solution.href} className="inline-flex items-center gap-2 self-start text-[0.62rem] font-bold uppercase tracking-[0.14em] text-[#d8b15d] hover:text-[#efd18d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d]">
                      Explore <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="profile" className="border-b border-[#232323] bg-[#0d0d0d]">
          <div className="mx-auto grid max-w-[1560px] lg:grid-cols-2">
            <div className="border-b border-[#232323] px-4 py-20 sm:px-6 lg:border-b-0 lg:border-r lg:px-9 lg:py-28 xl:px-14">
              <SectionLabel>Your Business AI Profile</SectionLabel>
              <h2 className="mt-7 max-w-2xl text-4xl font-medium uppercase leading-[0.9] tracking-[-0.06em] sm:text-6xl xl:text-7xl">
                The context every AI Worker works from.
              </h2>
              <p className="mt-8 max-w-xl text-sm leading-7 text-[#a29f98] sm:text-base sm:leading-8">
                Teach Your AI captures the reviewed business knowledge and operating rules that shape approved customer conversations and handoffs.
              </p>
              <Link href="/how-it-works" className="mt-10 inline-flex items-center gap-3 rounded-full border border-[#d8b15d] px-6 py-3.5 text-[0.64rem] font-bold uppercase tracking-[0.14em] text-[#efd18d] hover:bg-[#d8b15d] hover:text-[#111111] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d]">
                See how activation works <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
            <div className="divide-y divide-[#232323]">
              {profilePrinciples.map(([title, body], index) => (
                <article key={title} className="grid min-h-40 grid-cols-[auto_1fr] gap-6 px-4 py-8 sm:px-6 lg:px-9 lg:py-10 xl:px-14">
                  <span className="mt-1 text-[0.58rem] tracking-[0.18em] text-[#716d66]">0{index + 1}</span>
                  <div>
                    <h3 className="text-2xl font-medium tracking-[-0.035em] sm:text-3xl">{title}</h3>
                    <p className="mt-4 max-w-lg text-sm leading-7 text-[#a29f98]">{body}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="plans" className="border-b border-[#232323]">
          <div className="mx-auto max-w-[1560px] px-4 py-20 sm:px-6 lg:px-9 lg:py-28 xl:px-14">
            <div className="grid gap-8 lg:grid-cols-2 lg:items-end">
              <div>
                <SectionLabel>Deployment depth</SectionLabel>
                <h2 className="mt-6 max-w-3xl text-4xl font-medium uppercase leading-[0.9] tracking-[-0.06em] sm:text-6xl xl:text-7xl">
                  Choose where the system begins.
                </h2>
              </div>
              <p className="max-w-xl text-sm leading-7 text-[#a29f98] lg:justify-self-end">
                Every package has a firm boundary. Managed setup, approval, and testing determine when each capability is ready to rely on.
              </p>
            </div>

            <div className="mt-14 grid border border-[#35312c] lg:grid-cols-3">
              {pricingPlans.map((plan, index) => (
                <article key={plan.slug} className={`flex min-h-[34rem] flex-col bg-[#0d0d0d] p-6 sm:p-8 ${index ? "border-t border-[#35312c] lg:border-l lg:border-t-0" : ""} ${plan.name === "Pro" ? "relative bg-[#111111] before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-[#d8b15d]" : ""}`}>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-[#d8b15d]">{plan.name}</p>
                      <p className="mt-3 text-[0.62rem] uppercase tracking-[0.15em] text-[#716d66]">0{index + 1}</p>
                    </div>
                    {plan.name === "Pro" ? <span className="rounded-full border border-[#d8b15d]/50 px-3 py-1 text-[0.52rem] font-semibold uppercase tracking-[0.14em] text-[#efd18d]">Live answering</span> : null}
                  </div>
                  <p className="mt-10 flex flex-wrap items-baseline gap-2">
                    {plan.monthlyPrefix ? <span className="text-[0.58rem] font-semibold uppercase tracking-[0.16em] text-[#a29f98]">{plan.monthlyPrefix}</span> : null}
                    <span className="text-4xl font-medium tracking-[-0.05em] sm:text-5xl">{plan.monthly}</span>
                  </p>
                  <p className="mt-6 min-h-20 text-sm leading-7 text-[#a29f98]">{plan.publicFraming}</p>
                  <ul className="mt-7 flex-1 space-y-4 border-t border-[#232323] pt-7">
                    {plan.features.slice(0, 4).map((feature) => (
                      <li key={feature} className="flex gap-3 text-xs leading-5 text-[#c9c7c1]">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d8b15d]" aria-hidden />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Link href={plan.selfServe ? `/setup?plan=${plan.slug}` : "/contact"} className={`mt-8 inline-flex min-h-12 items-center justify-between rounded-full px-5 text-[0.62rem] font-bold uppercase tracking-[0.14em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d] ${plan.name === "Pro" ? "bg-[#d8b15d] text-[#111111] hover:bg-[#efd18d]" : "border border-[#35312c] text-[#f5f5f1] hover:border-[#d8b15d] hover:text-[#efd18d]"}`}>
                    {plan.selfServe ? `Explore ${plan.name}` : "Scope Pro+"}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden bg-[#090909]">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_75%_40%,rgba(216,177,93,0.1),transparent_35%)]" aria-hidden />
          <div className="relative mx-auto grid max-w-[1560px] gap-12 px-4 py-24 sm:px-6 sm:py-32 lg:grid-cols-[1fr_auto] lg:items-end lg:px-9 xl:px-14">
            <div>
              <div className="flex items-center gap-3 text-[#d8b15d]">
                <CircleCheck className="h-4 w-4" aria-hidden />
                <SectionLabel>Build the right starting point</SectionLabel>
              </div>
              <h2 className="mt-8 max-w-6xl text-[clamp(3.5rem,8vw,8.5rem)] font-medium uppercase leading-[0.82] tracking-[-0.075em]">
                Start focused.
                <span className="block text-[#716d66]">Expand with evidence.</span>
              </h2>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              <Link href="/packages" className="inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-[#d8b15d] px-6 text-[0.66rem] font-bold uppercase tracking-[0.14em] text-[#111111] hover:bg-[#efd18d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d]">
                Find your package <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link href="/contact" className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#35312c] px-6 text-[0.66rem] font-bold uppercase tracking-[0.14em] text-[#f5f5f1] hover:border-[#d8b15d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d]">
                Talk to CapriLinks
              </Link>
            </div>
          </div>
          <div className="mx-auto flex max-w-[1560px] items-center justify-center border-t border-[#232323] py-5 text-[#716d66]" aria-hidden>
            <MoveDown className="h-4 w-4" />
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
