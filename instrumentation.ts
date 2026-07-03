// Next.js instrumentation hook — runs once when the server process starts.
// Registers real billing providers so the registry can select them over the noop fallback.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { StripeBillingProvider } = await import("./lib/billing/providers/stripe");
    const { registerBillingProvider } = await import("./lib/billing/registry");
    const provider = StripeBillingProvider.fromEnvironment();
    if (provider) registerBillingProvider(provider);
  }
}
