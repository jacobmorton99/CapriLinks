// Provider-neutral crawler interface. The noop implementation is the safe
// default when FIRECRAWL_API_KEY is absent; Firecrawl registers in Phase 5.6+.
// All approval decisions stay with human admin reviewers — this layer only
// produces raw extracted content, never AI-ready knowledge.

export interface ExtractedPage {
  pageUrl: string;
  title?: string | null;
  extractedText?: string | null;
  contentHash?: string | null;
  metadata?: Record<string, unknown>;
}

export interface CrawlResult {
  success: boolean;
  pages: ExtractedPage[];
  errorMessage?: string | null;
  // External provider job ID for async providers (e.g. Firecrawl).
  // null/undefined = crawl complete; non-null string = still in progress.
  crawlJobId?: string | null;
}

export interface CrawlerProvider {
  readonly name: string;
  isConfigured(): boolean;
  // Start a crawl. Async providers return immediately with crawlJobId set;
  // sync providers return pages directly.
  crawlWebsite(
    organizationId: string,
    locationId: string,
    jobId: string,
    websiteUrl: string
  ): Promise<CrawlResult>;
  // Retrieve results for an in-progress async crawl. Optional — sync
  // providers (and noop) do not implement this.
  fetchCrawlResults?(externalJobId: string): Promise<CrawlResult>;
}
