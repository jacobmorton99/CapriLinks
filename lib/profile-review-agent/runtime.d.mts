import type {
  ParsedProfileReviewRuntimeConfiguration,
  ProfileReviewEnvironment,
  ProfileReviewFailureClassification,
  ProfileReviewProviderIdentity
} from "./contract.mjs";
import type { ClaimedProfileReviewSource } from "./input.mjs";
import type {
  ProfileReviewProvider,
  ProfileReviewProviderResult
} from "./providers/contracts";

export type ProfileReviewClaim = Record<string, unknown> & {
  run_id: string;
  lease_token: string;
  attempt_number: number;
  environment: ProfileReviewEnvironment;
  organization_id: string;
};

export type ProfileReviewRepository = {
  reconcileExpired(environment: ProfileReviewEnvironment, batchSize: number): Promise<number>;
  claim(environment: ProfileReviewEnvironment, workerId: string, batchSize: number, leaseSeconds: number): Promise<ProfileReviewClaim[]>;
  loadClaimedSource(runId: string, leaseToken: string): Promise<ClaimedProfileReviewSource>;
  recordInput(runId: string, leaseToken: string, snapshot: Record<string, unknown>, projection: Record<string, unknown>): Promise<string>;
  renewLease(runId: string, leaseToken: string, leaseSeconds: number): Promise<string>;
  acquireProviderFence(runId: string, leaseToken: string): Promise<string | null>;
  cancel(runId: string, leaseToken: string, reason: "gate_disabled" | "worker_shutdown" | "operator_cancelled"): Promise<string>;
  fail(runId: string, leaseToken: string, dispatchToken: string | null, failure: {
    classification: ProfileReviewFailureClassification;
    safeSummary: string;
    providerHttpStatus: number | null;
    safeDetail: Record<string, unknown>;
    providerIdentity: ProfileReviewProviderIdentity;
  }): Promise<string>;
  complete(runId: string, leaseToken: string, dispatchToken: string, result: {
    returnedModel: string;
    providerResponseId: string;
    assessmentSummary: string;
    findingLimitReached: boolean;
    submittedFindings: unknown[];
    validModelOutput: Record<string, unknown>;
    usage: ProfileReviewProviderResult["usage"];
    durationMs: number;
  }): Promise<string>;
};

export function processProfileReviewClaim(params: {
  claim: ProfileReviewClaim;
  repository: ProfileReviewRepository;
  getRuntimeConfiguration: () => ParsedProfileReviewRuntimeConfiguration;
  createProvider: (
    configuration: ParsedProfileReviewRuntimeConfiguration
  ) => ProfileReviewProvider;
  signal?: AbortSignal;
  now?: () => number;
  leaseSeconds?: number;
}): Promise<Record<string, unknown>>;

export function runProfileReviewWorkerBatch(params: {
  repository: ProfileReviewRepository;
  getRuntimeConfiguration: () => ParsedProfileReviewRuntimeConfiguration;
  createProvider: (
    configuration: ParsedProfileReviewRuntimeConfiguration
  ) => ProfileReviewProvider;
  workerId: string;
  batchSize?: 1;
  leaseSeconds?: number;
  signal?: AbortSignal;
}): Promise<Record<string, unknown>[]>;

export function getClaimedProfileReviewConfiguration(
  claim: ProfileReviewClaim
): Record<string, unknown>;
