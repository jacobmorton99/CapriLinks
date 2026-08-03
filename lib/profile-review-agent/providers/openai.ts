import "server-only";

import outputSchema from "@/docs/architecture/profile-review-agent/model-output-v2.schema.json";

import {
  executeOpenAiProfileReviewRequest
} from "@/lib/profile-review-agent/providers/openai-transport.mjs";

import type {
  ProfileReviewProvider,
  ProfileReviewProviderRequest,
  ProfileReviewProviderResult
} from "./contracts";

type FetchLike = typeof fetch;

export class OpenAiProfileReviewProvider
  implements ProfileReviewProvider
{
  readonly name = "openai" as const;

  constructor(
    private readonly apiKey: string,
    private readonly requestTimeoutMs: number,
    private readonly fetchImplementation: FetchLike = fetch
  ) {}

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  async review(
    request: ProfileReviewProviderRequest,
    parentSignal: AbortSignal
  ): Promise<ProfileReviewProviderResult> {
    return executeOpenAiProfileReviewRequest({
      apiKey: this.apiKey,
      requestTimeoutMs: this.requestTimeoutMs,
      fetchImplementation: this.fetchImplementation,
      outputSchema,
      request,
      parentSignal
    });
  }
}
