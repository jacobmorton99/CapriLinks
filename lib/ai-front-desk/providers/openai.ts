import "server-only";

import type { AiFrontDeskAnswerRequest, AiFrontDeskAnswerResult, AiFrontDeskProvider } from "./contracts";
import { checkRateLimit } from "./rate-limit.mjs";

const DEFAULT_MODEL = "gpt-5.4-mini";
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

// Primary live AI Front Desk provider. Registered by the registry only when
// OPENAI_API_KEY is present (see registry.ts) — this class is never
// constructed at all otherwise, so a missing key can never crash anything.
// Every failure mode (timeout, non-2xx, empty/oversized response) throws;
// lib/ai-front-desk/answer-engine.ts catches and falls back to its own
// source-grounded template. This provider never sets confidence/escalate —
// the engine's Phase 5.3 rules remain the only authority on those.
export class OpenAiFrontDeskProvider implements AiFrontDeskProvider {
  readonly name = "openai";

  private constructor(
    private readonly apiKey: string,
    private readonly model: string
  ) {}

  static fromEnvironment(): OpenAiFrontDeskProvider | null {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return null;
    return new OpenAiFrontDeskProvider(apiKey, process.env.OPENAI_MODEL || DEFAULT_MODEL);
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  async answerQuestion(request: AiFrontDeskAnswerRequest): Promise<AiFrontDeskAnswerResult> {
    const rateLimit = checkRateLimit(request.organizationId);
    if (!rateLimit.allowed) {
      throw new Error("OpenAI request skipped: rate limit exceeded for this organization");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: buildUserPrompt(request) }
          ],
          max_completion_tokens: MAX_TOKENS,
          temperature: 0.2
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(`OpenAI request failed with status ${response.status}`);
      }

      const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const answer = data.choices?.[0]?.message?.content?.trim();
      if (!answer) throw new Error("OpenAI returned an empty response");
      if (answer.length > MAX_ANSWER_LENGTH) throw new Error("OpenAI returned an unsafely long response");

      return {
        providerName: this.name,
        answer,
        // Ignored by the engine — see contracts.ts / answer-engine.ts.
        confidence: 0,
        sourceGrounded: Boolean(request.groundingContext),
        escalate: false
      };
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("OpenAI request timed out");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}
