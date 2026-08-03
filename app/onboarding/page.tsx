import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { redirect } from "next/navigation";

import { BrandLogo } from "@/components/brand-logo";
import { CustomerJourneyProgress } from "@/components/customer-journey-progress";
import { OnboardingForm } from "@/components/onboarding-form";
import { PlanSelectionGuard } from "@/components/plan-selection-guard";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspace } from "@/lib/workspace";

const PACKAGE_LABELS: Record<string, string> = {
  standard: "Standard",
  pro: "Pro",
  pro_plus: "Enterprise" // legacy query-param value; see lib/site-data.ts PlanSlug comment
};

const FLOW = [
  {
    label: "Account created",
    detail: "Your login is ready and your setup can now be saved."
  },
  {
    label: "Select one location",
    detail: "Each location gets its own profile, subscription, activation, and Worker configuration."
  },
  {
    label: "Review location and package",
    detail: "Confirm the location and a light launch baseline before payment."
  },
  {
    label: "Payment",
    detail: "Confirm price, activation fee, included usage, overage rules, and billing terms."
  },
  {
    label: "Setup, review, and test",
    detail: "Complete the brief, review configured Workers, and run applicable scenarios."
  },
  {
    label: "Approve and go live",
    detail: "Authorize the verified setup before CapriLinks activates the location."
  }
];

function normalizePackage(value: string | undefined) {
  return value && value in PACKAGE_LABELS ? value : "standard";
}

export default async function OnboardingPage({
  searchParams
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const { plan } = await searchParams;
  // "pro_plus" kept for old-link compatibility; "enterprise" is the current contact-gated slug.
  if (plan === "pro_plus" || plan === "enterprise") redirect("/contact?interest=enterprise");
  const [{ current }, supabase] = await Promise.all([
    getCurrentWorkspace({ required: false }),
    createClient()
  ]);
  if (current) redirect("/billing");
  const {
    data: { user }
  } = await supabase.auth.getUser();
  const metadata = user?.user_metadata ?? {};
  const metadataText = (key: string) =>
    typeof metadata[key] === "string" ? metadata[key] : "";
  const selectedPackage = normalizePackage(plan);
  const packageLabel = PACKAGE_LABELS[selectedPackage];

  return (
    <main className="journey-surface">
      <PlanSelectionGuard requestedPlan={plan} />
      <header className="border-b border-white/10">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3" aria-label="CapriLinks home">
            <BrandLogo variant="horizontal" size="md" />
          </Link>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-xs font-medium text-slate-400">Account created</span>
          </div>
        </div>
      </header>

      <div className="border-b border-white/5 bg-white/[0.02]">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <CustomerJourneyProgress currentStage={2} compact />
        </div>
      </div>

      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[0.82fr_1.18fr] lg:gap-14 lg:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#d8b46f]">Stage 3 of 7 · Create Your Account</p>
          <h1 className="mt-3 max-w-xl font-serif text-4xl font-semibold leading-tight text-white">
            Select the location for your {packageLabel} order.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-slate-400">
            Your account is ready. Confirm the exact location this order covers,
            then review its starting information before payment.
          </p>

          <div className="mt-10 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
              Setup path
            </p>
            {FLOW.map((item, i) => (
              <div key={item.label} className="flex items-start gap-3">
                <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                  i === 0
                    ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                    : "border-white/10 bg-white/5 text-slate-400"
                }`}>
                  {i === 0 ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> : i + 1}
                </span>
                <div>
                  <p className="text-sm font-medium text-white">{item.label}</p>
                  <p className="mt-0.5 text-sm text-slate-500">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-10 text-xs text-slate-600">
            Already have a business account?{" "}
            <Link href="/login" className="text-slate-400 hover:text-white">
              Sign in instead
              <ArrowRight className="ml-1 inline h-3 w-3" />
            </Link>
          </p>
        </div>

        <div className="lg:pt-2">
          <OnboardingForm
            selectedPackage={selectedPackage}
            initialBusinessName={metadataText("business_name")}
            initialBusinessPhone={metadataText("phone")}
            initialBusinessCategory={metadataText("business_category")}
            initialServiceArea={metadataText("service_area")}
          />
        </div>
      </section>
    </main>
  );
}
