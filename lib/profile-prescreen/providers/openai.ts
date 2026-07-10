import "server-only";

import type { ProfilePrescreenProvider, ProfilePrescreenProviderResult, ProfilePrescreenRequest } from "./contracts";
import { checkRateLimit } from "../../ai-front-desk/providers/rate-limit.mjs";
import { parsePrescreenJson } from "../validate.mjs";

const DEFAULT_MODEL = "gpt-5.4-mini";
const REQUEST_TIMEOUT_MS = 4000;
const MAX_TOKENS = 900;

// Primary live pre-screen provider, mirroring
// lib/ai-front-desk/providers/openai.ts's shape and safety guarantees
// (timeout, rate limit, never logs the key, every failure throws — the
// orchestrator is what turns a throw into an "unavailable" result, this
// class never degrades silently on its own).
export class OpenAiProfilePrescreenProvider implements ProfilePrescreenProvider {
  readonly name = "openai";

  private constructor(
    private readonly apiKey: string,
    private readonly model: string
  ) {}

  static fromEnvironment(): OpenAiProfilePrescreenProvider | null {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return null;
    return new OpenAiProfilePrescreenProvider(apiKey, process.env.PROFILE_PRESCREEN_OPENAI_MODEL || DEFAULT_MODEL);
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  async screenProfile(request: ProfilePrescreenRequest): Promise<ProfilePrescreenProviderResult> {
    const rateLimit = checkRateLimit(`profile-prescreen:${request.organizationId}`, { maxCalls: 5, windowMs: 60_000 });
    if (!rateLimit.allowed) {
      throw new Error("OpenAI profile pre-screen skipped: rate limit exceeded for this organization");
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
            { role: "system", content: request.systemPrompt },
            { role: "user", content: request.userPrompt }
          ],
          max_completion_tokens: MAX_TOKENS,
          temperature: 0,
          response_format: { type: "json_object" }
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(`OpenAI profile pre-screen request failed with status ${response.status}`);
      }

      const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const raw = data.choices?.[0]?.message?.content?.trim();
      if (!raw) throw new Error("OpenAI profile pre-screen returned an empty response");

      const parsed = parsePrescreenJson(raw);
      return { status: parsed.status, flags: parsed.flags, model: this.model };
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("OpenAI profile pre-screen request timed out");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}
