import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";

import { CTASection, PublicPage } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { ROICalculator } from "@/components/roi-calculator";
import { pricingPlans } from "@/lib/site-data";

const planSlugs: Record<string, string> = {
  Standard: "standard",
  Pro: "pro",
  "Pro+": "pro_plus"
};

const afterPaymentSteps = [
  "Your setup fee and first month are charged.",
  "You connect missed-call forwarding and place a quick test call.",
  "Our team reviews your setup and confirms activation.",
  "Your system goes live and you can keep improving your Business AI Profile."
];

const faqs = [
  {
    question: "Is the setup fee one-time?",
    answer: "Yes. The setup fee is charged once, at checkout, and covers configuration, number provisioning, and managed activation. It never repeats."
  },
  {
    question: "When does my monthly billing start?",
    answer: "Your first month is charged alongside the setup fee at checkout. Monthly billing then continues on the same date every month."
  },
  {
    question: "What happens right after I pay?",
    answer: "Payment unlocks your activation checklist: confirming your alert contact, connecting missed-call forwarding, and placing a test call. Our team reviews everything before your system goes live."
  },
  {
    question: "Can I upgrade or downgrade later?",
    answer: "Yes. You can move between Standard, Pro, and Pro+ as your needs change. Reach out and our team will handle the transition."
  },
  {
    question: "Is this a contract, or month-to-month?",
    answer: "Billing is month-to-month. There is no long-term contract required to get started."
  },
  {
    question: "Can I cancel?",
    answer: "Yes, you can cancel your subscription at any time from your billing page. The setup fee is non-refundable once activation work has started."
  }
];

export default function PricingPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">Pricing</p>
            <h1 className="mt-5 font-serif text-5xl font-semibold leading-[1.05] tracking-normal text-[#f4efe7] md:text-6xl">
              Clear costs for every package. No surprises after signup.
            </h1>
            <p className="mt-6 text-base leading-8 text-[#cfc6b8]">
              Monthly price, setup fee, and what&apos;s included — all visible before you create an account or pay anything.
            </p>
            <div className="mt-8">
              <Button asChild variant="outline" className="border-[#c7a15d]/25 bg-transparent text-[#e8e0d2] hover:bg-[#c7a15d]/10 hover:text-white">
                <Link href="/packages">
                  See what each package solves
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
            {pricingPlans.map((plan) => (
              <article key={plan.name} className="flex min-h-full flex-col border border-[#d7cbbb] bg-[#f6f0e6] p-6">
                <h2 className="font-serif text-2xl font-semibold">{plan.name}</h2>
                <p className="mt-2 text-sm leading-6 text-[#5d554b]">{plan.description}</p>
                <div className="mt-6 border-y border-[#d7cbbb] py-5">
                  <p className="text-4xl font-semibold tracking-tight">{plan.monthly}</p>
                  <p className="mt-1 text-sm text-[#7d7469]">
                    {plan.setup} one-time{plan.selfServe ? ", charged at signup" : ", set up on your call"}
                  </p>
                </div>
                <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#9b7435]">What&apos;s included</p>
                <ul className="mt-3 flex-1 space-y-2.5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-3 text-sm text-[#2a241d]">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#b58d45]" aria-hidden />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button asChild className="mt-8 bg-[#100f0d] px-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#f4efe7] hover:bg-[#2a241d]">
                  {plan.selfServe ? (
                    <Link href={`/setup?plan=${planSlugs[plan.name]}`}>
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
            ))}
          </div>
          <p className="mt-8 text-sm leading-6 text-[#7d7469]">
            Setup requests are reviewed before activation — we&apos;ll follow up to confirm your start date.
          </p>
        </div>
      </section>

      <section className="border-y border-[#c7a15d]/10 bg-[#080807]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">What Happens After Payment</p>
          <h2 className="mt-4 max-w-2xl font-serif text-4xl font-semibold leading-tight text-[#f4efe7]">
            Payment starts activation — not another long form.
          </h2>
          <div className="mt-10 grid gap-px border border-[#c7a15d]/18 bg-[#c7a15d]/18 sm:grid-cols-2 lg:grid-cols-4">
            {afterPaymentSteps.map((step, i) => (
              <div key={step} className="bg-[#0b0a08] p-5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#d8b46f]/40 bg-[#d8b46f]/10 text-xs font-semibold text-[#d8b46f]">
                  {i + 1}
                </span>
                <p className="mt-4 text-sm leading-6 text-[#eee8dd]">{step}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#eee8dd] text-[#100f0d]">
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#9b7435]">Billing &amp; Activation FAQ</p>
          <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight">
            Straight answers about cost and billing.
          </h2>
          <div className="mt-10 divide-y divide-[#d7cbbb] border-y border-[#d7cbbb]">
            {faqs.map((faq) => (
              <details key={faq.question} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-[#100f0d]">
                  {faq.question}
                  <span className="shrink-0 text-[#9b7435] transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-6 text-[#5d554b]">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <ROICalculator />

      <CTASection
        title="Ready to get started?"
        description="Choose the package that matches your business, then create your account and prepare your setup."
      />
    </PublicPage>
  );
}
