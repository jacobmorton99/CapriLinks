import "server-only";

import type {
  ProfileReviewEnvironment,
  ProfileReviewFailureClassification
} from "./contract.mjs";
import { translateKnownProfileReviewRpcError } from "./database-errors.mjs";
import type {
  ProfileReviewClaim,
  ProfileReviewRepository
} from "./runtime.mjs";
import type { ClaimedProfileReviewSource } from "./input.mjs";

type RpcError = {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
};

type RpcResult = {
  data: unknown;
  error: RpcError | null;
};

export type ProfileReviewRpcClient = {
  rpc(
    functionName: string,
    args: Record<string, unknown>
  ): PromiseLike<RpcResult>;
};

export class ProfileReviewRepositoryError extends Error {
  readonly code: string | null;

  constructor(operation: string, error: RpcError) {
    super(`Profile Review Agent database operation failed: ${operation}`);
    this.name = "ProfileReviewRepositoryError";
    this.code = error.code ?? null;
    // Deliberately do not copy details/hints into logs or caller-visible data.
  }
}

function expectNoError(operation: string, result: RpcResult): unknown {
  if (result.error) {
    const runtimeError = translateKnownProfileReviewRpcError(
      result.error
    );
    if (runtimeError) throw runtimeError;
    throw new ProfileReviewRepositoryError(operation, result.error);
  }
  return result.data;
}

function expectString(operation: string, value: unknown): string {
  if (typeof value !== "string" || !value) {
    throw new Error(`Profile Review Agent ${operation} returned no identifier`);
  }
  return value;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function expectNullableUuid(
  operation: string,
  value: unknown
): string | null {
  if (value === null) return null;
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    throw new Error(
      `Profile Review Agent ${operation} returned an invalid fence result`
    );
  }
  return value;
}

export class SupabaseProfileReviewRepository
  implements ProfileReviewRepository
{
  constructor(private readonly client: ProfileReviewRpcClient) {}

  async enqueue(
    revisionId: string,
    environment: ProfileReviewEnvironment
  ): Promise<string> {
    const result = await this.client.rpc(
      "enqueue_profile_review_agent_run",
      {
        target_revision_id: revisionId,
        target_environment: environment
      }
    );
    return expectString("enqueue", expectNoError("enqueue", result));
  }

  async reconcileExpired(
    environment: ProfileReviewEnvironment,
    batchSize: number
  ): Promise<number> {
    const result = await this.client.rpc(
      "reconcile_expired_profile_review_agent_runs",
      {
        target_environment: environment,
        batch_size: batchSize
      }
    );
    const value = expectNoError("reconcile", result);
    if (!Number.isInteger(value) || Number(value) < 0) {
      throw new Error("Profile Review Agent reconcile returned an invalid count");
    }
    return Number(value);
  }

  async claim(
    environment: ProfileReviewEnvironment,
    workerId: string,
    batchSize: number,
    leaseSeconds: number
  ): Promise<ProfileReviewClaim[]> {
    const result = await this.client.rpc(
      "claim_profile_review_agent_runs",
      {
        target_environment: environment,
        worker_id: workerId,
        batch_size: batchSize,
        lease_seconds: leaseSeconds
      }
    );
    const value = expectNoError("claim", result);
    if (!Array.isArray(value)) {
      throw new Error("Profile Review Agent claim returned an invalid payload");
    }
    return value as ProfileReviewClaim[];
  }

  async loadClaimedSource(
    runId: string,
    leaseToken: string
  ): Promise<ClaimedProfileReviewSource> {
    const result = await this.client.rpc(
      "load_profile_review_agent_claimed_source",
      {
        target_run_id: runId,
        target_lease_token: leaseToken
      }
    );
    return expectNoError(
      "load_claimed_source",
      result
    ) as ClaimedProfileReviewSource;
  }

  async recordInput(
    runId: string,
    leaseToken: string,
    snapshot: Record<string, unknown>,
    projection: Record<string, unknown>
  ): Promise<string> {
    const result = await this.client.rpc(
      "record_profile_review_agent_input",
      {
        target_run_id: runId,
        target_lease_token: leaseToken,
        normalized_snapshot: snapshot,
        provider_projection: projection
      }
    );
    return expectString(
      "record_input",
      expectNoError("record_input", result)
    );
  }

  async renewLease(
    runId: string,
    leaseToken: string,
    leaseSeconds: number
  ): Promise<string> {
    const result = await this.client.rpc(
      "renew_profile_review_agent_lease",
      {
        target_run_id: runId,
        target_lease_token: leaseToken,
        lease_seconds: leaseSeconds
      }
    );
    return expectString(
      "renew_lease",
      expectNoError("renew_lease", result)
    );
  }

  async acquireProviderFence(
    runId: string,
    leaseToken: string
  ): Promise<string | null> {
    const result = await this.client.rpc(
      "acquire_profile_review_agent_provider_fence",
      {
        target_run_id: runId,
        target_lease_token: leaseToken
      }
    );
    return expectNullableUuid(
      "acquire_provider_fence",
      expectNoError("acquire_provider_fence", result)
    );
  }

  async cancel(
    runId: string,
    leaseToken: string,
    reason: "gate_disabled" | "worker_shutdown" | "operator_cancelled"
  ): Promise<string> {
    const result = await this.client.rpc(
      "cancel_profile_review_agent_run",
      {
        target_run_id: runId,
        target_lease_token: leaseToken,
        cancellation_reason: reason
      }
    );
    return expectString("cancel", expectNoError("cancel", result));
  }

  async fail(
    runId: string,
    leaseToken: string,
    dispatchToken: string | null,
    failure: {
      classification: ProfileReviewFailureClassification;
      safeSummary: string;
      providerHttpStatus: number | null;
      safeDetail: Record<string, unknown>;
      providerIdentity: {
        actualProvider: string | null;
        actualModel: string | null;
        providerResponseId: string | null;
        usage: {
          inputTokens: number | null;
          cachedInputTokens: number | null;
          outputTokens: number | null;
          reasoningTokens: number | null;
          totalTokens: number | null;
        };
        durationMs: number | null;
      };
    }
  ): Promise<string> {
    const result = await this.client.rpc(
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
        returned_provider_response_id:
          failure.providerIdentity.providerResponseId,
        input_tokens: failure.providerIdentity.usage.inputTokens,
        cached_input_tokens:
          failure.providerIdentity.usage.cachedInputTokens,
        output_tokens: failure.providerIdentity.usage.outputTokens,
        reasoning_tokens:
          failure.providerIdentity.usage.reasoningTokens,
        total_tokens: failure.providerIdentity.usage.totalTokens,
        duration_ms: failure.providerIdentity.durationMs
      }
    );
    return expectString("fail", expectNoError("fail", result));
  }

  async complete(
    runId: string,
    leaseToken: string,
    dispatchToken: string,
    resultValue: {
      returnedModel: string;
      providerResponseId: string;
      assessmentSummary: string;
      findingLimitReached: boolean;
      submittedFindings: unknown[];
      validModelOutput: Record<string, unknown>;
      usage: {
        inputTokens: number | null;
        cachedInputTokens: number | null;
        outputTokens: number | null;
        reasoningTokens: number | null;
        totalTokens: number | null;
      };
      durationMs: number;
    }
  ): Promise<string> {
    const result = await this.client.rpc(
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
    return expectString(
      "complete",
      expectNoError("complete", result)
    );
  }
}
