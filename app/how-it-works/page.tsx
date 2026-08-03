import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";

import { CTASection, PublicPage } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { PUBLIC_CUSTOMER_JOURNEY } from "@/lib/customer-journey";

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
              From package choice to a verified go-live.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-[#cfc6b8]">
              Experience the package in your business context, complete one
              approved setup per location, and test every applicable path before
              customers depend on it.
            </p>
            <p className="mt-6 max-w-3xl text-sm font-medium leading-7 text-[#d8b46f]">
              {PUBLIC_CUSTOMER_JOURNEY.map((stage) => stage.title).join(" → ")}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild className="bg-[#d8b46f] px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d]">
                <Link href="/packages">
                  Choose a Package
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
              <Button asChild variant="ghost" className="text-[#f4efe7] hover:bg-[#c7a15d]/10 hover:text-[#d8b46f]">
                <Link href="/pricing">Compare Pricing</Link>
              </Button>
            </div>
          </div>
          <div className="rounded-[28px] border border-[#c7a15d]/18 bg-gradient-to-b from-[#12100c] to-[#0b0a08] p-6 shadow-2xl shadow-black/30">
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

      <section className="bg-[#080807] text-[#f4efe7]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">Managed Onboarding</p>
            <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight md:text-5xl">
              Seven clear stages. One location-specific activation.
            </h2>
          </div>
          <div className="mt-12 overflow-hidden border border-[#2a2925]">
            {PUBLIC_CUSTOMER_JOURNEY.map((step, index) => (
              <article
                key={step.title}
                className="grid gap-4 border-b border-[#2a2925] bg-[#0b0a08] p-6 last:border-b-0 transition hover:bg-[#11100d] md:grid-cols-[0.12fr_0.3fr_0.58fr] md:items-start"
              >
                <p className="font-serif text-3xl text-[#c7a15d]">
                  {String(index + 1).padStart(2, "0")}
                </p>
                <h3 className="text-lg font-semibold text-[#f4efe7]">{step.title}</h3>
                <p className="text-sm leading-6 text-[#b8afa2]">{step.description}</p>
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
