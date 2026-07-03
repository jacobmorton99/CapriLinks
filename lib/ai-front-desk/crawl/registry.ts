import "server-only";

import type { CrawlerProvider } from "./contracts";
import { FirecrawlCrawlerProvider } from "./firecrawl";
import { NoopCrawlerProvider } from "./noop";

const _noop = new NoopCrawlerProvider();
let _provider: CrawlerProvider = _noop;
let _registered = false;

// Lazy registration — called once per process the first time getCrawlerProvider
// is invoked. Registers the Firecrawl provider when FIRECRAWL_API_KEY is set;
// falls back to the noop provider when the key is absent so the build and all
// tests are always safe without a real API key.
function ensureCrawlerProviderRegistered(): void {
  if (_registered) return;
  _registered = true;
  const fc = FirecrawlCrawlerProvider.fromEnvironment();
  if (fc) _provider = fc;
}

export function getCrawlerProvider(): CrawlerProvider {
  ensureCrawlerProviderRegistered();
  return _provider;
}

// Used by tests to inject a mock without modifying env.
export function registerCrawlerProvider(provider: CrawlerProvider): void {
  _provider = provider;
}

export function resetCrawlerRegistry(): void {
  _provider = _noop;
  _registered = false;
}

export function isRealCrawlerConfigured(): boolean {
  return getCrawlerProvider().name !== "noop";
}
