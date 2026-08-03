import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";

import {
  DemoPackageButton,
  PackageDemoExplorer,
  PackageDemoProvider
} from "@/components/package-demo-explorer";
import { PackageWorkerRoster } from "@/components/package-worker-roster";
import { PackageSelectLink } from "@/components/package-select-link";
import { PublicPage } from "@/components/public-shell";
import { TrackPageView } from "@/components/track-page-view";
import { Button } from "@/components/ui/button";
import { pricingPlans } from "@/lib/site-data";

const shared = [
  "Managed review before activation",
  "Business-approved responses and rules",
  "Team contacts and reviewed escalation rules",
  "Capability-specific testing before go-live"
];

export default function PackagesPage() {
  return (
    <PublicPage>
      <TrackPageView eventName="packages_viewed" />
      <section className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">Packages</p>
            <h1 className="mt-5 font-serif text-5xl font-semibold leading-[1.05] tracking-normal text-[#f4efe7] md:text-6xl">
              Choose how much of your front office CapriLinks manages.
            </h1>
            <p className="mt-6 text-base leading-8 text-[#cfc6b8]">
              Standard includes the Receptionist and Customer Care roles. Pro includes all five roles.
              Expand each Worker to see its distinct ownership, what is verified today, and what remains
              planned before you choose a package.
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

      <PackageDemoProvider>
        <section className="bg-[#080807] text-[#f4efe7]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="grid gap-5 lg:grid-cols-3">
              {pricingPlans.map((plan) => {
                const highlight = plan.slug === "pro";

                return (
                  <article
                    key={plan.slug}
                    className={`relative flex min-h-full flex-col overflow-hidden rounded-[2rem] border bg-[#0b0a08] p-6 ${
                      highlight ? "border-[#b58d45] shadow-2xl shadow-[#100f0d]/10" : "border-[#2a2925]"
                    }`}
                  >
                    {highlight ? (
                      <span className="absolute right-5 top-5 rounded-full border border-[#b58d45]/40 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c7a15d]">
                        Managed follow-through
                      </span>
                    ) : null}
                    <h2 className="font-serif text-3xl font-semibold">{plan.name}</h2>
                    <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-[#c7a15d]">Who it is for</p>
                    <p className="mt-2 text-sm leading-6 text-[#a29f98]">{plan.bestFor}</p>
                    <div className="mt-6 border-y border-[#2a2925] py-5">
                      <p className="text-4xl font-semibold tracking-tight">
                        {plan.monthlyPrefix ? `${plan.monthlyPrefix} ` : ""}{plan.monthly}
                      </p>
                      <p className="mt-1 text-sm text-[#7d7469]">{plan.setup} one-time</p>
                    </div>
                    <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#c7a15d]">What it helps with</p>
                    <p className="mt-2 text-sm leading-6 text-[#a29f98]">{plan.helpsWith}</p>
                    <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#c7a15d]">Included outcome</p>
                    <p className="mt-2 text-sm leading-6 text-[#a29f98]">{plan.outcome}</p>
                    <ul className="mt-6 flex-1 space-y-3">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-3 text-sm text-[#cfc6b8]">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#b58d45]" aria-hidden />
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-8 grid gap-3">
                      <DemoPackageButton planSlug={plan.slug} planName={plan.name} />
                      <Button asChild className="bg-[#100f0d] px-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#f4efe7] hover:bg-[#2a241d]">
                        <PackageSelectLink planSlug={plan.slug} href={`/setup?plan=${plan.slug}`}>
                          Review {plan.name}
                          <ArrowRight className="h-4 w-4" aria-hidden />
                        </PackageSelectLink>
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <PackageDemoExplorer />
      </PackageDemoProvider>

      <section className="bg-[#080807] text-[#f4efe7]" id="workers">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">What&apos;s Included</p>
            <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight">
              See exactly who handles your customers, role by role.
            </h2>
            <p className="mt-4 text-sm leading-6 text-[#b8afa2]">
              Standard has two defined Workers. Pro includes those two and adds Follow-Up, Office Manager,
              and Dispatcher. A roster assignment is not a claim that a planned Worker is already operational.
            </p>
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-3">
            {pricingPlans.map((plan) => (
              <div key={plan.slug}>
                <h3 className="font-serif text-xl font-semibold text-[#f4efe7]">{plan.name}</h3>
                <p className="mt-2 text-xs leading-5 text-[#8f877c]">
                  {plan.workers.length
                    ? `${plan.workers.length} ${plan.workers.length === 1 ? "Worker" : "Workers"}`
                    : "Worker assignments are contract-defined."}
                </p>
                {plan.workers.length ? (
                  <PackageWorkerRoster workers={plan.workers} className="mt-4" />
                ) : (
                  <p className="mt-4 rounded-2xl border border-[#2a2925] bg-[#0b0a08] p-4 text-sm leading-6 text-[#a29f98]">
                    Enterprise has no fixed public Worker roster. The confirmed engagement defines assignments, responsibilities, and availability.
                  </p>
                )}
              </div>
            ))}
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
          <div className="grid gap-4 sm:grid-cols-2">
            {shared.map((item) => (
              <div key={item} className="flex items-start gap-3 rounded-3xl border border-[#c7a15d]/18 bg-[#0b0a08] p-5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#c7a15d]" aria-hidden />
                <p className="text-sm leading-6 text-[#eee8dd]">{item}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="mx-auto max-w-7xl border-t border-[#c7a15d]/15 px-4 pb-16 pt-6 sm:px-6 lg:px-8">
          <p className="text-sm leading-6 text-[#b8afa2]">
            <span className="font-semibold text-[#d8b46f]">Setup timeline:</span>{" "}
            Activation timing depends on profile review, the phone environment, carrier or provider steps, and the required verification evidence.
          </p>
          <p className="mt-2 text-sm leading-6 text-[#b8afa2]">
            Setup requests are reviewed before activation — we&apos;ll follow up to confirm your start date.
          </p>
        </div>
      </section>

      <section className="bg-[#080807] text-[#f4efe7]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">Which Package Fits?</p>
            <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight">
              Choose by the business problem, not by a list of technical features.
            </h2>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {pricingPlans.map((plan) => (
              <article key={plan.slug} className="rounded-3xl border border-[#2a2925] bg-[#0b0a08] p-6">
                <h3 className="text-lg font-semibold text-[#f4efe7]">{plan.name}</h3>
                <p className="mt-3 text-sm leading-6 text-[#b8afa2]">{plan.publicFraming}</p>
              </article>
            ))}
          </div>
          <div className="mt-8 rounded-3xl border border-[#c7a15d]/18 bg-[#0b0a08] p-5">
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
