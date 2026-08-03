import { AuthCard } from "@/components/auth-card";
import { ComingSoon } from "@/components/coming-soon";
import { PlanSelectionGuard } from "@/components/plan-selection-guard";
import { TrackPageView } from "@/components/track-page-view";
import { safeAuthNextPath } from "@/lib/auth/safe-next-path";
import { redirect } from "next/navigation";

// New-account signup stays behind an explicit launch-readiness gate. Carrier
// approval affects outbound SMS only; it is one capability state, not the
// definition of whether existing customers may access CapriLinks.
const PUBLIC_SIGNUP_ENABLED = process.env.BACC_PUBLIC_SIGNUP_ENABLED === "true";

export default async function SignupPage({
  searchParams
}: {
  searchParams: Promise<{ next?: string; plan?: string }>;
}) {
  if (!PUBLIC_SIGNUP_ENABLED) {
    return (
      <ComingSoon
        title="Account setup is coming soon."
        description="We're not ready to create new accounts just yet. Check back soon, or reach out to hello@caprilinks.com in the meantime."
      />
    );
  }

  const { next, plan } = await searchParams;
  // "pro_plus" kept for old-link compatibility; "enterprise" is the current contact-gated slug.
  if (plan === "pro_plus" || plan === "enterprise") redirect("/contact?interest=enterprise");
  const normalizedPlan = plan && ["standard", "pro"].includes(plan) ? plan : "standard";
  const fallbackNext = `/onboarding?plan=${normalizedPlan}`;
  return (
    <>
      <PlanSelectionGuard requestedPlan={plan} />
      <TrackPageView eventName="signup_started" planSlug={normalizedPlan} />
      <AuthCard
        title="Create your CapriLinks account"
        description="Enter the account owner and business details, then select the first location you want to activate."
        mode="signup"
        next={safeAuthNextPath(next) ?? fallbackNext}
      />
    </>
  );
}
