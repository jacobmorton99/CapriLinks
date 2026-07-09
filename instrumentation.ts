// Next.js instrumentation hook — runs once when the server process starts.
// NOTE: this runs in a separate compiler layer/module graph from route
// handlers (middleware, instrumentation, RSC, and route handlers are
// isolated layers even within the same server process), so registering a
// provider here does not reliably reach the module instance a route handler
// imports. Kept for the billing provider (unchanged, pre-existing behavior —
// not touched by the email provider fix); email now resolves its real
// provider lazily inside lib/email/registry.ts itself instead of depending
// on this hook. See lib/email/registry.ts for the corrected pattern.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { StripeBillingProvider } = await import("./lib/billing/providers/stripe");
    const { registerBillingProvider } = await import("./lib/billing/registry");
    const billingProvider = StripeBillingProvider.fromEnvironment();
    if (billingProvider) registerBillingProvider(billingProvider);
  }
}
