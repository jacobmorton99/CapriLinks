import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";

import { CTASection, PublicPage } from "@/components/public-shell";
import { Button } from "@/components/ui/button";

const setupSteps = [
  {
    number: "01",
    title: "Teach Your AI",
    description: "Build the reviewed Business AI Profile with services, hours, locations, policies, people, and rules."
  },
  {
    number: "02",
    title: "Choose the support level",
    description: "Standard, Pro, and Enterprise define how much request capture, lead response, routing, and follow-up support you need."
  },
  {
    number: "03",
    title: "Identify the phone environment",
    description: "We determine whether the number uses mobile, landline, cable or fiber, cloud phone, PBX, or another setup before selecting instructions."
  },
  {
    number: "04",
    title: "Connect the existing number",
    description: "Your current number stays public. A supported no-answer, conditional, cloud-phone, PBX, or SIP rule routes calls to a hidden CapriLinks destination."
  },
  {
    number: "05",
    title: "Test voice before activation",
    description: "We verify the applicable no-answer, busy, unreachable, caller-ID, voicemail, notification, lead, disclosure, and rollback paths."
  },
  {
    number: "06",
    title: "Activate proven capabilities",
    description: "Voice and team alerts can go live when verified. Outbound SMS remains separate and may wait on carrier approval."
  }
];

const readinessItems = [
  "Services, locations, and hours are clear",
  "Lead and request types are organized",
  "Team alerts are routed to the right people",
  "Urgent handoffs are reviewed before launch",
  "Follow-up expectations are documented",
  "Activation is tested before customers rely on it"
];

export default function HowItWorksPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[0.95fr_1.05fr] lg:px-8 lg:py-24">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">How It Works</p>
            <h1 className="mt-5 max-w-3xl font-serif text-5xl font-semibold leading-[1.05] tracking-normal text-[#f4efe7] md:text-6xl">
              A managed setup process before customer work depends on it.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-[#cfc6b8]">
              CapriLinks is set up around your real customer requests, team roles, and follow-up rules. The goal is a cleaner business process, not another tool your team has to figure out alone.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild className="bg-[#d8b46f] px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d]">
                <Link href="/packages">
                  Start Setup
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
              <Button asChild variant="ghost" className="text-[#f4efe7] hover:bg-[#c7a15d]/10 hover:text-[#d8b46f]">
                <Link href="/pricing">Compare Pricing</Link>
              </Button>
            </div>
          </div>
          <div className="border border-[#c7a15d]/18 bg-[#0b0a08] p-6 shadow-2xl shadow-black/30">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#d8b46f]">Setup Readiness</p>
            <div className="mt-6 space-y-4">
              {readinessItems.map((item) => (
                <div key={item} className="flex items-start gap-3 border-b border-[#c7a15d]/10 pb-4 last:border-0 last:pb-0">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#c7a15d]" aria-hidden />
                  <p className="text-sm leading-6 text-[#eee8dd]">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#eee8dd] text-[#100f0d]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#9b7435]">Managed Onboarding</p>
            <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight md:text-5xl">
              From scattered requests to a clearer operating rhythm.
            </h2>
          </div>
          <div className="mt-12 grid gap-px border border-[#2a2925] bg-[#2a2925] md:grid-cols-2 lg:grid-cols-3">
            {setupSteps.map((step) => (
              <article key={step.number} className="bg-[#0b0a08] p-6">
                <p className="font-serif text-3xl text-[#c7a15d]">{step.number}</p>
                <h3 className="mt-5 text-lg font-semibold text-[#f4efe7]">{step.title}</h3>
                <p className="mt-3 text-sm leading-6 text-[#b8afa2]">{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-[#c7a15d]/10 bg-[#080807]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-3 lg:px-8">
          {[
            ["Customer requests", "Missed calls and supported messages are treated as business work that needs capture, routing, and follow-up."],
            ["Team alerts", "The right team members know what happened, why it matters, and what needs attention next."],
            ["Activation support", "Your setup is reviewed and tested before it becomes part of the customer experience."]
          ].map(([title, description]) => (
            <div key={title} className="border-l border-[#c7a15d]/30 pl-6">
              <h3 className="font-serif text-2xl font-semibold text-[#f4efe7]">{title}</h3>
              <p className="mt-3 text-sm leading-6 text-[#b8afa2]">{description}</p>
            </div>
          ))}
        </div>
      </section>

      <CTASection />
    </PublicPage>
  );
}
