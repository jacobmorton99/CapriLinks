import { AuthCard } from "@/components/auth-card";
import { AssistedAccessNotice } from "@/components/assisted-access-notice";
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
      <AssistedAccessNotice
        title="Accounts are set up with our team."
        description="We scope your locations, phone path, and Worker configuration together before your workspace is created. Walk through a real customer scenario first, or talk to us to get started."
        primaryAction={{ href: "/packages#package-demo", label: "See Your AI Front Office in Action" }}
        secondaryAction={{ href: "/contact", label: "Talk to CapriLinks" }}
      />
    );
  }

  const { next, plan } = await searchParams;
  // "pro_plus" is a retired legacy slug (docs/caprilinks-phase0-reconciliation-2026-07.md
  // §2) kept here only as a defensive redirect for old links/bookmarks;
  // "enterprise" is the current contact-only tier.
  if (plan === "pro") redirect("/contact?interest=pro");
  if (plan === "enterprise" || plan === "pro_plus") redirect("/contact?interest=enterprise");
  const normalizedPlan = plan === "standard" ? plan : "standard";
  const fallbackNext = `/onboarding?plan=${normalizedPlan}`;
  return (
    <>
      <TrackPageView eventName="signup_started" planSlug={normalizedPlan} />
      <AuthCard
        title="Create your setup account"
        description="Create your account so we can save your setup and prepare your activation."
        mode="signup"
        next={safeAuthNextPath(next) ?? fallbackNext}
      />
    </>
  );
}
