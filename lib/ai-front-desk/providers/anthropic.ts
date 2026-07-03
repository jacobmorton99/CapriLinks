import "server-only";

import type { AiFrontDeskAnswerRequest, AiFrontDeskAnswerResult, AiFrontDeskProvider } from "./contracts";
import { checkRateLimit } from "./rate-limit.mjs";

const DEFAULT_MODEL = "claude-sonnet-4-6";
const ANTHROPIC_VERSION = "2023-06-01";
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_ANSWER_LENGTH = 2000;
const MAX_TOKENS = 300;

const SYSTEM_PROMPT =
  "You are a front-desk assistant for a local business. Answer ONLY using the knowledge snippet provided. " +
  "If the snippet does not fully answer the question, say so briefly instead of guessing. " +
  "Keep the answer to 2-3 sentences. Never invent information that is not in the snippet.";

function buildUserPrompt(request: AiFrontDeskAnswerRequest): string {
  const context = request.groundingContext;
  const knowledge = context
    ? `Knowledge snippet (${context.sourceType} — ${context.title}): ${context.summary ?? "No additional detail on file."}`
    : "No knowledge snippet was provided for this question.";
  return `${knowledge}\n\nCustomer question: ${request.question}`;
}

// Optional secondary provider — registered by the registry only when
// ANTHROPIC_API_KEY is present (see registry.ts). Today the registry only
// resolves this when OpenAI is unavailable/unconfigured (fallback), or when
// explicitly requested by name; it is architected as a review/fallback path,
// not a default primary, per Phase 5.4 scope. Same safety contract as
// OpenAiFrontDeskProvider: every failure throws, never sets
// confidence/escalate, and the engine remains the only authority on those.
export class AnthropicAiFrontDeskProvider implements AiFrontDeskProvider {
  readonly name = "anthropic";

  private constructor(
    private readonly apiKey: string,
    private readonly model: string
  ) {}

  static fromEnvironment(): AnthropicAiFrontDeskProvider | null {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return null;
    return new AnthropicAiFrontDeskProvider(apiKey, process.env.ANTHROPIC_MODEL || DEFAULT_MODEL);
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  async answerQuestion(request: AiFrontDeskAnswerRequest): Promise<AiFrontDeskAnswerResult> {
    const rateLimit = checkRateLimit(request.organizationId);
    if (!rateLimit.allowed) {
      throw new Error("Anthropic request skipped: rate limit exceeded for this organization");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": this.apiKey,
          "anthropic-version": ANTHROPIC_VERSION
        },
        body: JSON.stringify({
          model: this.model,
          system: SYSTEM_PROMPT,
          max_tokens: MAX_TOKENS,
          messages: [{ role: "user", content: buildUserPrompt(request) }]
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(`Anthropic request failed with status ${response.status}`);
      }

      const data = (await response.json()) as { content?: Array<{ type?: string; text?: string }> };
      const answer = data.content?.find((block) => block.type === "text")?.text?.trim();
      if (!answer) throw new Error("Anthropic returned an empty response");
      if (answer.length > MAX_ANSWER_LENGTH) throw new Error("Anthropic returned an unsafely long response");

      return {
        providerName: this.name,
        answer,
        confidence: 0,
        sourceGrounded: Boolean(request.groundingContext),
        escalate: false
      };
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("Anthropic request timed out");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}
