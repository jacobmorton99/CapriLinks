import "server-only";

import type { CrawlerProvider, CrawlResult } from "./contracts";

// Safe default when FIRECRAWL_API_KEY is absent (Phase 5.5) or any other
// real crawler is not configured. Returns success with zero pages so the
// job stays in 'pending' status for a real crawler to pick up later.
// Never makes any external network call.
export class NoopCrawlerProvider implements CrawlerProvider {
  readonly name = "noop";

  isConfigured(): boolean {
    return false;
  }

  async crawlWebsite(
    _organizationId: string,
    _locationId: string,
    _jobId: string,
    _websiteUrl: string
  ): Promise<CrawlResult> {
    return { success: true, pages: [], errorMessage: null };
  }

  static fromEnvironment(): NoopCrawlerProvider {
    return new NoopCrawlerProvider();
  }
}
