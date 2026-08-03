import { createHash, createHmac } from "node:crypto";

export const PROFILE_REVIEW_CONTRACT_VERSION =
  "caprilinks.profile_review.contract.v1";
export const PROFILE_REVIEW_PROMPT_VERSION =
  "caprilinks.profile_review.prompt.v3";
export const PROFILE_REVIEW_INPUT_SCHEMA_VERSION =
  "caprilinks.profile_review.model_input.v1";
export const PROFILE_REVIEW_OUTPUT_SCHEMA_VERSION =
  "caprilinks.profile_review.model_output.v2";
export const PROFILE_REVIEW_RULES_VERSION =
  "caprilinks.profile_review.rules.v1";

export const PROFILE_REVIEW_PROVIDER = "openai";
export const PROFILE_REVIEW_MODEL = "gpt-5.6-terra";
export const PROFILE_REVIEW_REASONING_EFFORT = "medium";
export const PROFILE_REVIEW_MAX_OUTPUT_TOKENS = 12_000;
export const PROFILE_REVIEW_REQUEST_TIMEOUT_MS = 60_000;
export const PROFILE_REVIEW_LEASE_SECONDS = 120;

export const PROFILE_REVIEW_ENVIRONMENTS = Object.freeze([
  "development",
  "staging",
  "production"
]);

export const PROFILE_REVIEW_FAILURE_CLASSIFICATIONS = Object.freeze([
  "configuration_missing",
  "gate_disabled",
  "tenant_integrity_failed",
  "revision_not_submitted",
  "snapshot_changed",
  "input_invalid",
  "input_too_large",
  "provider_auth",
  "provider_rate_limit",
  "provider_timeout",
  "provider_http_4xx",
  "provider_http_5xx",
  "provider_network",
  "provider_refusal",
  "provider_content_filter",
  "provider_incomplete",
  "provider_empty",
  "actual_model_mismatch",
  "output_schema_invalid",
  "evidence_validation_failed",
  "persistence_failed",
  "lease_expired",
  "ambiguous_provider_outcome",
  "unknown"
]);

const FAILURE_SET = new Set(PROFILE_REVIEW_FAILURE_CLASSIFICATIONS);

export class ProfileReviewRuntimeError extends Error {
  constructor(
    classification,
    safeSummary,
    {
      providerHttpStatus = null,
      safeDetail = {},
      providerIdentity = null,
      cause,
      leaveForLeaseRecovery = false
    } = {}
  ) {
    super(safeSummary, cause === undefined ? undefined : { cause });
    if (!FAILURE_SET.has(classification)) {
      throw new TypeError(
        `Unsupported Profile Review Agent failure classification: ${classification}`
      );
    }
    this.name = "ProfileReviewRuntimeError";
    this.classification = classification;
    this.safeSummary = safeSummary;
    this.providerHttpStatus = providerHttpStatus;
    this.safeDetail = safeDetail;
    this.providerIdentity = providerIdentity;
    this.leaveForLeaseRecovery = leaveForLeaseRecovery;
  }
}

export class ProfileReviewWorkerInterruptedError extends Error {
  constructor(message = "Profile Review Agent worker interrupted") {
    super(message);
    this.name = "ProfileReviewWorkerInterruptedError";
  }
}

function parsePositiveInteger(value, fallback, minimum, maximum) {
  if (value === undefined || value === "") return fallback;
  if (!/^\d+$/.test(String(value))) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) &&
    parsed >= minimum &&
    parsed <= maximum
    ? parsed
    : null;
}

function strictFalse(value) {
  return value === undefined || value === "" || value === "false";
}

function isTrustedLocalDatabaseUrl(value) {
  if (typeof value !== "string" || !value) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "http:" &&
      ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) &&
      url.port === "54321" &&
      (url.pathname === "" || url.pathname === "/") &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}

export function configurationFingerprintMaterial(configuration) {
  return {
    automaticFallbackEnabled: configuration.automaticFallbackEnabled,
    inputSchemaVersion: configuration.inputSchemaVersion,
    maxOutputTokens: configuration.maxOutputTokens,
    outputSchemaVersion: configuration.outputSchemaVersion,
    promptVersion: configuration.promptVersion,
    provider: configuration.provider,
    reasoningEffort: configuration.reasoningEffort,
    requestedModel: configuration.requestedModel,
    rulesVersion: configuration.rulesVersion,
    store: configuration.store,
    toolsEnabled: configuration.toolsEnabled
  };
}

export function canonicalJson(value) {
  if (value === null || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TypeError("Canonical JSON cannot encode a non-finite number");
    }
    return JSON.stringify(value);
  }
  if (typeof value === "string") {
    return JSON.stringify(
      value
        .replace(/\r\n/g, "\n")
        .trim()
        .normalize("NFC")
    );
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value)
      .sort(([left], [right]) =>
        left < right ? -1 : left > right ? 1 : 0
      )
      .map(
        ([key, item]) =>
          `${JSON.stringify(key)}:${canonicalJson(item)}`
      );
    return `{${entries.join(",")}}`;
  }
  throw new TypeError("Canonical JSON received an unsupported value");
}

export function sha256Hex(value) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function computeConfigurationFingerprint(configuration) {
  return sha256Hex(
    canonicalJson(configurationFingerprintMaterial(configuration))
  );
}

export function deriveSafetyIdentifier(secret, organizationId) {
  if (
    typeof secret !== "string" ||
    secret.length < 32 ||
    secret.trim() !== secret ||
    !/\S/.test(secret)
  ) {
    throw new ProfileReviewRuntimeError(
      "configuration_missing",
      "Profile Review Agent safety identifier secret is unavailable",
      {
        safeDetail: {
          stage: "configuration",
          code: "safety_hmac_secret_missing",
          retryable: false
        }
      }
    );
  }
  return createHmac("sha256", secret)
    .update(`caprilinks.profile_review.safety.v1:${organizationId}`, "utf8")
    .digest("hex");
}

