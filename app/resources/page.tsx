import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";

import { CTASection, PublicPage } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { resourceItems } from "@/lib/site-data";

export default function ResourcesPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">Resources</p>
            <h1 className="mt-5 font-serif text-5xl font-semibold leading-[1.05] tracking-normal text-[#f4efe7] md:text-6xl">
              Simple guides for getting customer work organized.
            </h1>
            <p className="mt-6 text-base leading-8 text-[#cfc6b8]">
              A focused library for business owners who want to understand setup, lead response, team alerts, and follow-up before requesting activation.
            </p>
            <div className="mt-8">
              <Button asChild className="bg-[#d8b46f] px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d]">
                <Link href="/packages">
                  Start Setup
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#080807] text-[#f4efe7]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-[0.7fr_1.3fr]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">Guide Library</p>
              <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight">
                Practical, business-first reading.
              </h2>
              <p className="mt-5 text-sm leading-7 text-[#a29f98]">
                These resources are intentionally focused. The goal is to help a serious business owner understand what gets set up, what changes operationally, and what to do next.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {resourceItems.map((item) => (
                <Link key={item.slug} href={`/resources/${item.slug}`} className="group rounded-3xl border border-[#2a2925] bg-[#0b0a08] p-6 transition hover:-translate-y-1 hover:border-[#c7a15d]/45 hover:bg-[#15130f]">
                  <BookOpen className="h-6 w-6 text-[#c7a15d]" aria-hidden />
                  <h3 className="mt-5 text-lg font-semibold text-[#f4efe7]">{item.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-[#b8afa2]">{item.description}</p>
                  <span className="mt-6 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#d8b46f]">
                    Read Guide
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-[#c7a15d]/10 bg-[#080807]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">More Coming</p>
            <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight text-[#f4efe7]">
              More guides will be added as the public site grows.
            </h2>
            <p className="mt-4 text-sm leading-7 text-[#b8afa2]">
              For now, the site stays clean: setup, communication, lead response, and follow-up are the core ideas a buyer needs before the next step.
            </p>
          </div>
        </div>
      </section>

      <CTASection />
    </PublicPage>
  );
}
