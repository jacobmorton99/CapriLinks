import "server-only";

import type { ObservabilityProvider } from "./provider";
import { NoopObservabilityProvider } from "./providers/noop";

const _noop = new NoopObservabilityProvider();
const _registry = new Map<string, ObservabilityProvider>([["noop", _noop]]);

// Register a real provider at startup when credentials and configuration are available.
// Registering "noop" is a no-op — it is always present as the fallback.
export function registerObservabilityProvider(provider: ObservabilityProvider): void {
  _registry.set(provider.name, provider);
}

// Resolve the active provider: first configured non-noop provider wins; fallback to noop.
export function getObservabilityProvider(preferredName?: string): ObservabilityProvider {
  if (preferredName) {
    const preferred = _registry.get(preferredName);
    if (preferred?.isConfigured()) return preferred;
  }
  for (const [name, provider] of _registry.entries()) {
    if (name !== "noop" && provider.isConfigured()) return provider;
  }
  return _noop;
}

export function getActiveProviderName(): string {
  return getObservabilityProvider().name;
}

export function isRealProviderConfigured(): boolean {
  return getActiveProviderName() !== "noop";
}
