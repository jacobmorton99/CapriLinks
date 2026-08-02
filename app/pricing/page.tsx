import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";

import { CTASection, PublicPage } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { ROICalculator } from "@/components/roi-calculator";
import { WorkerRoster } from "@/components/worker-roster";
import { pricingPlans } from "@/lib/site-data";

const afterPaymentSteps = [
  "Your order confirms the recurring price, any one-time setup fee, and payment timing.",
  "You confirm your approved business details, call path, and team contacts.",
  "Our team reviews your setup and confirms activation.",
  "You complete a guided test before the approved experience goes live."
];

const faqs = [
  {
    question: "What's included in Standard?",
    answer: "Standard includes two Workers: the AI Receptionist, who owns first contact and intake, and the AI Customer Care Representative, who owns customer questions and routine resolution after that first conversation."
  },
  {
    question: "How do I get started with Pro?",
    answer: "Pro starts with a conversation with our team so we can scope your complete five-Worker setup correctly from day one, rather than instant self-serve checkout. Tell us you're interested and we'll set up a time to walk through it."
  },
  {
    question: "Is the setup fee one-time?",
    answer: "The setup fee shown for a package is a one-time fee for that activation. Your order summary confirms the exact charge and timing before you authorize payment; separately scoped custom work is confirmed in writing."
  },
  {
    question: "When does my monthly billing start?",
    answer: "Your order or hosted checkout shows the subscription start date and billing schedule before you confirm payment. Managed activation and technical verification remain separate from carrier timing."
  },
  {
    question: "What happens right after I pay?",
    answer: "You begin guided setup for your package. You confirm your approved business profile and phone path, complete the required testing and verification, and approve activation before your Workers go live for your business."
  },
  {
    question: "Can I upgrade or downgrade later?",
    answer: "Contact support to review a package change. The available path, timing, and any setup work depend on your current configuration and the package being requested."
  },
  {
    question: "Is this a contract, or month-to-month?",
    answer: "The prices above are monthly package prices. Your confirmed order and the applicable Terms of Service state the service term, billing schedule, and any package-specific conditions before you commit."
  },
  {
    question: "Can I cancel?",
    answer: "Contact support to request a plan change or cancellation. Any billing change follows the applicable Terms of Service and your confirmed order."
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
              Package roster, monthly price, and setup fee — all visible before you create an account or pay anything.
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
              <article key={plan.slug} className="flex min-h-full flex-col border border-[#d7cbbb] bg-[#f6f0e6] p-6">
                <h2 className="font-serif text-2xl font-semibold">{plan.name}</h2>
                <p className="mt-2 text-sm leading-6 text-[#5d554b]">{plan.description}</p>
                <div className="mt-6 border-y border-[#d7cbbb] py-5">
                  <p className="text-4xl font-semibold tracking-tight">
                    {plan.monthlyPrefix ? `${plan.monthlyPrefix} ` : ""}{plan.monthly}
                  </p>
                  <p className="mt-1 text-sm text-[#7d7469]">
                    {plan.commercialStatus === "managed_release"
                      ? `${plan.setup} one-time, confirmed before payment`
                      : plan.commercialStatus === "not_for_general_purchase"
                        ? `${plan.setup}, confirmed during your consultation`
                        : plan.setup}
                  </p>
                </div>
                <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#9b7435]">What you get</p>
                <ul className="mt-3 space-y-2.5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-3 text-sm text-[#2a241d]">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#b58d45]" aria-hidden />
                      {feature}
                    </li>
                  ))}
                </ul>
                {/*
                  One Worker section per package card. PackageWorkerSummary was
                  removed here: it listed the same Workers this roster already
                  shows in full, so the names appeared twice on one card.
                */}
                <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#9b7435]">
                  {plan.commercialStatus === "contract_defined" ? "Worker scope" : "Your AI Workers"}
                </p>
                <div className="mt-3 flex-1">
                  <WorkerRoster plan={plan} tone="light" />
                </div>
                <Button asChild className="mt-8 bg-[#100f0d] px-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#f4efe7] hover:bg-[#2a241d]">
                  {plan.selfServe ? (
                    <Link href={`/setup?plan=${plan.slug}`}>
                      Get Started with {plan.name}
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  ) : (
                    <Link href={`/contact?interest=${plan.slug}`}>
                      {plan.slug === "pro" ? "Talk to Sales About Pro" : "Contact Sales"}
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
            Here&apos;s exactly what happens after you pay.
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
        title="Ready to put your AI front office to work?"
        description="Start with Standard's two-Worker front desk, or talk to us about the complete five-Worker Pro team."
      />
    </PublicPage>
  );
}
