import type { ProfileReviewModelConfigurationV1 } from "../contract.mjs";

export type ProfileReviewProviderRequest = {
  providerProjection: Record<string, unknown>;
  configuration: ProfileReviewModelConfigurationV1;
  safetyIdentifier: string;
};

export type ProfileReviewProviderResult = {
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

export interface ProfileReviewProvider {
  readonly name: "openai";
  isConfigured(): boolean;
  review(
    request: ProfileReviewProviderRequest,
    signal: AbortSignal
  ): Promise<ProfileReviewProviderResult>;
}
