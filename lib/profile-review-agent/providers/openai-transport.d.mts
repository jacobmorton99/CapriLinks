import type {
  ProfileReviewProviderRequest,
  ProfileReviewProviderResult
} from "./contracts";

export function executeOpenAiProfileReviewRequest(params: {
  apiKey: string;
  requestTimeoutMs: number;
  fetchImplementation: typeof fetch;
  outputSchema: Record<string, unknown>;
  request: ProfileReviewProviderRequest;
  parentSignal: AbortSignal;
}): Promise<ProfileReviewProviderResult>;
