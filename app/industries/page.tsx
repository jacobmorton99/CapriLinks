import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";

import { CTASection, PublicPage } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { industryItems } from "@/lib/site-data";

const examples = ["Restoration", "HVAC", "Plumbing", "Electrical"];

export default function IndustriesPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">Industries</p>
            <h1 className="mt-5 font-serif text-5xl font-semibold leading-[1.05] tracking-normal text-[#f4efe7] md:text-6xl">
              Built for businesses where customer response matters.
            </h1>
            <p className="mt-6 text-base leading-8 text-[#cfc6b8]">
              CapriLinks supports businesses across industries where calls, requests, scheduling,
              and follow-up shape the customer experience. Each setup is tailored so operating
              rules and customer promises stay specific to the business.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild className="bg-[#d8b46f] px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d]">
                <Link href="/packages">
                  Start Setup
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
              <Button asChild variant="ghost" className="text-[#f4efe7] hover:bg-[#c7a15d]/10 hover:text-[#d8b46f]">
                <Link href="/solutions">View Solutions</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#080807] text-[#f4efe7]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">Who It Fits</p>
            <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight">
              One operating pattern, configured for the realities of each trade.
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {examples.map((example) => (
              <div key={example} className="flex items-center gap-3 rounded-3xl border border-[#2a2925] bg-[#0b0a08] p-5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#c7a15d]" aria-hidden />
                <p className="text-sm font-semibold text-[#f4efe7]">{example}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-[#c7a15d]/10 bg-[#080807]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">Industry Examples</p>
            <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight text-[#f4efe7]">
              Start with your business type, then tailor the setup around your team.
            </h2>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {industryItems.map((item) => (
              <Link
                key={item.slug}
                href={`/industries/${item.slug}`}
                className="group flex min-h-full flex-col rounded-3xl border border-[#c7a15d]/18 bg-[#0b0a08] p-6 transition hover:-translate-y-1 hover:border-[#c7a15d]/50 hover:bg-[#11100d]"
              >
                <h3 className="font-serif text-2xl font-semibold text-[#f4efe7]">{item.title}</h3>
                <p className="mt-4 text-sm leading-6 text-[#b8afa2]">{item.description}</p>
                <div className="mt-6 flex flex-wrap gap-2">
                  {item.useCases.slice(0, 3).map((useCase) => (
                    <span key={useCase} className="rounded-full border border-[#c7a15d]/20 px-3 py-1 text-xs text-[#d8d0c2]">
                      {useCase}
                    </span>
                  ))}
                </div>
                <span className="mt-8 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#d8b46f]">
                  Explore
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <CTASection
        title="Your industry does not need to be complicated to explain."
        description="Start with the real requests customers send you every day. We shape the setup around those moments."
      />
    </PublicPage>
  );
}
