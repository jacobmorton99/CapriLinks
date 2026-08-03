import type { ProfileReviewModelConfigurationV1 } from "../contract.mjs";

export const PROFILE_REVIEW_OPENAI_ENDPOINT: string;
export const PROFILE_REVIEW_OUTPUT_FORMAT_NAME: string;

export function buildOpenAiProfileReviewRequest(params: {
  providerProjection: Record<string, unknown>;
  configuration: ProfileReviewModelConfigurationV1;
  safetyIdentifier: string;
  outputSchema: Record<string, unknown>;
}): Record<string, unknown>;

export function parseOpenAiProfileReviewResponse(
  response: unknown,
  requestedModel?: string
): {
  provider: "openai";
  providerResponseId: string;
  requestedModel: string;
  actualModel: string;
  output: unknown;
  usage: {
    inputTokens: number | null;
    cachedInputTokens: number | null;
    outputTokens: number | null;
    reasoningTokens: number | null;
    totalTokens: number | null;
  };
};
