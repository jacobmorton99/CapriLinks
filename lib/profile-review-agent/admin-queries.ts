import "server-only";

import { createClient } from "@/lib/supabase/server";

// The generated Supabase types do not contain the Profile Review Agent RPCs
// (see docs/architecture/profile-review-agent/phase-3-local-runtime-approval-packet-2026-07-28.md
// §14 "Generated Supabase typing: Partial") — the same reason
// lib/profile-review-agent/database.ts and submission.ts define a narrow,
// structurally-typed RPC client instead of relying on the generated
// Database["public"]["Functions"] map. Every call here goes through the
// authenticated, per-request session client (never the service-role admin
// client) so that auth.uid() resolves correctly inside these
// SECURITY DEFINER functions, which independently re-check
// profile_review_agent_manage on every call.

type RpcError = { message: string; code?: string };
type RpcResult<T> = { data: T | null; error: RpcError | null };
type ProfileReviewAdminRpcClient = {
  rpc<T = unknown>(
    functionName: string,
    args?: Record<string, unknown>
  ): PromiseLike<RpcResult<T>>;
};

export class ProfileReviewAdminAccessError extends Error {
  readonly code: string | null;
  constructor(operation: string, error: RpcError) {
    super(`Profile Review Agent admin operation failed: ${operation}`);
    this.name = "ProfileReviewAdminAccessError";
    this.code = error.code ?? null;
  }
}

export type ProfileReviewAgentRunSummary = {
  id: string;
  environment: string;
  organizationId: string;
  locationId: string;
  businessAiProfileId: string;
  profileRevisionId: string;
  revisionVersion: number;
  triggerKind: string;
  status: string;
  recommendedResult: string | null;
  findingLimitReached: boolean;
  requestedModel: string;
  actualModel: string | null;
  promptVersion: string;
  inputSchemaVersion: string;
  outputSchemaVersion: string;
  rulesVersion: string;
  failureClassification: string | null;
  queuedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  detailsPurgedAt: string | null;
  isStale: boolean;
  businessName: string | null;
  organizationName: string | null;
  locationName: string | null;
};

export type ProfileReviewAgentEvidence = {
  id: string;
  ordinal: number;
  kind: "quoted_text" | "missing_field";
  fieldRef: string;
  excerpt: string;
};

export type ProfileReviewAgentDisposition = {
  id: string;
  sequenceNumber: number;
  disposition: "accepted" | "dismissed" | "escalated";
  note: string | null;
  notePurgedAt: string | null;
  actorUserId: string;
  actorPlatformRole: string;
  supersedesDispositionId: string | null;
  createdAt: string;
};

export type ProfileReviewAgentFinding = {
  id: string;
  ordinal: number;
  source: "deterministic" | "model";
  findingIdentity: string;
  code: string;
  issueKind: string;
  category: string;
  severity: "blocker" | "warning" | "info";
  vertical: string;
  title: string;
  explanation: string;
  requestedCorrection: string;
  requiresHumanConfirmation: boolean;
  primaryFieldRef: string;
  relatedFieldRefs: string[];
  contentPurgedAt: string | null;
  evidence: ProfileReviewAgentEvidence[];
  dispositions: ProfileReviewAgentDisposition[];
};

export type ProfileReviewAgentFailure = {
  id: string;
  attemptNumber: number;
  classification: string;
  providerHttpStatus: number | null;
  safeSummary: string;
  safeDetail: Record<string, unknown>;
  occurredAt: string;
};

export type ProfileReviewAgentRunDetail = {
  run: ProfileReviewAgentRunSummary & {
    requestedByUserId: string | null;
    manualRequestId: string | null;
    retryOfRunId: string | null;
    inputSnapshotSha256: string;
    configurationFingerprint: string;
    provider: string;
    providerResponseId: string | null;
    reasoningEffort: string;
    maxOutputTokens: number;
    storeEnabled: boolean;
    toolsEnabled: boolean;
    automaticFallbackEnabled: boolean;
    contractVersion: string;
    policyVersion: string;
    providerHttpStatus: number | null;
    inputTokens: number | null;
    cachedInputTokens: number | null;
    outputTokens: number | null;
    reasoningTokens: number | null;
    totalTokens: number | null;
    durationMs: number | null;
    providerRequestStartedAt: string | null;
    detailExpiresAt: string | null;
    auditExpiresAt: string | null;
  };
  details: {
    normalizedSnapshot: Record<string, unknown>;
    providerProjection: Record<string, unknown>;
    validModelOutput: Record<string, unknown> | null;
    assessmentSummary: string | null;
    safeFailureDetail: Record<string, unknown> | null;
    manualReason: string | null;
  } | null;
  findings: ProfileReviewAgentFinding[];
  failures: ProfileReviewAgentFailure[];
};

