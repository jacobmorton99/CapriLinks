import "server-only";

import type { BillingProvider } from "./provider";
import { NoopBillingProvider } from "./providers/noop";

const _noop = new NoopBillingProvider();
const _registry = new Map<string, BillingProvider>([["noop", _noop]]);

export function registerBillingProvider(provider: BillingProvider): void {
  _registry.set(provider.name, provider);
}

export function getBillingProvider(preferredName?: string): BillingProvider {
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
