import Link from "next/link";
import { ArrowRight, CheckCircle2, Headphones, ShieldCheck, Users } from "lucide-react";

import { CTASection, PublicPage } from "@/components/public-shell";
import { Button } from "@/components/ui/button";

const principles = [
  {
    title: "Organized customer work",
    description: "Calls, texts, forms, messages, leads, and follow-up should be easier to see and act on.",
    icon: CheckCircle2
  },
  {
    title: "Managed setup",
    description: "The experience should be reviewed and tested before customers depend on it.",
    icon: ShieldCheck
  },
  {
    title: "Human support",
    description: "Business owners should not be left alone to translate daily operations into software settings.",
    icon: Headphones
  },
  {
    title: "Service-business focus",
    description: "The system is shaped around teams that win or lose work based on response, routing, and follow-through.",
    icon: Users
  }
];

export default function AboutPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">About</p>
            <h1 className="mt-5 font-serif text-5xl font-semibold leading-[1.05] tracking-normal text-[#f4efe7] md:text-6xl">
              Built for business owners who need customers handled clearly.
            </h1>
            <p className="mt-6 text-base leading-8 text-[#cfc6b8]">
              CapriLinks helps service businesses stay organized when customer requests, leads, team alerts, and follow-up start moving faster than the team can manually track.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild className="bg-[#d8b46f] px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d]">
                <Link href="/packages">
                  Start Setup
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
              <Button asChild variant="ghost" className="text-[#f4efe7] hover:bg-[#c7a15d]/10 hover:text-[#d8b46f]">
                <Link href="/how-it-works">How Setup Works</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#eee8dd] text-[#100f0d]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#9b7435]">Why We Exist</p>
            <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight">
              Good businesses get busy. The customer experience should not fall apart when they do.
            </h2>
          </div>
          <div className="space-y-5 text-sm leading-7 text-[#5d554b]">
            <p>
              Many service businesses do not have a product problem. They have a coordination problem. A call comes in while someone is on a job. A form submission waits too long. A lead needs routing. A follow-up is remembered too late.
            </p>
            <p>
              We help turn those daily moments into a more organized process. The setup is managed, the handoffs are reviewed, and the customer work is structured around how the business actually operates.
            </p>
          </div>
        </div>
      </section>

      <section className="border-y border-[#c7a15d]/10 bg-[#080807]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">Principles</p>
            <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight text-[#f4efe7]">
              Premium does not mean complicated. It means clear, steady, and well-managed.
            </h2>
          </div>
          <div className="mt-10 grid gap-px border border-[#c7a15d]/18 bg-[#c7a15d]/18 md:grid-cols-2 lg:grid-cols-4">
            {principles.map(({ title, description, icon: Icon }) => (
              <article key={title} className="bg-[#0b0a08] p-6">
                <Icon className="h-7 w-7 text-[#c7a15d]" aria-hidden />
                <h3 className="mt-5 text-lg font-semibold text-[#f4efe7]">{title}</h3>
                <p className="mt-3 text-sm leading-6 text-[#b8afa2]">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#eee8dd] text-[#100f0d]">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-3 lg:px-8">
          {[
            ["For owners", "You get a clearer way to capture work and understand what needs attention."],
            ["For teams", "People are alerted with the right context instead of chasing scattered messages."],
            ["For customers", "Requests get acknowledged, routed, and followed up with less friction."]
          ].map(([title, description]) => (
            <article key={title} className="border-l border-[#b58d45]/40 pl-6">
              <h3 className="font-serif text-2xl font-semibold">{title}</h3>
              <p className="mt-3 text-sm leading-6 text-[#5d554b]">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <CTASection
        title="Let the first step be clear."
        description="Start a setup request and we will help shape the customer work, alerts, and follow-up around your business."
      />
    </PublicPage>
  );
}