function toRunSummary(row: Record<string, unknown>): Omit<
  ProfileReviewAgentRunSummary,
  "businessName" | "organizationName" | "locationName"
> {
  return {
    id: String(row.id),
    environment: String(row.environment),
    organizationId: String(row.organization_id),
    locationId: String(row.location_id),
    businessAiProfileId: String(row.business_ai_profile_id),
    profileRevisionId: String(row.profile_revision_id),
    revisionVersion: Number(row.revision_version),
    triggerKind: String(row.trigger_kind),
    status: String(row.status),
    recommendedResult: (row.recommended_result as string | null) ?? null,
    findingLimitReached: Boolean(row.finding_limit_reached),
    requestedModel: String(row.requested_model),
    actualModel: (row.actual_model as string | null) ?? null,
    promptVersion: String(row.prompt_version),
    inputSchemaVersion: String(row.input_schema_version),
    outputSchemaVersion: String(row.output_schema_version),
    rulesVersion: String(row.rules_version),
    failureClassification: (row.failure_classification as string | null) ?? null,
    queuedAt: String(row.queued_at),
    startedAt: (row.started_at as string | null) ?? null,
    completedAt: (row.completed_at as string | null) ?? null,
    detailsPurgedAt: (row.details_purged_at as string | null) ?? null,
    isStale: Boolean(row.is_stale)
  };
}

async function enrichWithDisplayNames(
  supabase: Awaited<ReturnType<typeof createClient>>,
  rows: Array<Omit<ProfileReviewAgentRunSummary, "businessName" | "organizationName" | "locationName">>
): Promise<ProfileReviewAgentRunSummary[]> {
  if (rows.length === 0) return [];
  const profileIds = [...new Set(rows.map((row) => row.businessAiProfileId))];
  const organizationIds = [...new Set(rows.map((row) => row.organizationId))];
  const locationIds = [...new Set(rows.map((row) => row.locationId))];

  const [profilesResult, organizationsResult, locationsResult] = await Promise.all([
    supabase.from("business_ai_profiles").select("id,business_name").in("id", profileIds),
    supabase.from("organizations").select("id,name").in("id", organizationIds),
    supabase.from("locations").select("id,name").in("id", locationIds)
  ]);
  if (profilesResult.error) throw profilesResult.error;
  if (organizationsResult.error) throw organizationsResult.error;
  if (locationsResult.error) throw locationsResult.error;

  const profileNames = new Map((profilesResult.data ?? []).map((row) => [row.id, row.business_name]));
  const organizationNames = new Map((organizationsResult.data ?? []).map((row) => [row.id, row.name]));
  const locationNames = new Map((locationsResult.data ?? []).map((row) => [row.id, row.name]));

  return rows.map((row) => ({
    ...row,
    businessName: profileNames.get(row.businessAiProfileId) ?? null,
    organizationName: organizationNames.get(row.organizationId) ?? null,
    locationName: locationNames.get(row.locationId) ?? null
  }));
}

export async function getProfileReviewAgentRunQueue(): Promise<
  ProfileReviewAgentRunSummary[]
> {
  const supabase = await createClient();
  const client = supabase as unknown as ProfileReviewAdminRpcClient;
  const { data, error } = await client.rpc<Record<string, unknown>[]>(
    "list_profile_review_agent_runs",
    {}
  );
  if (error) throw new ProfileReviewAdminAccessError("list_runs", error);
  const rows = (data ?? []).map(toRunSummary);
  return enrichWithDisplayNames(supabase, rows);
}

