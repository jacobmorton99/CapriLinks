import "server-only";

import type { ProfilePrescreenProvider } from "./contracts";
import { OpenAiProfilePrescreenProvider } from "./openai";
import { AnthropicProfilePrescreenProvider } from "./anthropic";

// Same registry shape as lib/ai-front-desk/providers/registry.ts, with one
// deliberate difference: there is no noop provider here. A pre-screen that
// silently reports "clean" without ever checking anything would be worse
// than not running at all, so when nothing is configured this resolves to
// null and the orchestrator (lib/profile-prescreen/orchestrator.mjs) treats
// that as an explicit "unavailable" result, never a fake success.
const _registry = new Map<string, ProfilePrescreenProvider>();

const LIVE_PROVIDER_PRIORITY = ["openai", "anthropic"] as const;

let _liveProvidersInitialized = false;
function ensureLiveProvidersRegistered(): void {
  if (_liveProvidersInitialized) return;
  _liveProvidersInitialized = true;

  const openAi = OpenAiProfilePrescreenProvider.fromEnvironment();
  if (openAi) _registry.set(openAi.name, openAi);

  const anthropic = AnthropicProfilePrescreenProvider.fromEnvironment();
  if (anthropic) _registry.set(anthropic.name, anthropic);
}

// Exposed publicly (in addition to the automatic env-based registration
// above) so tests can register a fake provider without real API keys.
export function registerProfilePrescreenProvider(provider: ProfilePrescreenProvider): void {
  _registry.set(provider.name, provider);
}

export function getProfilePrescreenProvider(): ProfilePrescreenProvider | null {
  ensureLiveProvidersRegistered();
  for (const name of LIVE_PROVIDER_PRIORITY) {
    const provider = _registry.get(name);
    if (provider?.isConfigured()) return provider;
  }
  return null;
}
