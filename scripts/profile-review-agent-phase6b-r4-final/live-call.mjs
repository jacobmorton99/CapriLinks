// Phase 6B-R4 final live-success verification: the ONE authorized real
// OpenAI request. Run manually, once, only after the offline preflight has
// passed and the API key file exists at the path below.
//
// lib/profile-review-agent/{worker.ts,database.ts,providers/openai.ts} all
// start with `import "server-only"`, a Next.js-internal virtual module
// plain `node` cannot resolve. This script calls runProfileReviewWorkerBatch
// (runtime.mjs, no server-only import) directly instead, reimplementing
// database.ts's thin RPC-name/param mapping and openai.ts's thin
// apiKey/requestTimeoutMs -> executeOpenAiProfileReviewRequest wiring
// locally, exactly as Phase 6B-R3's verify-succeeded-path.mjs did for the
// database side -- not a modification of either file, a verification-only
// stand-in that calls the same real transport function production code
// calls, against the real OpenAI endpoint.
//
// batchSize is hardcoded to 1 and this script performs exactly one
// runProfileReviewWorkerBatch call -- no loop, no retry.

import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";

import { createClient } from "@supabase/supabase-js";

import { parseProfileReviewRuntimeConfiguration } from "../../lib/profile-review-agent/contract.mjs";
import { runProfileReviewWorkerBatch } from "../../lib/profile-review-agent/runtime.mjs";
import { executeOpenAiProfileReviewRequest } from "../../lib/profile-review-agent/providers/openai-transport.mjs";

const REPO_ROOT = process.cwd();
const SUPABASE_URL = "http://127.0.0.1:54321";
const SERVICE_ROLE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";
const API_KEY_FILE_PATH = path.join(
  "C:/Users/admin/AppData/Local/Temp/claude/c--Users-admin-Desktop-CC-PROJECT/63b2d5a1-7814-4bf6-b575-ac7ce27a72cf/scratchpad/capri-pra-r4-final",
  "OPENAI_API_KEY.secret"
);

const outputSchemaV2 = JSON.parse(
  readFileSync(
    path.join(
      REPO_ROOT,
      "docs/architecture/profile-review-agent/model-output-v2.schema.json"
    ),
    "utf8"
  )
);

const client = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
});

function expectNoError(operation, result) {
  if (result.error) {
    throw new Error(
      `Profile Review Agent database operation failed: ${operation}: ${result.error.message}`
    );
  }
  return result.data;
}

function expectString(operation, value) {
  if (typeof value !== "string" || !value) {
    throw new Error(`Profile Review Agent ${operation} returned no identifier`);
  }
  return value;
}

// Mirrors lib/profile-review-agent/database.ts's RPC name/param mapping
// exactly, for verification purposes only against a disposable stack.
const repository = {
  async reconcileExpired(environment, batchSize) {
    const result = await client.rpc(
      "reconcile_expired_profile_review_agent_runs",
      { target_environment: environment, batch_size: batchSize }
    );
    return Number(expectNoError("reconcile", result));
  },
  async claim(environment, workerId, batchSize, leaseSeconds) {
    const result = await client.rpc("claim_profile_review_agent_runs", {
      target_environment: environment,
      worker_id: workerId,
      batch_size: batchSize,
      lease_seconds: leaseSeconds
    });
    return expectNoError("claim", result);
  },
  async loadClaimedSource(runId, leaseToken) {
    const result = await client.rpc(
      "load_profile_review_agent_claimed_source",
      { target_run_id: runId, target_lease_token: leaseToken }
    );
    return expectNoError("load_claimed_source", result);
  },
  async recordInput(runId, leaseToken, snapshot, projection) {
    const result = await client.rpc("record_profile_review_agent_input", {
      target_run_id: runId,
      target_lease_token: leaseToken,
      normalized_snapshot: snapshot,
      provider_projection: projection
    });
    return expectString("record_input", expectNoError("record_input", result));
  },
  async renewLease(runId, leaseToken, leaseSeconds) {
    const result = await client.rpc("renew_profile_review_agent_lease", {
      target_run_id: runId,
      target_lease_token: leaseToken,
      lease_seconds: leaseSeconds
    });
    return expectString("renew_lease", expectNoError("renew_lease", result));
  },
  async acquireProviderFence(runId, leaseToken) {
    const result = await client.rpc(
      "acquire_profile_review_agent_provider_fence",
      { target_run_id: runId, target_lease_token: leaseToken }
    );
    return expectNoError("acquire_provider_fence", result);
  },
  async cancel(runId, leaseToken, reason) {
    const result = await client.rpc("cancel_profile_review_agent_run", {
      target_run_id: runId,
      target_lease_token: leaseToken,
      cancellation_reason: reason
    });
    return expectString("cancel", expectNoError("cancel", result));
  },
  async fail(runId, leaseToken, dispatchToken, failure) {
    const result = await client.rpc(
      "fail_profile_review_agent_run_with_identity",
      {
        target_run_id: runId,
        target_lease_token: leaseToken,
        target_dispatch_token: dispatchToken,
        failure_classification: failure.classification,
        safe_summary: failure.safeSummary,
        provider_http_status: failure.providerHttpStatus,
        safe_detail: failure.safeDetail,
        returned_model: failure.providerIdentity.actualModel,
        returned_provider_response_id: failure.providerIdentity.providerResponseId,
        input_tokens: failure.providerIdentity.usage.inputTokens,
        cached_input_tokens: failure.providerIdentity.usage.cachedInputTokens,
        output_tokens: failure.providerIdentity.usage.outputTokens,
        reasoning_tokens: failure.providerIdentity.usage.reasoningTokens,
        total_tokens: failure.providerIdentity.usage.totalTokens,
        duration_ms: failure.providerIdentity.durationMs
      }
    );
    return expectString("fail", expectNoError("fail", result));
  },
  async complete(runId, leaseToken, dispatchToken, resultValue) {
    const result = await client.rpc(
      "complete_profile_review_agent_run_guarded",
      {
        target_run_id: runId,
        target_lease_token: leaseToken,
        target_dispatch_token: dispatchToken,
        returned_model: resultValue.returnedModel,
        provider_response_id: resultValue.providerResponseId,
        assessment_summary: resultValue.assessmentSummary,
        finding_limit_reached: resultValue.findingLimitReached,
        submitted_findings: resultValue.submittedFindings,
        valid_model_output: resultValue.validModelOutput,
        input_tokens: resultValue.usage.inputTokens,
        cached_input_tokens: resultValue.usage.cachedInputTokens,
        output_tokens: resultValue.usage.outputTokens,
        reasoning_tokens: resultValue.usage.reasoningTokens,
        total_tokens: resultValue.usage.totalTokens,
        duration_ms: resultValue.durationMs
      }
    );
    return expectString("complete", expectNoError("complete", result));
  }
};

