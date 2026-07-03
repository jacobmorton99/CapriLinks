import "server-only";

import type { AiFrontDeskProvider } from "./contracts";
import { NoopAiFrontDeskProvider } from "./noop";
import { OpenAiFrontDeskProvider } from "./openai";
import { AnthropicAiFrontDeskProvider } from "./anthropic";

// Same registry shape as lib/observability/registry.ts and lib/email/registry.ts:
// register real providers at startup; resolution always falls back to noop so
// missing OPENAI_API_KEY / ANTHROPIC_API_KEY (Phase 5.4) can never crash a request.
const _noop = new NoopAiFrontDeskProvider();
const _registry = new Map<string, AiFrontDeskProvider>([["noop", _noop]]);

// OpenAI is primary; Anthropic is the optional secondary fallback/review
// provider (per Phase 5.4 scope) — this fixed order is the tie-breaker when
// resolving without an explicit preferredName, never the registration order.
const LIVE_PROVIDER_PRIORITY = ["openai", "anthropic"] as const;

// No top-level "app startup" hook exists in this serverless/Next.js app (every
// other domain's registry — billing, email, observability — has the same gap
// and has never been wired up either), so live providers are registered
// lazily, exactly once per process, on first resolution. Each constructor
// reads its own env var and simply returns null when absent — nothing here
// ever throws for a missing key.
let _liveProvidersInitialized = false;
function ensureLiveProvidersRegistered(): void {
  if (_liveProvidersInitialized) return;
  _liveProvidersInitialized = true;

  const openAi = OpenAiFrontDeskProvider.fromEnvironment();
  if (openAi) _registry.set(openAi.name, openAi);

  const anthropic = AnthropicAiFrontDeskProvider.fromEnvironment();
  if (anthropic) _registry.set(anthropic.name, anthropic);
}

// Register a real provider at startup when credentials and configuration are
// available. Registering "noop" is a no-op — it is always present as the
// fallback. Exposed publicly (in addition to the automatic env-based
// registration above) so tests can register a fake provider without real
// API keys.
export function registerAiFrontDeskProvider(provider: AiFrontDeskProvider): void {
  _registry.set(provider.name, provider);
}

// Resolve the active provider: an explicit preferredName wins if configured;
// otherwise OpenAI (primary) then Anthropic (secondary fallback/review) are
// tried in that fixed order; otherwise noop.
export function getAiFrontDeskProvider(preferredName?: string): AiFrontDeskProvider {
  ensureLiveProvidersRegistered();

  if (preferredName) {
    const preferred = _registry.get(preferredName);
    if (preferred?.isConfigured()) return preferred;
  }
  for (const name of LIVE_PROVIDER_PRIORITY) {
    const provider = _registry.get(name);
    if (provider?.isConfigured()) return provider;
  }
  return _noop;
}

export function getActiveAiFrontDeskProviderName(): string {
  return getAiFrontDeskProvider().name;
}

export function isRealAiFrontDeskProviderConfigured(): boolean {
  return getActiveAiFrontDeskProviderName() !== "noop";
}
