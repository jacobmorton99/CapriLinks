import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";

import { PublicPage } from "@/components/public-shell";
import { PackageWorkerSummary } from "@/components/package-worker-summary";
import { Button } from "@/components/ui/button";
import { getPricingPlan, pricingPlans, type PlanSlug } from "@/lib/site-data";

function normalizePlan(value: string | undefined): PlanSlug {
  return pricingPlans.find((plan) => plan.slug === value)?.slug ?? "standard";
}

export default async function SetupPage({
  searchParams
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const { plan } = await searchParams;
  const selectedPlan = normalizePlan(plan);
  const planData = getPricingPlan(selectedPlan);
  if (!planData) return null;

  return (
    <PublicPage>
      <div className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
          <Link
            href="/packages"
            className="inline-flex items-center gap-1.5 text-sm text-[#b8afa2] transition hover:text-[#d8b46f]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Compare packages
          </Link>

          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">Package Selected</p>
          <h1 className="mt-4 font-serif text-4xl font-semibold leading-[1.05] text-[#f4efe7]">
            You chose {planData.name}. Let&apos;s prepare your setup.
          </h1>
          <p className="mt-4 text-base leading-7 text-[#b8afa2]">
            {planData.selfServe
              ? "This is your Standard front-desk and customer-care package. Payment comes only after you review the setup summary below."
              : planData.slug === "pro"
                ? "Pro starts with a conversation with our team so we can scope your complete five-Worker setup. Reaching out does not create an account or charge you."
                : "Enterprise setups vary by location and routing needs, so we scope the engagement and activation before anything is charged."}
          </p>
        </div>
      </div>

      <div className="min-h-[50vh] bg-[#eee8dd] text-[#100f0d]">
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="overflow-hidden border border-[#c7a15d]/25 shadow-2xl shadow-black/10">
            <div className="bg-[#080807] px-6 py-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]/70">Your Package</p>
                  <h2 className="mt-2 font-serif text-3xl font-semibold text-[#f4efe7]">{planData.name}</h2>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-semibold text-[#f4efe7]">
                    {planData.monthlyPrefix ? `${planData.monthlyPrefix} ` : ""}{planData.monthly}
                  </p>
                  <p className="text-xs text-[#b8afa2]">
                    {planData.commercialStatus === "managed_release"
                      ? `${planData.setup} one-time`
                      : planData.commercialStatus === "not_for_general_purchase"
                        ? `${planData.setup}, confirmed during your consultation`
                        : planData.setup}
                  </p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-6 text-[#cfc6b8]">{planData.bestFor}</p>
            </div>

            <div className="bg-[#f6f0e6] px-6 py-5">
              <PackageWorkerSummary plan={planData} compact />
              <p className="mb-4 mt-5 text-xs font-semibold uppercase tracking-[0.24em] text-[#9b7435]">What&apos;s included</p>
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {planData.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm text-[#2a241d]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#b58d45]" aria-hidden />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-5 border border-[#d7cbbb] bg-[#f6f0e6] px-5 py-4">
            <p className="text-sm font-semibold text-[#100f0d]">What happens next</p>
            <div className="mt-3 space-y-2">
              {(planData.selfServe
                ? [
                    "Create your account so your setup is saved",
                    "Answer a few business basics and AI preference questions",
                    "Review your full setup and pricing before you pay",
                    "Complete payment, then finish activation"
                  ]
                : [
                    "Talk with us about your locations, routing, and operational needs",
                    "We scope your setup and confirm pricing together",
                    "You complete payment once everything is confirmed",
                    "Our team completes managed setup and activation — same review process as every package"
                  ]
              ).map((step, i) => (
                <div key={step} className="flex items-start gap-2.5 text-sm text-[#5d554b]">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e4dcd1] text-xs font-semibold text-[#5d554b]">
                    {i + 1}
                  </span>
                  {step}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            {planData.selfServe ? (
              <Button asChild className="bg-[#d8b46f] text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d]">
                <Link href={`/signup?plan=${selectedPlan}`}>
                  Continue to create your account
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <Button asChild className="bg-[#d8b46f] text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d]">
                <Link href={`/contact?interest=${planData.slug}`}>
                  {planData.slug === "pro" ? "Talk to Sales About Pro" : "Contact Sales"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            )}
            <Button asChild variant="outline" className="border-[#d7cbbb] bg-[#f6f0e6] text-[#100f0d] hover:bg-[#ede3d5]">
              <Link href="/packages">Not the right package?</Link>
            </Button>
            <Button asChild variant="outline" className="border-[#d7cbbb] bg-[#f6f0e6] text-[#100f0d] hover:bg-[#ede3d5]">
              <Link href="/login">Already have an account? Sign in</Link>
            </Button>
          </div>
        </div>
      </div>
    </PublicPage>
  );
}