const apiKey = readFileSync(API_KEY_FILE_PATH, "utf8").trim();
if (!apiKey) {
  throw new Error("API key file is empty");
}
// Never logged, never included in any thrown error, never returned from
// createProvider/review -- read once into a local const and only ever
// passed by reference into executeOpenAiProfileReviewRequest's apiKey arg.

const safetyHmacSecret = randomBytes(32).toString("hex");

const configuration = parseProfileReviewRuntimeConfiguration({
  NODE_ENV: "development",
  NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL,
  PROFILE_REVIEW_AGENT_MODE: "shadow",
  PROFILE_REVIEW_AGENT_ENVIRONMENT: "development",
  PROFILE_REVIEW_AGENT_PROVIDER: "openai",
  PROFILE_REVIEW_AGENT_MODEL: "gpt-5.6-terra",
  PROFILE_REVIEW_AGENT_REASONING_EFFORT: "medium",
  PROFILE_REVIEW_AGENT_MAX_OUTPUT_TOKENS: "12000",
  PROFILE_REVIEW_AGENT_REQUEST_TIMEOUT_MS: "60000",
  PROFILE_REVIEW_AGENT_AUTOMATIC_FALLBACK: "false",
  PROFILE_REVIEW_OPENAI_API_KEY: apiKey,
  PROFILE_REVIEW_AGENT_SAFETY_HMAC_SECRET: safetyHmacSecret
});

if (!configuration.valid || !configuration.appGateEnabled) {
  console.error(
    "Runtime configuration is not valid/gate-enabled:",
    configuration.errors
  );
  process.exit(1);
}
if (!configuration.databaseBindingTrusted) {
  console.error("Database binding is not trusted (port 54321 required).");
  process.exit(1);
}
console.log(
  `Runtime configuration OK. promptVersion=${configuration.configuration.promptVersion} outputSchemaVersion=${configuration.configuration.outputSchemaVersion} configurationFingerprint=${configuration.configurationFingerprint}`
);

function createProvider(runtimeConfiguration) {
  return {
    name: "openai",
    isConfigured() {
      return Boolean(runtimeConfiguration.apiKey);
    },
    async review(request, signal) {
      return executeOpenAiProfileReviewRequest({
        apiKey: runtimeConfiguration.apiKey,
        requestTimeoutMs: runtimeConfiguration.requestTimeoutMs,
        fetchImplementation: fetch,
        outputSchema: outputSchemaV2,
        request,
        parentSignal: signal
      });
    }
  };
}

const outcomes = await runProfileReviewWorkerBatch({
  repository,
  getRuntimeConfiguration: () => configuration,
  createProvider,
  workerId: `phase6b-r4-final-${Date.now()}`,
  batchSize: 1,
  leaseSeconds: 180
});

console.log(JSON.stringify({ outcomes }, null, 2));

if (outcomes.length !== 1) {
  console.error(`Expected exactly one outcome, got ${outcomes.length}.`);
  process.exit(1);
}
console.log(`PHASE6B_R4_FINAL_LIVE_CALL_DONE status=${outcomes[0].status}`);
