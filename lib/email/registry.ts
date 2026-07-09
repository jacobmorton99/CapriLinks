import "server-only";

import type { EmailProvider } from "./provider";
import { StubEmailProvider } from "./providers/stub";
import { ResendEmailProvider } from "./providers/resend";

const _stub = new StubEmailProvider();
const _registry = new Map<string, EmailProvider>([["stub", _stub]]);
let _realProvidersResolved = false;

// Next.js compiles instrumentation.ts and route handlers into separate
// module graphs/layers (middleware, instrumentation, RSC, and route
// handlers are isolated compiler layers even within the same server
// process), so a registration call made from instrumentation.ts does not
// reliably reach the module instance a route handler imports. Resolving the
// real provider lazily, on first use, inside this same module keeps
// registration self-contained regardless of which layer loads it.
function ensureRealProvidersResolved(): void {
  if (_realProvidersResolved) return;
  _realProvidersResolved = true;
  const resend = ResendEmailProvider.fromEnvironment();
  if (resend) _registry.set(resend.name, resend);
}

// Still available for explicit registration (e.g. tests, or a future
// provider that isn't resolvable purely from environment variables).
export function registerEmailProvider(provider: EmailProvider): void {
  _registry.set(provider.name, provider);
}

// Resolve the active provider: first configured non-stub wins; fallback to stub.
export function getEmailProvider(preferredName?: string): EmailProvider {
  ensureRealProvidersResolved();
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
