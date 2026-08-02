import { AuthCard } from "@/components/auth-card";
import { AssistedAccessNotice } from "@/components/assisted-access-notice";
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
      <AssistedAccessNotice
        title="Account access is handled by our team."
        description="Portal sign-in for your business is arranged directly with CapriLinks. Contact us and we'll get you into your workspace."
        primaryAction={{ href: "/contact", label: "Contact CapriLinks" }}
        secondaryAction={{ href: "/packages#package-demo", label: "See it in action" }}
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
