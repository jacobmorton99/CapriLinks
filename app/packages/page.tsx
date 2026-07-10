import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";

import { PublicPage } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { pricingPlans } from "@/lib/site-data";

const planDetails = [
  {
    name: "Standard",
    slug: "standard",
    bestFor: "Local businesses that need missed calls and new requests captured without adding complexity.",
    helpsWith: "Busy phones, after-hours requests, missed-call lead capture, and simple team alerts.",
    outcome: "A faster path from missed call to saved lead and team follow-up.",
    includes: ["Missed-call capture", "Lead alerts", "Missed-text handling", "Customer follow-up", "Managed Standard activation"],
    highlight: false
  },
  {
    name: "Pro",
    slug: "pro",
    bestFor: "Busier teams that need cleaner qualification, scheduling support, and customer handoffs.",
    helpsWith: "More detailed requests, lead routing, appointment intent, and escalation rules.",
    outcome: "More structured follow-up from first contact to the right next step.",
    includes: ["Everything in Standard", "AI Front Desk customer question handling", "Scheduling requests", "Lead routing", "Escalation support"],
    highlight: true
  },
  {
    name: "Pro+",
    slug: "pro_plus",
    bestFor: "Growing businesses with more locations, team roles, or operational follow-up needs.",
    helpsWith: "Workflow organization, reporting, priority support, and advanced routing logic.",
    outcome: "A more complete operating layer for customer conversations and follow-up.",
    includes: ["Everything in Pro", "Task organization", "Operational reporting", "Priority support", "Advanced routing rules"],
    highlight: false
  }
];

const shared = ["Setup review before activation", "Calls, texts, forms, and messages organized", "Team alerts and handoff rules", "Support as your setup goes live"];

