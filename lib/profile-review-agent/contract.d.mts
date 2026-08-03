export type ProfileReviewEnvironment =
  | "development"
  | "staging"
  | "production";
export type ProfileReviewFailureClassification =
  | "configuration_missing"
  | "gate_disabled"
  | "tenant_integrity_failed"
  | "revision_not_submitted"
  | "snapshot_changed"
  | "input_invalid"
  | "input_too_large"
  | "provider_auth"
  | "provider_rate_limit"
  | "provider_timeout"
  | "provider_http_4xx"
  | "provider_http_5xx"
  | "provider_network"
  | "provider_refusal"
  | "provider_content_filter"
  | "provider_incomplete"
  | "provider_empty"
  | "actual_model_mismatch"
  | "output_schema_invalid"
  | "evidence_validation_failed"
  | "persistence_failed"
  | "lease_expired"
  | "ambiguous_provider_outcome"
  | "unknown";

export type ProfileReviewProviderIdentity = {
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

export type ProfileReviewModelConfigurationV1 = {
  provider: "openai";
  requestedModel: "gpt-5.6-terra";
  reasoningEffort: "medium";
  maxOutputTokens: 12000;
  store: false;
  toolsEnabled: false;
  automaticFallbackEnabled: false;
  promptVersion: "caprilinks.profile_review.prompt.v1";
  inputSchemaVersion: "caprilinks.profile_review.model_input.v1";
  outputSchemaVersion: "caprilinks.profile_review.model_output.v1";
  rulesVersion: "caprilinks.profile_review.rules.v1";
};

export type ParsedProfileReviewRuntimeConfiguration = {
  valid: boolean;
  errors: readonly string[];
  environment: ProfileReviewEnvironment | null;
  databaseBindingTrusted: boolean;
  appGateEnabled: boolean;
  configuration: Readonly<ProfileReviewModelConfigurationV1>;
  configurationFingerprint: string;
  requestTimeoutMs: number;
  apiKey: string | null;
  safetyHmacSecret: string | null;
};

export class ProfileReviewRuntimeError extends Error {
  classification: ProfileReviewFailureClassification;
  safeSummary: string;
  providerHttpStatus: number | null;
  safeDetail: Record<string, unknown>;
  providerIdentity: Partial<ProfileReviewProviderIdentity> | null;
  leaveForLeaseRecovery: boolean;
  constructor(
    classification: ProfileReviewFailureClassification,
    safeSummary: string,
    options?: {
      providerHttpStatus?: number | null;
      safeDetail?: Record<string, unknown>;
      providerIdentity?: Partial<ProfileReviewProviderIdentity> | null;
      cause?: unknown;
      leaveForLeaseRecovery?: boolean;
    }
  );
}

export class ProfileReviewWorkerInterruptedError extends Error {}

export const PROFILE_REVIEW_CONTRACT_VERSION: string;
export const PROFILE_REVIEW_PROMPT_VERSION: string;
export const PROFILE_REVIEW_INPUT_SCHEMA_VERSION: string;
export const PROFILE_REVIEW_OUTPUT_SCHEMA_VERSION: string;
export const PROFILE_REVIEW_RULES_VERSION: string;
export const PROFILE_REVIEW_PROVIDER: "openai";
export const PROFILE_REVIEW_MODEL: "gpt-5.6-terra";
export const PROFILE_REVIEW_REASONING_EFFORT: "medium";
export const PROFILE_REVIEW_MAX_OUTPUT_TOKENS: 12000;
export const PROFILE_REVIEW_REQUEST_TIMEOUT_MS: 60000;
export const PROFILE_REVIEW_LEASE_SECONDS: 120;
export const PROFILE_REVIEW_ENVIRONMENTS: readonly ProfileReviewEnvironment[];
export const PROFILE_REVIEW_FAILURE_CLASSIFICATIONS:
  readonly ProfileReviewFailureClassification[];

export function canonicalJson(value: unknown): string;
export function sha256Hex(value: string): string;
export function configurationFingerprintMaterial(
  configuration: ProfileReviewModelConfigurationV1
): Record<string, unknown>;
export function computeConfigurationFingerprint(
  configuration: ProfileReviewModelConfigurationV1
): string;
export function deriveSafetyIdentifier(
  secret: string,
  organizationId: string
): string;
export function parseProfileReviewRuntimeConfiguration(
  environmentValues: Record<string, string | undefined>,
  options?: { requireSecrets?: boolean }
): ParsedProfileReviewRuntimeConfiguration;
