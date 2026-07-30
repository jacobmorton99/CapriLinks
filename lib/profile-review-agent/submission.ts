import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import {
  parseProfileReviewRuntimeConfiguration,
  type ProfileReviewEnvironment
} from "@/lib/profile-review-agent/contract.mjs";

type RpcError = { message: string };
type RpcResult = {
  data: unknown;
  error: RpcError | null;
};

export type ProfileReviewSubmissionRpcClient = {
  rpc(
    functionName: string,
    args: Record<string, unknown>
  ): PromiseLike<RpcResult>;
};

export type ProfileReviewSubmissionOutcome =
  | { status: "submitted"; runId: null }
  | { status: "queued"; runId: string }
  | { status: "error"; message: string };

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function submitThroughLegacyClosedGateBoundary(
  client: ProfileReviewSubmissionRpcClient,
  revisionId: string
): Promise<ProfileReviewSubmissionOutcome> {
  const result = await client.rpc(
    "submit_business_ai_profile_revision",
    { revision_id: revisionId }
  );
  if (result.error) {
    return { status: "error", message: result.error.message };
  }
  return { status: "submitted", runId: null };
}

// The service-role RPC is deliberately narrow: it receives only the revision,
// a server-derived actor, a server-derived environment, and the effective
// application gate. SQL re-authorizes the actor and owns the transaction.
// When both gates are open, submission + queue/event creation commit together
// or all roll back. No provider is constructed or called here.
export async function submitProfileRevisionForReview(
  sessionClient: ProfileReviewSubmissionRpcClient,
  revisionId: string,
  actorUserId: string
): Promise<ProfileReviewSubmissionOutcome> {
  const configuration = parseProfileReviewRuntimeConfiguration(
    process.env
  );
  const environment =
    configuration.environment as ProfileReviewEnvironment | null;

  if (!environment) {
    return submitThroughLegacyClosedGateBoundary(
      sessionClient,
      revisionId
    );
  }

  const adminClient =
    createAdminClient() as unknown as ProfileReviewSubmissionRpcClient;
  const result = await adminClient.rpc(
    "submit_business_ai_profile_revision_with_review_queue",
    {
      target_revision_id: revisionId,
      target_environment: environment,
      actor_user_id: actorUserId,
      application_gate_confirmed:
        configuration.valid && configuration.appGateEnabled
    }
  );
  if (result.error) {
    return { status: "error", message: result.error.message };
  }
  if (result.data === null) {
    return { status: "submitted", runId: null };
  }
  if (
    typeof result.data !== "string" ||
    !UUID_PATTERN.test(result.data)
  ) {
    return {
      status: "error",
      message: "Profile submission returned an invalid review queue result."
    };
  }
  return { status: "queued", runId: result.data };
}