export function parseProfileReviewRuntimeConfiguration(
  environmentValues,
  { requireSecrets = true } = {}
) {
  const values =
    environmentValues && typeof environmentValues === "object"
      ? environmentValues
      : {};
  const environment = values.PROFILE_REVIEW_AGENT_ENVIRONMENT;
  const mode = values.PROFILE_REVIEW_AGENT_MODE;
  const deploymentIdentity =
    values.VERCEL_ENV ?? values.NODE_ENV ?? null;
  const localDeploymentIdentity =
    deploymentIdentity === "development" ||
    deploymentIdentity === "test";
  const localDatabaseIdentity = isTrustedLocalDatabaseUrl(
    values.NEXT_PUBLIC_SUPABASE_URL
  );
  const appGateEnabled =
    mode === "shadow" &&
    environment === "development" &&
    localDeploymentIdentity &&
    localDatabaseIdentity;

  const errors = [];
  if (!PROFILE_REVIEW_ENVIRONMENTS.includes(environment)) {
    errors.push("environment");
  }
  if (mode !== "disabled" && mode !== "shadow") {
    errors.push("mode");
  }
  if (mode === "shadow" && !localDeploymentIdentity) {
    errors.push("deployment_identity");
  }
  if (mode === "shadow" && !localDatabaseIdentity) {
    errors.push("database_identity");
  }
  if (
    values.PROFILE_REVIEW_AGENT_PROVIDER !== undefined &&
    values.PROFILE_REVIEW_AGENT_PROVIDER !== PROFILE_REVIEW_PROVIDER
  ) {
    errors.push("provider");
  }
  if (
    values.PROFILE_REVIEW_AGENT_MODEL !== undefined &&
    values.PROFILE_REVIEW_AGENT_MODEL !== PROFILE_REVIEW_MODEL
  ) {
    errors.push("model");
  }
  if (
    values.PROFILE_REVIEW_AGENT_REASONING_EFFORT !== undefined &&
    values.PROFILE_REVIEW_AGENT_REASONING_EFFORT !==
      PROFILE_REVIEW_REASONING_EFFORT
  ) {
    errors.push("reasoning_effort");
  }

  const maxOutputTokens = parsePositiveInteger(
    values.PROFILE_REVIEW_AGENT_MAX_OUTPUT_TOKENS,
    PROFILE_REVIEW_MAX_OUTPUT_TOKENS,
    PROFILE_REVIEW_MAX_OUTPUT_TOKENS,
    PROFILE_REVIEW_MAX_OUTPUT_TOKENS
  );
  if (maxOutputTokens === null) errors.push("max_output_tokens");

  const requestTimeoutMs = parsePositiveInteger(
    values.PROFILE_REVIEW_AGENT_REQUEST_TIMEOUT_MS,
    PROFILE_REVIEW_REQUEST_TIMEOUT_MS,
    1_000,
    PROFILE_REVIEW_REQUEST_TIMEOUT_MS
  );
  if (requestTimeoutMs === null) errors.push("request_timeout_ms");

  if (
    !strictFalse(values.PROFILE_REVIEW_AGENT_AUTOMATIC_FALLBACK)
  ) {
    errors.push("automatic_fallback");
  }

  const apiKey = values.PROFILE_REVIEW_OPENAI_API_KEY;
  const safetyHmacSecret =
    values.PROFILE_REVIEW_AGENT_SAFETY_HMAC_SECRET;
  const safetyHmacSecretValid =
    typeof safetyHmacSecret === "string" &&
    safetyHmacSecret.length >= 32 &&
    safetyHmacSecret.trim() === safetyHmacSecret &&
    /\S/.test(safetyHmacSecret);
  if (
    requireSecrets &&
    appGateEnabled &&
    (typeof apiKey !== "string" || apiKey.trim() === "")
  ) {
    errors.push("openai_api_key");
  }
  if (
    requireSecrets &&
    appGateEnabled &&
    !safetyHmacSecretValid
  ) {
    errors.push("safety_hmac_secret");
  }

  const configuration = Object.freeze({
    provider: PROFILE_REVIEW_PROVIDER,
    requestedModel: PROFILE_REVIEW_MODEL,
    reasoningEffort: PROFILE_REVIEW_REASONING_EFFORT,
    maxOutputTokens:
      maxOutputTokens ?? PROFILE_REVIEW_MAX_OUTPUT_TOKENS,
    store: false,
    toolsEnabled: false,
    automaticFallbackEnabled: false,
    promptVersion: PROFILE_REVIEW_PROMPT_VERSION,
    inputSchemaVersion: PROFILE_REVIEW_INPUT_SCHEMA_VERSION,
    outputSchemaVersion: PROFILE_REVIEW_OUTPUT_SCHEMA_VERSION,
    rulesVersion: PROFILE_REVIEW_RULES_VERSION
  });

  return Object.freeze({
    valid: errors.length === 0,
    errors: Object.freeze(errors),
    environment:
      PROFILE_REVIEW_ENVIRONMENTS.includes(environment)
        ? environment
        : null,
    databaseBindingTrusted: localDatabaseIdentity,
    appGateEnabled,
    configuration,
    configurationFingerprint:
      computeConfigurationFingerprint(configuration),
    requestTimeoutMs:
      requestTimeoutMs ?? PROFILE_REVIEW_REQUEST_TIMEOUT_MS,
    apiKey:
      typeof apiKey === "string" && apiKey.trim()
        ? apiKey.trim()
        : null,
    safetyHmacSecret:
      safetyHmacSecretValid
        ? safetyHmacSecret
        : null
  });
}
