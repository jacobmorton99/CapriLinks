import "server-only";

import type { EmailProvider } from "./provider";
import { StubEmailProvider } from "./providers/stub";

const _stub = new StubEmailProvider();
const _registry = new Map<string, EmailProvider>([["stub", _stub]]);

// Register a real provider at startup when its credentials are available.
// Calling this with name="stub" is a no-op (stub is always registered).
export function registerEmailProvider(provider: EmailProvider): void {
  _registry.set(provider.name, provider);
}

// Resolve the active provider: first configured non-stub wins; fallback to stub.
export function getEmailProvider(preferredName?: string): EmailProvider {
  if (preferredName) {
    const preferred = _registry.get(preferredName);
    if (preferred?.isConfigured()) return preferred;
  }
  for (const [name, provider] of _registry.entries()) {
    if (name !== "stub" && provider.isConfigured()) return provider;
  }
  return _stub;
}

export function getActiveProviderName(): string {
  return getEmailProvider().name;
}

export function isRealProviderConfigured(): boolean {
  return getActiveProviderName() !== "stub";
}
