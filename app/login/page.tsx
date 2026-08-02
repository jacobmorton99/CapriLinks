import { AuthCard } from "@/components/auth-card";
import { ComingSoon } from "@/components/coming-soon";
import { safeAuthNextPath } from "@/lib/auth/safe-next-path";

// Existing-customer access is deliberately independent from public signup
// and outbound-SMS/A2P readiness. Set this false only as an explicit portal
// access control; it defaults on so a carrier delay cannot lock out customers.
const CUSTOMER_LOGIN_ENABLED = process.env.BACC_CUSTOMER_LOGIN_ENABLED !== "false";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  if (!CUSTOMER_LOGIN_ENABLED) {
    return (
      <ComingSoon
        title="Customer login is coming soon."
        description="We're putting the finishing touches on the customer portal. Check back soon, or reach out to hello@caprilinks.com in the meantime."
        showAdminLink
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
