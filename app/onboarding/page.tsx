import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { redirect } from "next/navigation";

import { BrandLogo } from "@/components/brand-logo";
import { OnboardingForm } from "@/components/onboarding-form";
import { getCurrentWorkspace } from "@/lib/workspace";

const PACKAGE_LABELS: Record<string, string> = {
  standard: "Standard",
  pro: "Pro",
  enterprise: "Enterprise"
};

const FLOW = [
  {
    label: "Account created",
    detail: "Your login is ready and your setup can now be saved."
  },
  {
    label: "Business basics",
    detail: "Business, phone line, category, service area, and timezone."
  },
  {
    label: "AI preferences",
    detail: "Focus, lead handling, tone, and after-hours behavior."
  },
  {
    label: "Payment",
    detail: "Confirms the order and starts managed activation."
  },
  {
    label: "Managed Activation",
    detail: "Identify the phone environment, connect the reviewed route, and complete voice evidence."
  }
];

function normalizePackage(value: string | undefined) {
  return value === "standard" ? value : "standard";
}

export default async function OnboardingPage({
  searchParams
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const { plan } = await searchParams;
  // "pro_plus" is a retired legacy slug (docs/caprilinks-phase0-reconciliation-2026-07.md
  // §2) kept here only as a defensive redirect for old links/bookmarks;
  // "enterprise" is the current contact-only tier.
  if (plan === "pro") redirect("/contact?interest=pro");
  if (plan === "enterprise" || plan === "pro_plus") redirect("/contact?interest=enterprise");
  const { current } = await getCurrentWorkspace({ required: false });
  if (current) redirect("/billing");
  const selectedPackage = normalizePackage(plan);
  const packageLabel = PACKAGE_LABELS[selectedPackage];

  return (
    <main className="journey-surface">
      <header className="border-b border-white/10">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <BrandLogo variant="horizontal" size="md" />
          </Link>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-xs font-medium text-slate-400">Account created</span>
          </div>
        </div>
      </header>

      <div className="border-b border-white/5 bg-white/[0.02]">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
              Account
            </span>
            <span className="text-white/20">/</span>
            <span className="font-semibold text-white">Business basics</span>
            <span className="text-white/20">/</span>
            <span className="text-slate-500">AI preferences</span>
            <span className="text-white/20">/</span>
            <span className="text-slate-500">Review</span>
            <span className="text-white/20">/</span>
            <span className="text-slate-500">Payment</span>
            <span className="text-white/20">/</span>
            <span className="text-slate-500">Activation</span>
          </div>
        </div>
      </div>

      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[0.82fr_1.18fr] lg:gap-14 lg:px-8">
        <div>
          {/* Public progress uses the four customer steps, never the internal stage count. */}
          <p className="text-xs font-semibold uppercase tracking-widest text-[#d8b46f]">Step 2 of 4 · Set Up Your Business</p>
          <h1 className="mt-3 max-w-xl font-serif text-4xl font-semibold leading-tight text-white">
            Prepare your {packageLabel} AI setup before payment.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-slate-400">
            Answer a few focused questions so your setup feels intentional, but not like homework. Payment comes after you review the setup.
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
          <OnboardingForm selectedPackage={selectedPackage} />
        </div>
      </section>
    </main>
  );
}
