import Link from "next/link";
import { ArrowRight, Bell, CheckCircle2, Inbox, ListChecks, Settings2 } from "lucide-react";

import { CTASection, PublicPage } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { solutionItems } from "@/lib/site-data";

const serviceAreas = [
  {
    title: "Capture customer requests",
    description: "The AI Receptionist can answer a verified inbound phone path and save the transcript, summary, and intake record.",
    icon: Inbox
  },
  {
    title: "Keep human ownership clear",
    description: "Callbacks, booking, transfer, notifications, pricing, and service commitments stay with a person because no action tools are connected.",
    icon: Bell
  },
  {
    title: "See the complete role model",
    description: "Standard defines two Workers. Pro includes all five while clearly marking Customer Care and the three Pro additions as planned.",
    icon: ListChecks
  },
  {
    title: "Set up before launch",
    description: "Rules, routing, support level, and handoffs are reviewed before activation.",
    icon: Settings2
  }
];

export default function SolutionsPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">Solutions</p>
            <h1 className="mt-5 font-serif text-5xl font-semibold leading-[1.05] tracking-normal text-[#f4efe7] md:text-6xl">
              A managed response process from first call to next step.
            </h1>
            <p className="mt-6 text-base leading-8 text-[#cfc6b8]">
              CapriLinks gives customer-serving businesses a defined virtual front office. The current
              verified capability is bounded live phone intake; every planned role and human-control
              boundary is shown before purchase.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild className="bg-[#d8b46f] px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d]">
                <Link href="/packages">
                  Start Setup
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
              <Button asChild variant="ghost" className="text-[#f4efe7] hover:bg-[#c7a15d]/10 hover:text-[#d8b46f]">
                <Link href="/how-it-works">See How It Works</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#080807] text-[#f4efe7]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-[0.78fr_1.22fr] lg:items-start">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">What We Manage</p>
              <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight">
                Plain business problems, handled with a clearer system.
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {serviceAreas.map(({ title, description, icon: Icon }) => (
                <article key={title} className="rounded-3xl border border-[#2a2925] bg-[#0b0a08] p-6">
                  <Icon className="h-7 w-7 text-[#c7a15d]" aria-hidden />
                  <h3 className="mt-5 text-lg font-semibold text-[#f4efe7]">{title}</h3>
                  <p className="mt-3 text-sm leading-6 text-[#b8afa2]">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-[#c7a15d]/10 bg-[#080807]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">Service Areas</p>
            <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight text-[#f4efe7]">
              Choose the area that matches the problem your team feels most.
            </h2>
          </div>
          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {solutionItems.map((item) => (
              <Link
                key={item.slug}
                href={`/solutions/${item.slug}`}
                className="group flex min-h-full flex-col rounded-3xl border border-[#c7a15d]/18 bg-[#0b0a08] p-6 transition hover:border-[#c7a15d]/50"
              >
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c7a15d]">
                  Included in {item.tiers.join(", ")}
                </p>
                <h3 className="mt-3 font-serif text-2xl font-semibold text-[#f4efe7]">{item.title}</h3>
                <p className="mt-4 text-sm leading-6 text-[#b8afa2]">{item.description}</p>
                <div className="mt-6 space-y-3">
                  {item.capabilities.slice(0, 3).map((capability) => (
                    <div key={capability} className="flex items-start gap-2 text-sm text-[#eee8dd]">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#c7a15d]" aria-hidden />
                      {capability}
                    </div>
                  ))}
                </div>
                <span className="mt-8 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#d8b46f]">
                  Learn More
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <CTASection
        title="Not sure where the issue starts?"
        description="Start with setup. We help identify the customer requests, alerts, and follow-up paths that need the most attention."
      />
    </PublicPage>
  );
}
