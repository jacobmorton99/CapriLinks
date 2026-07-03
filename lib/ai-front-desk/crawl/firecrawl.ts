import "server-only";

import { createHash } from "node:crypto";

import type { CrawlerProvider, CrawlResult, ExtractedPage } from "./contracts";

const FIRECRAWL_BASE_URL = "https://api.firecrawl.dev";
const CRAWL_PAGE_LIMIT = 25;
const REQUEST_TIMEOUT_MS = 15_000;

// Firecrawl v1 API response shapes
interface FirecrawlStartResponse {
  success: boolean;
  id?: string;
  error?: string;
}

interface FirecrawlPageData {
  url?: string;
  markdown?: string;
  metadata?: {
    title?: string;
    sourceURL?: string;
    [key: string]: unknown;
  };
}

interface FirecrawlPollResponse {
  status: "scraping" | "completed" | "failed" | "cancelled";
  data?: FirecrawlPageData[];
  error?: string;
}

function sha256Short(content: string): string {
  return createHash("sha256").update(content).digest("hex").slice(0, 16);
}

function parseFirecrawlPage(page: FirecrawlPageData): ExtractedPage {
  const pageUrl = page.metadata?.sourceURL ?? page.url ?? "";
  const extractedText = page.markdown ?? null;
  return {
    pageUrl,
    title: page.metadata?.title ?? null,
    extractedText,
    contentHash: extractedText ? sha256Short(pageUrl + extractedText) : null,
    metadata: page.metadata as Record<string, unknown> | undefined
  };
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export class FirecrawlCrawlerProvider implements CrawlerProvider {
  readonly name = "firecrawl";
  private readonly apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  static fromEnvironment(): FirecrawlCrawlerProvider | null {
    const key = process.env.FIRECRAWL_API_KEY;
    if (!key) return null;
    return new FirecrawlCrawlerProvider(key);
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  // Starts a Firecrawl crawl job asynchronously and returns immediately.
  // The returned crawlJobId is the Firecrawl job reference; use
  // fetchCrawlResults() to retrieve pages once the crawl finishes.
  async crawlWebsite(
    _organizationId: string,
    _locationId: string,
    _jobId: string,
    websiteUrl: string
  ): Promise<CrawlResult> {
    try {
      const response = await fetchWithTimeout(
        `${FIRECRAWL_BASE_URL}/v1/crawl`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            url: websiteUrl,
            limit: CRAWL_PAGE_LIMIT,
            scrapeOptions: { formats: ["markdown"] }
          })
        },
        REQUEST_TIMEOUT_MS
      );

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? `Firecrawl crawl start failed: HTTP ${response.status}`);
      }

      const data = (await response.json()) as FirecrawlStartResponse;
      if (!data.success || !data.id) {
        throw new Error(data.error ?? "Firecrawl did not return a job ID");
      }

      return { success: true, pages: [], crawlJobId: data.id };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { success: false, pages: [], errorMessage: message };
    }
  }

  // Fetches results from a previously-started Firecrawl job.
  // crawlJobId === null in the return value signals completion.
  // crawlJobId === externalJobId signals still in progress.
  async fetchCrawlResults(externalJobId: string): Promise<CrawlResult> {
    try {
      const response = await fetchWithTimeout(
        `${FIRECRAWL_BASE_URL}/v1/crawl/${externalJobId}`,
        {
          headers: { Authorization: `Bearer ${this.apiKey}` }
        },
        REQUEST_TIMEOUT_MS
      );

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? `Firecrawl poll failed: HTTP ${response.status}`);
      }

      const data = (await response.json()) as FirecrawlPollResponse;

      if (data.status === "failed" || data.status === "cancelled") {
        return {
          success: false,
          pages: [],
          errorMessage: data.error ?? `Firecrawl job ${data.status}`
        };
      }

      const pages = (data.data ?? []).map(parseFirecrawlPage);
      const isComplete = data.status === "completed";

      return {
        success: true,
        pages: isComplete ? pages : [],
        // null = done; non-null = still processing (caller should retry)
        crawlJobId: isComplete ? null : externalJobId
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { success: false, pages: [], errorMessage: message };
    }
  }
}
