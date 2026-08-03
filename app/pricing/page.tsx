import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { PackageWorkerRoster } from "@/components/package-worker-roster";
import { CTASection, PublicPage } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { ROICalculator } from "@/components/roi-calculator";
import {
  ORDER_USAGE_DISCLOSURES,
  PER_LOCATION_RULE
} from "@/lib/customer-journey";
import { pricingPlans } from "@/lib/site-data";

const afterPaymentSteps = [
  "Your order confirms the recurring price, any one-time setup fee, and payment timing.",
  "You confirm your approved business details, call path, and team contacts.",
  "Our team reviews your setup and confirms activation.",
  "You complete a guided test before the approved experience goes live."
];

const faqs = [
  {
    question: "What is an AI Worker?",
    answer: "An AI Worker is a defined business role inside the CapriLinks virtual front office. Each role has one ownership boundary, a published availability state, and a limited set of responsibilities that must be verified before activation."
  },
  {
    question: "Which Workers are included in Standard and Pro?",
    answer: "Standard includes the AI Receptionist and AI Customer Care Representative. Pro includes both Standard Workers and adds the AI Follow-Up Representative, AI Office Manager, and AI Dispatcher. Planned Workers remain part of the roster but are not presented as operational."
  },
  {
    question: "What happens when a Worker needs human approval?",
    answer: "The Worker stays inside the approved information and action boundary, records the available context, and leaves the decision or external action to an authorized person. Booking, transfer, pricing, service commitments, exceptions, and other unconnected actions are not represented as autonomous."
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
    answer: "You confirm your team contacts and phone environment, review the phone path and approved profile, and complete the applicable call and rollback checks. Our team reviews the evidence before any available Worker goes live."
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

      <section className="bg-[#080807] text-[#f4efe7]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-5 lg:grid-cols-3">
            {pricingPlans.map((plan) => (
              <article key={plan.slug} className="flex min-h-full flex-col rounded-[28px] border border-[#2a2925] bg-gradient-to-b from-[#100f0d] to-[#0b0a08] p-6 shadow-[0_22px_70px_rgba(0,0,0,.2)]">
                <h2 className="font-serif text-2xl font-semibold">{plan.name}</h2>
                <p className="mt-2 text-sm leading-6 text-[#a29f98]">{plan.description}</p>
                <div className="mt-6 border-y border-[#2a2925] py-5">
                  <p className="text-4xl font-semibold tracking-tight">
                    {plan.monthlyPrefix ? `${plan.monthlyPrefix} ` : ""}{plan.monthly}
                  </p>
                  <p className="mt-1 text-sm text-[#7d7469]">
                    {plan.setup} one-time{plan.selfServe ? ", confirmed before payment" : ", scoped on your call"}
                  </p>
                </div>
                <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#c7a15d]">
                  {plan.workers.length
                    ? `${plan.workers.length} included AI ${plan.workers.length === 1 ? "Worker" : "Workers"}`
                    : "Contract-defined Worker scope"}
                </p>
                {plan.workers.length ? (
                  <PackageWorkerRoster workers={plan.workers} className="mt-3 flex-1 content-start" />
                ) : (
                  <p className="mt-3 flex-1 text-sm leading-6 text-[#a29f98]">
                    Enterprise does not publish a fixed Worker roster. Assignments and availability are confirmed in the written scope.
                  </p>
                )}
                <Button asChild className="mt-8 bg-[#100f0d] px-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#f4efe7] hover:bg-[#2a241d]">
                  <Link href={`/setup?plan=${plan.slug}`}>
                    Review {plan.name}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </Button>
              </article>
            ))}
          </div>
          <p className="mt-8 text-sm leading-6 text-[#7d7469]">
            Setup requests are reviewed before activation — we&apos;ll follow up to confirm your start date.
          </p>
          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            {[
              ["Per-location scope", PER_LOCATION_RULE],
              ["Included usage", ORDER_USAGE_DISCLOSURES.includedUsage],
              ["Overage rules", ORDER_USAGE_DISCLOSURES.overage]
            ].map(([label, value]) => (
              <div key={label} className="rounded-3xl border border-[#2a2925] bg-[#0b0a08] p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c7a15d]">{label}</p>
                <p className="mt-3 text-sm leading-6 text-[#a29f98]">{value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-[#c7a15d]/10 bg-[#080807]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">What Happens After Payment</p>
          <h2 className="mt-4 max-w-2xl font-serif text-4xl font-semibold leading-tight text-[#f4efe7]">
            Payment starts activation — not another long form.
          </h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {afterPaymentSteps.map((step, i) => (
              <div key={step} className="rounded-3xl border border-[#c7a15d]/18 bg-[#0b0a08] p-5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#d8b46f]/40 bg-[#d8b46f]/10 text-xs font-semibold text-[#d8b46f]">
                  {i + 1}
                </span>
                <p className="mt-4 text-sm leading-6 text-[#eee8dd]">{step}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#080807] text-[#f4efe7]">
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">Workers, Billing &amp; Activation FAQ</p>
          <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight">
            Straight answers about cost and billing.
          </h2>
          <div className="mt-10 grid gap-3">
            {faqs.map((faq) => (
              <details key={faq.question} className="group rounded-3xl border border-[#2a2925] bg-[#0b0a08] px-5 py-5 open:border-[#c7a15d]/35">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-[#f4efe7]">
                  {faq.question}
                  <span className="shrink-0 text-[#c7a15d] transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-6 text-[#a29f98]">{faq.answer}</p>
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
