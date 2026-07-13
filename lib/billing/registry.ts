import "server-only";

import type { BillingProvider } from "./provider";
import { NoopBillingProvider } from "./providers/noop";
import { StripeBillingProvider } from "./providers/stripe";

const _noop = new NoopBillingProvider();
const _registry = new Map<string, BillingProvider>([["noop", _noop]]);

export function registerBillingProvider(provider: BillingProvider): void {
  _registry.set(provider.name, provider);
}

export function getBillingProvider(preferredName?: string): BillingProvider {
  // Next.js can evaluate instrumentation and route/server-action modules in
  // separate graphs. Resolve the test-mode Stripe adapter lazily here so
  // provider detection never depends on a process-local registration side effect.
  if (!_registry.has("stripe")) {
    const stripe = StripeBillingProvider.fromEnvironment();
    if (stripe) _registry.set(stripe.name, stripe);
  }
  if (preferredName) {
    const preferred = _registry.get(preferredName);
    if (preferred?.isConfigured()) return preferred;
  }
  for (const [name, provider] of _registry.entries()) {
    if (name !== "noop" && provider.isConfigured()) return provider;
  }
  return _noop;
}

export function getActiveBillingProviderName(): string {
  return getBillingProvider().name;
}

export function isRealBillingProviderConfigured(): boolean {
  return getActiveBillingProviderName() !== "noop";
}
