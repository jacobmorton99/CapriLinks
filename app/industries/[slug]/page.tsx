import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";

import { CTASection, PublicPage } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { industryItems } from "@/lib/site-data";

export function generateStaticParams() {
  return industryItems.map((item) => ({ slug: item.slug }));
}

export default async function IndustryDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const industry = industryItems.find((item) => item.slug === slug);

  if (!industry) {
    notFound();
  }

  return (
    <PublicPage>
      <section className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <Link href="/industries" className="inline-flex items-center gap-2 text-sm text-[#b8afa2] hover:text-[#d8b46f]">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Industries
          </Link>
          <div className="mt-10 grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">Industry Fit</p>
              <h1 className="mt-5 font-serif text-5xl font-semibold leading-[1.05] tracking-normal text-[#f4efe7] md:text-6xl">
                {industry.title}
              </h1>
              <p className="mt-6 text-base leading-8 text-[#cfc6b8]">{industry.description}</p>
            </div>
            <div className="rounded-[28px] border border-[#c7a15d]/18 bg-gradient-to-b from-[#12100c] to-[#0b0a08] p-6">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#d8b46f]">Common Requests</p>
              <div className="mt-5 space-y-3">
                {industry.useCases.map((useCase) => (
                  <div key={useCase} className="flex items-start gap-3 text-sm leading-6 text-[#eee8dd]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#c7a15d]" aria-hidden />
                    {useCase}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#080807] text-[#f4efe7]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">How We Help</p>
            <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight">
              The setup follows the way your customers ask for help.
            </h2>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              ["Request intake", "Capture the information your team needs before a lead or service request gets cold."],
              ["Team routing", "Send alerts to the person or role responsible for the next step."],
              ["Follow-up visibility", "Keep customer work moving after the first response, estimate, appointment, or handoff."]
            ].map(([title, description]) => (
              <article key={title} className="rounded-3xl border border-[#2a2925] bg-[#0b0a08] p-6">
                <h3 className="text-lg font-semibold text-[#f4efe7]">{title}</h3>
                <p className="mt-3 text-sm leading-6 text-[#b8afa2]">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-[#c7a15d]/10 bg-[#080807]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 py-12 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">Package Fit</p>
            <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight text-[#f4efe7]">
              Standard, Pro, or Enterprise depends on request volume and operational complexity.
            </h2>
          </div>
          <Button asChild className="bg-[#d8b46f] px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d]">
            <Link href="/packages">
              Compare Packages
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </section>

      <CTASection />
    </PublicPage>
  );
}
