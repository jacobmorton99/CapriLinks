import { AuthCard } from "@/components/auth-card";
import { ComingSoon } from "@/components/coming-soon";
import { safeAuthNextPath } from "@/lib/auth/safe-next-path";

// Gated until Twilio ISV reclassification and first client subaccount
// provisioning are resolved — see docs/hosted-sms-operational-runbook.md
// ("Multi-Tenant A2P Registration Model"). The real signup flow below is
// fully built and tested; this only controls whether it's reachable
// publicly. Flip BACC_PUBLIC_SIGNUP_ENABLED=true (e.g. in .env.local) to
// exercise it locally without changing this file.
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
  const normalizedPlan = plan && ["standard", "pro", "pro_plus"].includes(plan) ? plan : "standard";
  const fallbackNext = `/onboarding?plan=${normalizedPlan}`;
  return (
    <AuthCard
      title="Create your setup account"
      description="Create your account so we can save your setup and prepare your activation."
      mode="signup"
      next={safeAuthNextPath(next) ?? fallbackNext}
    />
  );
}
