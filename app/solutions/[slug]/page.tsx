import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";

import { CTASection, PublicPage } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { solutionItems } from "@/lib/site-data";

export function generateStaticParams() {
  return solutionItems.map((item) => ({ slug: item.slug }));
}

export default async function SolutionDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const solution = solutionItems.find((item) => item.slug === slug);

  if (!solution) {
    notFound();
  }

  return (
    <PublicPage>
      <section className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <Link href="/solutions" className="inline-flex items-center gap-2 text-sm text-[#b8afa2] hover:text-[#d8b46f]">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Solutions
          </Link>
          <div className="mt-10 grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">Service Area</p>
              <h1 className="mt-5 font-serif text-5xl font-semibold leading-[1.05] tracking-normal text-[#f4efe7] md:text-6xl">
                {solution.title}
              </h1>
              <p className="mt-6 text-base leading-8 text-[#cfc6b8]">{solution.description}</p>
            </div>
            <div className="rounded-[28px] border border-[#c7a15d]/18 bg-gradient-to-b from-[#12100c] to-[#0b0a08] p-6">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#d8b46f]">Best For</p>
              <p className="mt-4 text-xl leading-8 text-[#eee8dd]">{solution.helps}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#080807] text-[#f4efe7]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.75fr_1.25fr] lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">What It Handles</p>
            <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight">
              Practical support for daily customer work.
            </h2>
            <p className="mt-5 text-sm leading-7 text-[#a29f98]">{solution.profileConnection}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {solution.capabilities.map((capability) => (
              <div key={capability} className="flex items-start gap-3 rounded-3xl border border-[#2a2925] bg-[#0b0a08] p-6">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#c7a15d]" aria-hidden />
                <p className="text-base font-semibold text-[#f4efe7]">{capability}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-[#c7a15d]/10 bg-[#080807]">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-16 sm:px-6 lg:grid-cols-3 lg:px-8">
          {[
            ["Verify", "Every responsibility is configured, tested, and verified before it is activated for your business."],
            ["Separate ownership", "Each Worker has a distinct role, so responsibility never falls between people or systems."],
            ["Keep people in control", "A person owns every commitment, exception, or action without a verified tool and approval path."]
          ].map(([title, description]) => (
            <article key={title} className="border-l border-[#c7a15d]/30 pl-6">
              <h3 className="font-serif text-2xl font-semibold text-[#f4efe7]">{title}</h3>
              <p className="mt-3 text-sm leading-6 text-[#b8afa2]">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-[#080807] text-[#f4efe7]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 py-12 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">Next Step</p>
            <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight">See which package fits this need.</h2>
          </div>
          <Button asChild className="bg-[#100f0d] px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#f4efe7] hover:bg-[#2a241d]">
            <Link href="/pricing">
              View Pricing
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </section>

      <CTASection />
    </PublicPage>
  );
}
