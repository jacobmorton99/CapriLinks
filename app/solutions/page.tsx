import Link from "next/link";
import { ArrowRight, Bell, CheckCircle2, Inbox, ListChecks, Settings2 } from "lucide-react";

import { CTASection, PublicPage } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { solutionItems } from "@/lib/site-data";

const serviceAreas = [
  {
    title: "Capture customer requests",
    description: "Missed calls and supported messages are collected so new work is not buried in separate places.",
    icon: Inbox
  },
  {
    title: "Alert the right people",
    description: "Important requests reach the team members who can respond, approve a next step, or follow up.",
    icon: Bell
  },
  {
    title: "Organize next steps",
    description: "Leads and agreed next steps stay connected to the customer request; Pro+ can add scoped task and reminder support.",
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
              The customer work your team cannot afford to lose.
            </h1>
            <p className="mt-6 text-base leading-8 text-[#cfc6b8]">
              CapriLinks helps service businesses capture requests, route leads, notify the right people, and keep follow-up moving without turning the homepage into a technical product spec.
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

      <section className="bg-[#eee8dd] text-[#100f0d]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-[0.78fr_1.22fr] lg:items-start">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#9b7435]">What We Manage</p>
              <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight">
                Plain business problems, handled with a clearer system.
              </h2>
            </div>
            <div className="grid gap-px border border-[#2a2925] bg-[#2a2925] sm:grid-cols-2">
              {serviceAreas.map(({ title, description, icon: Icon }) => (
                <article key={title} className="bg-[#0b0a08] p-6">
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
                className="group flex min-h-full flex-col border border-[#c7a15d]/18 bg-[#0b0a08] p-6 transition hover:border-[#c7a15d]/50"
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
