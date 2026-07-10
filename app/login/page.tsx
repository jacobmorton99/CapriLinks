import { AuthCard } from "@/components/auth-card";
import { ComingSoon } from "@/components/coming-soon";
import { safeAuthNextPath } from "@/lib/auth/safe-next-path";

// Gated until Twilio ISV reclassification and first client subaccount
// provisioning are resolved — see docs/hosted-sms-operational-runbook.md
// ("Multi-Tenant A2P Registration Model"). The real login flow below is
// fully built and tested; this only controls whether it's reachable
// publicly. Flip BACC_PUBLIC_SIGNUP_ENABLED=true (e.g. in .env.local) to
// exercise it locally without changing this file.
const PUBLIC_SIGNUP_ENABLED = process.env.BACC_PUBLIC_SIGNUP_ENABLED === "true";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  if (!PUBLIC_SIGNUP_ENABLED) {
    return (
      <ComingSoon
        title="Customer login is coming soon."
        description="We're putting the finishing touches on the customer portal. Check back soon, or reach out to hello@caprilinks.com in the meantime."
      />
    );
  }

  const { next } = await searchParams;
  const devModeEnabled = process.env.BACC_ENABLE_DEV_CUSTOMER === "true" && process.env.NODE_ENV !== "production";
  return (
    <AuthCard
      title="Login"
      description="Access your dashboard, profiles, leads, and tasks."
      mode="login"
      devModeEnabled={devModeEnabled}
      next={safeAuthNextPath(next)}
    />
  );
}
