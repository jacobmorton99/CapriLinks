import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";

import { CTASection, PublicPage } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { resourceItems } from "@/lib/site-data";

export function generateStaticParams() {
  return resourceItems.map((item) => ({ slug: item.slug }));
}

export default async function ResourceDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const resource = resourceItems.find((item) => item.slug === slug);

  if (!resource) {
    notFound();
  }

  return (
    <PublicPage>
      <section className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <Link href="/resources" className="inline-flex items-center gap-2 text-sm text-[#b8afa2] hover:text-[#d8b46f]">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Resources
          </Link>
          <div className="mt-10 max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">Guide</p>
            <h1 className="mt-5 font-serif text-5xl font-semibold leading-[1.05] tracking-normal text-[#f4efe7] md:text-6xl">
              {resource.title}
            </h1>
            <p className="mt-6 text-base leading-8 text-[#cfc6b8]">{resource.description}</p>
          </div>
        </div>
      </section>

      <section className="bg-[#eee8dd] text-[#100f0d]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.75fr_1.25fr] lg:px-8">
          <aside>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#9b7435]">Overview</p>
            <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight">
              A short guide for serious setup decisions.
            </h2>
            <p className="mt-5 text-sm leading-7 text-[#5d554b]">
              This resource is a concise planning guide, not a technical manual. Use it to think through the customer work your business needs to capture, route, and follow up.
            </p>
          </aside>
          <div className="space-y-px border border-[#2a2925] bg-[#2a2925]">
            {[
              ["What customer requests are easy to miss?", "Look at calls, texts, forms, and messages that arrive when the team is busy or after hours."],
              ["Who needs to be alerted?", "Define the people or roles responsible for sales, scheduling, urgent requests, and follow-up."],
              ["What should happen next?", "Decide what needs a reminder, assignment, status update, or manager review."],
              ["What should be tested before launch?", "Review customer paths, handoffs, urgent routing, and the language customers will experience."]
            ].map(([title, description]) => (
              <article key={title} className="bg-[#0b0a08] p-6">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-[#c7a15d]" aria-hidden />
                  <div>
                    <h3 className="text-lg font-semibold text-[#f4efe7]">{title}</h3>
                    <p className="mt-2 text-sm leading-6 text-[#b8afa2]">{description}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-[#c7a15d]/10 bg-[#080807]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 py-12 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">Ready For The Next Step?</p>
            <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight text-[#f4efe7]">
              Turn the guide into a setup request.
            </h2>
          </div>
          <Button asChild className="bg-[#d8b46f] px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d]">
            <Link href="/packages">
              Start Setup
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </section>

      <CTASection />
    </PublicPage>
  );
}
