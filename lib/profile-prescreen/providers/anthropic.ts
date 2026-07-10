import "server-only";

import type { ProfilePrescreenProvider, ProfilePrescreenProviderResult, ProfilePrescreenRequest } from "./contracts";
import { checkRateLimit } from "../../ai-front-desk/providers/rate-limit.mjs";
import { parsePrescreenJson } from "../validate.mjs";

const DEFAULT_MODEL = "claude-sonnet-4-6";
const ANTHROPIC_VERSION = "2023-06-01";
const REQUEST_TIMEOUT_MS = 4000;
const MAX_TOKENS = 900;

// Secondary/fallback pre-screen provider, resolved only when OpenAI is
// unavailable/unconfigured — same fixed priority pattern as the AI Front
// Desk registry. Same safety contract as the OpenAI pre-screen provider:
// every failure throws, never degrades silently on its own.
export class AnthropicProfilePrescreenProvider implements ProfilePrescreenProvider {
  readonly name = "anthropic";

  private constructor(
    private readonly apiKey: string,
    private readonly model: string
  ) {}

  static fromEnvironment(): AnthropicProfilePrescreenProvider | null {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return null;
    return new AnthropicProfilePrescreenProvider(apiKey, process.env.PROFILE_PRESCREEN_ANTHROPIC_MODEL || DEFAULT_MODEL);
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  async screenProfile(request: ProfilePrescreenRequest): Promise<ProfilePrescreenProviderResult> {
    const rateLimit = checkRateLimit(`profile-prescreen:${request.organizationId}`, { maxCalls: 5, windowMs: 60_000 });
    if (!rateLimit.allowed) {
      throw new Error("Anthropic profile pre-screen skipped: rate limit exceeded for this organization");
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
          system: request.systemPrompt,
          max_tokens: MAX_TOKENS,
          messages: [{ role: "user", content: request.userPrompt }]
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(`Anthropic profile pre-screen request failed with status ${response.status}`);
      }

      const data = (await response.json()) as { content?: Array<{ type?: string; text?: string }> };
      const raw = data.content?.find((block) => block.type === "text")?.text?.trim();
      if (!raw) throw new Error("Anthropic profile pre-screen returned an empty response");

      const parsed = parsePrescreenJson(raw);
      return { status: parsed.status, flags: parsed.flags, model: this.model };
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("Anthropic profile pre-screen request timed out");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}
