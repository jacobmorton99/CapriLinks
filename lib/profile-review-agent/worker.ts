import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import {
  parseProfileReviewRuntimeConfiguration
} from "@/lib/profile-review-agent/contract.mjs";
import {
  SupabaseProfileReviewRepository,
  type ProfileReviewRpcClient
} from "@/lib/profile-review-agent/database";
import { OpenAiProfileReviewProvider } from "@/lib/profile-review-agent/providers/openai";
import { runProfileReviewWorkerBatch } from "@/lib/profile-review-agent/runtime.mjs";

function currentConfiguration() {
  return parseProfileReviewRuntimeConfiguration(process.env);
}

export async function processProfileReviewAgentBatch(
  workerId: string,
  options: {
    signal?: AbortSignal;
  } = {}
) {
  const initial = currentConfiguration();
  if (
    !initial.environment ||
    !initial.databaseBindingTrusted
  ) {
    return [];
  }

  const client =
    createAdminClient() as unknown as ProfileReviewRpcClient;
  const repository = new SupabaseProfileReviewRepository(client);
  return runProfileReviewWorkerBatch({
    repository,
    getRuntimeConfiguration: currentConfiguration,
    createProvider: (configuration) =>
      new OpenAiProfileReviewProvider(
        configuration.apiKey ?? "",
        configuration.requestTimeoutMs
    ),
    workerId,
    batchSize: 1,
    leaseSeconds: 180,
    signal: options.signal
  });
}
