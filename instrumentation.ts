// Next.js instrumentation hook — runs once when the server process starts.
// Registers real billing/email providers so each registry can select them
// over its stub/noop fallback.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { StripeBillingProvider } = await import("./lib/billing/providers/stripe");
    const { registerBillingProvider } = await import("./lib/billing/registry");
    const billingProvider = StripeBillingProvider.fromEnvironment();
    if (billingProvider) registerBillingProvider(billingProvider);

    const { ResendEmailProvider } = await import("./lib/email/providers/resend");
    const { registerEmailProvider } = await import("./lib/email/registry");
    const emailProvider = ResendEmailProvider.fromEnvironment();
    if (emailProvider) registerEmailProvider(emailProvider);
  }
}