export default function PackagesPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">Packages</p>
            <h1 className="mt-5 font-serif text-5xl font-semibold leading-[1.05] tracking-normal text-[#f4efe7] md:text-6xl">
              Choose the package that matches how your business handles customers.
            </h1>
            <p className="mt-6 text-base leading-8 text-[#cfc6b8]">
              Each package solves a different level of customer-work complexity. Pick the one that fits your business, then create your account and prepare your setup. You&apos;ll see full pricing before you pay anything.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild variant="outline" className="border-[#c7a15d]/25 bg-transparent text-[#e8e0d2] hover:bg-[#c7a15d]/10 hover:text-white">
                <Link href="/get-started">Not sure? Help Me Choose</Link>
              </Button>
              <Button asChild variant="ghost" className="text-[#f4efe7] hover:bg-[#c7a15d]/10 hover:text-[#d8b46f]">
                <Link href="/pricing">
                  View full pricing
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#eee8dd] text-[#100f0d]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-5 lg:grid-cols-3">
            {pricingPlans.map((plan) => {
              const detail = planDetails.find((item) => item.name === plan.name)!;

              return (
                <article
                  key={plan.name}
                  className={`relative flex min-h-full flex-col border bg-[#f6f0e6] p-6 ${
                    detail.highlight ? "border-[#b58d45] shadow-2xl shadow-[#100f0d]/10" : "border-[#d7cbbb]"
                  }`}
                >
                  {detail.highlight ? (
                    <span className="absolute right-5 top-5 border border-[#b58d45]/40 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9b7435]">
                      Most Popular
                    </span>
                  ) : null}
                  <h2 className="font-serif text-3xl font-semibold">{plan.name}</h2>
                  <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-[#9b7435]">Who it is for</p>
                  <p className="mt-2 text-sm leading-6 text-[#5d554b]">{detail.bestFor}</p>
                  <div className="mt-6 border-y border-[#d7cbbb] py-5">
                    <p className="text-4xl font-semibold tracking-tight">{plan.monthly}</p>
                    <p className="mt-1 text-sm text-[#7d7469]">{plan.setup} one-time</p>
                  </div>
                  <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#9b7435]">What it helps with</p>
                  <p className="mt-2 text-sm leading-6 text-[#5d554b]">{detail.helpsWith}</p>
                  <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#9b7435]">Included outcome</p>
                  <p className="mt-2 text-sm leading-6 text-[#5d554b]">{detail.outcome}</p>
                  <ul className="mt-6 flex-1 space-y-3">
                    {detail.includes.map((feature) => (
                      <li key={feature} className="flex items-start gap-3 text-sm text-[#2a241d]">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#b58d45]" aria-hidden />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Button asChild className="mt-8 bg-[#100f0d] px-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#f4efe7] hover:bg-[#2a241d]">
                    {plan.selfServe ? (
                      <Link href={`/setup?plan=${detail.slug}`}>
                        Start {plan.name} Setup
                        <ArrowRight className="h-4 w-4" aria-hidden />
                      </Link>
                    ) : (
                      <Link href="/contact">
                        Talk to Us
                        <ArrowRight className="h-4 w-4" aria-hidden />
                      </Link>
                    )}
                  </Button>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-y border-[#c7a15d]/10 bg-[#080807]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 pt-16 sm:px-6 lg:grid-cols-[0.72fr_1.28fr] lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">Every Package</p>
            <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight text-[#f4efe7]">
              The package changes the depth. The setup discipline stays the same.
            </h2>
          </div>
          <div className="grid gap-px border border-[#c7a15d]/18 bg-[#c7a15d]/18 sm:grid-cols-2">
            {shared.map((item) => (
              <div key={item} className="flex items-start gap-3 bg-[#0b0a08] p-5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#c7a15d]" aria-hidden />
                <p className="text-sm leading-6 text-[#eee8dd]">{item}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="mx-auto max-w-7xl border-t border-[#c7a15d]/15 px-4 pb-16 pt-6 sm:px-6 lg:px-8">
          <p className="text-sm leading-6 text-[#b8afa2]">
            <span className="font-semibold text-[#d8b46f]">Setup timeline:</span>{" "}
            Most standard setups are completed within a few business days after your business details are approved.
          </p>
          <p className="mt-2 text-sm leading-6 text-[#b8afa2]">
            Setup requests are reviewed before activation — we&apos;ll follow up to confirm your start date.
          </p>
        </div>
      </section>

      <section className="bg-[#eee8dd] text-[#100f0d]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#9b7435]">Which Package Fits?</p>
            <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight">
              Choose by the business problem, not by a list of technical features.
            </h2>
          </div>
          <div className="mt-10 grid gap-px border border-[#2a2925] bg-[#2a2925] md:grid-cols-3">
            {[
              ["Standard", "You need better capture and response when calls or requests are missed."],
              ["Pro", "You need cleaner scheduling, routing, qualification, and handoff support."],
              ["Pro+", "You need deeper organization, reporting, priority support, and more complex routing."]
            ].map(([title, description]) => (
              <article key={title} className="bg-[#0b0a08] p-6">
                <h3 className="text-lg font-semibold text-[#f4efe7]">{title}</h3>
                <p className="mt-3 text-sm leading-6 text-[#b8afa2]">{description}</p>
              </article>
            ))}
          </div>
          <div className="mt-8 rounded-xl border border-[#c7a15d]/18 bg-[#0b0a08] p-5">
            <p className="text-sm font-semibold text-[#f4efe7]">Not sure which package fits?</p>
            <p className="mt-1 text-sm leading-6 text-[#b8afa2]">
              The package recommendation helper is optional. If you already know what you want, choose a package directly above.
            </p>
            <Button asChild variant="outline" className="mt-4">
              <Link href="/get-started">Help Me Choose</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="border-t border-[#c7a15d]/10 bg-[#080807]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 py-16 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div>
            <h2 className="max-w-2xl font-serif text-3xl font-semibold leading-tight tracking-normal text-[#f4efe7] md:text-4xl">
              Want to see the numbers side by side?
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#b8afa2]">
              Full monthly pricing, setup fees, and billing details are on the pricing page.
            </p>
          </div>
          <Button asChild variant="outline" className="border-[#c7a15d]/40 bg-transparent px-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#d8b46f] hover:bg-[#c7a15d]/10">
            <Link href="/pricing">
              View Pricing
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </section>
    </PublicPage>
  );
}
