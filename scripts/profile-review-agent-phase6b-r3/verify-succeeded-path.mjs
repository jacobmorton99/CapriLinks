// Phase 6B-R3 disposable verification: proves a valid, v2-schema-compliant
// model finding reaches a genuine "succeeded" outcome through the REAL
// database (real claim RPC, real persistence RPCs, real audit events)
// with only the provider itself mocked -- no OpenAI credential, no network
// call.
//
// lib/profile-review-agent/{worker.ts,database.ts} both start with
// `import "server-only"`, a Next.js-internal virtual module plain `node`
// cannot resolve (the same wall Phase 6A hit). This script calls
// runProfileReviewWorkerBatch (runtime.mjs, no server-only import)
// directly instead, exactly as the existing mocked unit tests do, and
// reimplements database.ts's thin RPC-name/param mapping locally so it
// can run against a real disposable Supabase client -- not a
// modification of database.ts, a verification-only stand-in for it.
//
// Run against a disposable Supabase stack only. Requires:
//   PHASE6B_R3_SUPABASE_URL     (default http://127.0.0.1:54321)
//   PHASE6B_R3_SERVICE_ROLE_KEY (default: local demo key, safe/non-secret)

import { createClient } from "@supabase/supabase-js";

import {
  parseProfileReviewRuntimeConfiguration
} from "../../lib/profile-review-agent/contract.mjs";
import { runProfileReviewWorkerBatch } from "../../lib/profile-review-agent/runtime.mjs";

const SUPABASE_URL =
  process.env.PHASE6B_R3_SUPABASE_URL ?? "http://127.0.0.1:54321";
const SERVICE_ROLE_KEY =
  process.env.PHASE6B_R3_SERVICE_ROLE_KEY ??
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";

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
  // Mocked provider path: never sent over the network, never a real key.
  PROFILE_REVIEW_OPENAI_API_KEY: "mock-only-never-sent",
  PROFILE_REVIEW_AGENT_SAFETY_HMAC_SECRET:
    "phase6b-r3-disposable-verification-secret-32chars-min"
});

if (!configuration.valid || !configuration.appGateEnabled) {
  console.error(
    "Runtime configuration is not valid/gate-enabled:",
    configuration.errors
  );
  process.exit(1);
}

// A valid, v2-schema-compliant finding using human_confirmation_needed's
// locked taxonomy, referencing real fields from the seeded fixture.sql
// profile (business_name).
const MOCK_FINDING = {
  code: "human_confirmation_needed",
  issue_kind: "human_confirmation_required",
  category: "identity",
  severity: "warning",
  vertical: "universal",
  title: "Confirm business name spelling",
  explanation:
    "The submitted business name should be confirmed with an authorized staff member.",
  requested_correction:
    "Confirm the exact legal business name with an authorized staff member.",
  requires_human_confirmation: true,
  primary_field_ref: "/business_name",
  related_field_refs: [],
  evidence: [
    {
      kind: "quoted_text",
      field_ref: "/business_name",
      excerpt: "Phase 6B-R3 Synthetic Co"
    }
  ]
};

function createProvider() {
  return {
    name: "openai",
    isConfigured() {
      return true;
    },
    async review() {
      return {
        provider: "openai",
        providerResponseId: "resp_phase6b_r3_disposable_mock",
        requestedModel: "gpt-5.6-terra",
        actualModel: "gpt-5.6-terra",
        output: {
          assessment_summary:
            "One item needs confirmation with an authorized staff member; no other issues were found.",
          finding_limit_reached: false,
          findings: [MOCK_FINDING]
        },
        usage: {
          inputTokens: 1234,
          cachedInputTokens: 0,
          outputTokens: 321,
          reasoningTokens: 120,
          totalTokens: 1555
        }
      };
    }
  };
}

const outcomes = await runProfileReviewWorkerBatch({
  repository,
  getRuntimeConfiguration: () => configuration,
  createProvider,
  workerId: `phase6b-r3-verify-${Date.now()}`,
  batchSize: 1,
  leaseSeconds: 180
});

console.log(JSON.stringify({ outcomes }, null, 2));

if (outcomes.length !== 1 || outcomes[0].status !== "succeeded") {
  console.error("Expected exactly one succeeded outcome.");
  process.exit(1);
}
console.log("PHASE6B_R3_VERIFY_SUCCEEDED_PATH_OK");