export async function getProfileReviewAgentRunDetail(
  runId: string
): Promise<ProfileReviewAgentRunDetail | null> {
  const supabase = await createClient();
  const client = supabase as unknown as ProfileReviewAdminRpcClient;
  const { data, error } = await client.rpc<Record<string, unknown>>(
    "get_profile_review_agent_run",
    { target_run_id: runId }
  );
  if (error) {
    // P0002 ("resource unavailable") covers both a real not-found run and a
    // forged/nonexistent identifier — both must present identically to the
    // caller, never distinguishing a real ID that failed some other check
    // from one that never existed.
    if (error.code === "P0002") return null;
    throw new ProfileReviewAdminAccessError("get_run", error);
  }
  if (!data) return null;

  const runRow = data.run as Record<string, unknown>;
  const [enrichedRun] = await enrichWithDisplayNames(supabase, [
    toRunSummary(runRow)
  ]);
  const detailsRow = data.details as Record<string, unknown> | null;
  const findingsRows = (data.findings as Record<string, unknown>[]) ?? [];
  const failuresRows = (data.failures as Record<string, unknown>[]) ?? [];

  return {
    run: {
      ...enrichedRun,
      requestedByUserId: (runRow.requested_by_user_id as string | null) ?? null,
      manualRequestId: (runRow.manual_request_id as string | null) ?? null,
      retryOfRunId: (runRow.retry_of_run_id as string | null) ?? null,
      inputSnapshotSha256: String(runRow.input_snapshot_sha256),
      configurationFingerprint: String(runRow.configuration_fingerprint),
      provider: String(runRow.provider),
      providerResponseId: (runRow.provider_response_id as string | null) ?? null,
      reasoningEffort: String(runRow.reasoning_effort),
      maxOutputTokens: Number(runRow.max_output_tokens),
      storeEnabled: Boolean(runRow.store_enabled),
      toolsEnabled: Boolean(runRow.tools_enabled),
      automaticFallbackEnabled: Boolean(runRow.automatic_fallback_enabled),
      contractVersion: String(runRow.contract_version),
      policyVersion: String(runRow.policy_version),
      providerHttpStatus: (runRow.provider_http_status as number | null) ?? null,
      inputTokens: (runRow.input_tokens as number | null) ?? null,
      cachedInputTokens: (runRow.cached_input_tokens as number | null) ?? null,
      outputTokens: (runRow.output_tokens as number | null) ?? null,
      reasoningTokens: (runRow.reasoning_tokens as number | null) ?? null,
      totalTokens: (runRow.total_tokens as number | null) ?? null,
      durationMs: (runRow.duration_ms as number | null) ?? null,
      providerRequestStartedAt:
        (runRow.provider_request_started_at as string | null) ?? null,
      detailExpiresAt: (runRow.detail_expires_at as string | null) ?? null,
      auditExpiresAt: (runRow.audit_expires_at as string | null) ?? null
    },
    details: detailsRow
      ? {
          normalizedSnapshot: detailsRow.normalized_snapshot as Record<string, unknown>,
          providerProjection: detailsRow.provider_projection as Record<string, unknown>,
          validModelOutput:
            (detailsRow.valid_model_output as Record<string, unknown> | null) ?? null,
          assessmentSummary: (detailsRow.assessment_summary as string | null) ?? null,
          safeFailureDetail:
            (detailsRow.safe_failure_detail as Record<string, unknown> | null) ?? null,
          manualReason: (detailsRow.manual_reason as string | null) ?? null
        }
      : null,
    findings: findingsRows.map((finding) => ({
      id: String(finding.id),
      ordinal: Number(finding.ordinal),
      source: finding.source as "deterministic" | "model",
      findingIdentity: String(finding.finding_identity),
      code: String(finding.code),
      issueKind: String(finding.issue_kind),
      category: String(finding.category),
      severity: finding.severity as "blocker" | "warning" | "info",
      vertical: String(finding.vertical),
      title: String(finding.title),
      explanation: String(finding.explanation),
      requestedCorrection: String(finding.requested_correction),
      requiresHumanConfirmation: Boolean(finding.requires_human_confirmation),
      primaryFieldRef: String(finding.primary_field_ref),
      relatedFieldRefs: (finding.related_field_refs as string[]) ?? [],
      contentPurgedAt: (finding.content_purged_at as string | null) ?? null,
      evidence: ((finding.evidence as Record<string, unknown>[]) ?? []).map(
        (evidence) => ({
          id: String(evidence.id),
          ordinal: Number(evidence.ordinal),
          kind: evidence.kind as "quoted_text" | "missing_field",
          fieldRef: String(evidence.field_ref),
          excerpt: String(evidence.excerpt)
        })
      ),
      dispositions: (
        (finding.dispositions as Record<string, unknown>[]) ?? []
      ).map((disposition) => ({
        id: String(disposition.id),
        sequenceNumber: Number(disposition.sequence_number),
        disposition: disposition.disposition as
          | "accepted"
          | "dismissed"
          | "escalated",
        note: (disposition.note as string | null) ?? null,
        notePurgedAt: (disposition.note_purged_at as string | null) ?? null,
        actorUserId: String(disposition.actor_user_id),
        actorPlatformRole: String(disposition.actor_platform_role),
        supersedesDispositionId:
          (disposition.supersedes_disposition_id as string | null) ?? null,
        createdAt: String(disposition.created_at)
      }))
    })),
    failures: failuresRows.map((failure) => ({
      id: String(failure.id),
      attemptNumber: Number(failure.attempt_number),
      classification: String(failure.classification),
      providerHttpStatus: (failure.provider_http_status as number | null) ?? null,
      safeSummary: String(failure.safe_summary),
      safeDetail: (failure.safe_detail as Record<string, unknown>) ?? {},
      occurredAt: String(failure.occurred_at)
    }))
  };
}
