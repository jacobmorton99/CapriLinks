// Next.js instrumentation hook — runs once when the server process starts.
// NOTE: route/server-action module graphs can be isolated from this hook.
// Billing and email registries therefore also resolve providers lazily; this
// eager registration is only a startup optimization, never the authority for
// whether a provider is configured.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { StripeBillingProvider } = await import("./lib/billing/providers/stripe");
    const { registerBillingProvider } = await import("./lib/billing/registry");
    const billingProvider = StripeBillingProvider.fromEnvironment();
    if (billingProvider) registerBillingProvider(billingProvider);
  }
}
