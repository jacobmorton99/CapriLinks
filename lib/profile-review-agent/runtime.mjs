import {
  PROFILE_REVIEW_CONTRACT_VERSION,
  PROFILE_REVIEW_ENVIRONMENTS,
  PROFILE_REVIEW_INPUT_SCHEMA_VERSION,
  PROFILE_REVIEW_LEASE_SECONDS,
  PROFILE_REVIEW_MAX_OUTPUT_TOKENS,
  PROFILE_REVIEW_MODEL,
  PROFILE_REVIEW_OUTPUT_SCHEMA_VERSION,
  PROFILE_REVIEW_PROMPT_VERSION,
  PROFILE_REVIEW_PROVIDER,
  PROFILE_REVIEW_REASONING_EFFORT,
  PROFILE_REVIEW_RULES_VERSION,
  ProfileReviewRuntimeError,
  ProfileReviewWorkerInterruptedError,
  deriveSafetyIdentifier
} from "./contract.mjs";
import { prepareProfileReviewInput } from "./input.mjs";
import { validateProfileReviewModelOutput } from "./output.mjs";

const CLAIM_KEYS = Object.freeze([
  "run_id",
  "lease_token",
  "lease_expires_at",
  "attempt_number",
  "environment",
  "profile_revision_id",
  "business_ai_profile_id",
  "organization_id",
  "location_id",
  "revision_version",
  "input_snapshot_sha256",
  "configuration_fingerprint",
  "provider",
  "requested_model",
  "reasoning_effort",
  "max_output_tokens",
  "store_enabled",
  "tools_enabled",
  "automatic_fallback_enabled",
  "contract_version",
  "prompt_version",
  "input_schema_version",
  "output_schema_version",
  "rules_version"
]);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SHA256_PATTERN = /^[0-9a-f]{64}$/;
const PROVIDER_RESULT_KEYS = Object.freeze([
  "provider",
  "providerResponseId",
  "requestedModel",
  "actualModel",
  "output",
  "usage"
]);
const PROVIDER_USAGE_KEYS = Object.freeze([
  "inputTokens",
  "cachedInputTokens",
  "outputTokens",
  "reasoningTokens",
  "totalTokens"
]);
const IN_FLIGHT_GATE_POLL_MS = 250;
const EMPTY_PROVIDER_USAGE = Object.freeze({
  inputTokens: null,
  cachedInputTokens: null,
  outputTokens: null,
  reasoningTokens: null,
  totalTokens: null
});

function isPlainObject(value) {
  return Boolean(
    value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      (Object.getPrototypeOf(value) === Object.prototype ||
        Object.getPrototypeOf(value) === null)
  );
}

function hasExactKeys(value, expected) {
  if (!isPlainObject(value)) return false;
  const actual = Object.keys(value).sort();
  const required = [...expected].sort();
  return (
    actual.length === required.length &&
    actual.every((key, index) => key === required[index])
  );
}

function boundedIdentifier(value, pattern, maximumLength = 255) {
  return typeof value === "string" &&
    value.length >= 1 &&
    value.length <= maximumLength &&
    pattern.test(value)
    ? value
    : null;
}

function normalizedProviderUsage(value) {
  const candidate = isPlainObject(value) ? value : {};
  return Object.fromEntries(
    PROVIDER_USAGE_KEYS.map((key) => {
      const item = candidate[key];
      return [
        key,
        Number.isSafeInteger(item) && item >= 0 ? item : null
      ];
    })
  );
}

function providerIdentityFrom(value, durationMs = null) {
  const candidate = isPlainObject(value) ? value : {};
  return {
    actualProvider:
      candidate.actualProvider === PROFILE_REVIEW_PROVIDER ||
      candidate.provider === PROFILE_REVIEW_PROVIDER
        ? PROFILE_REVIEW_PROVIDER
        : null,
    actualModel: boundedIdentifier(
      candidate.actualModel,
      /^[A-Za-z0-9._:-]+$/
    ),
    providerResponseId: boundedIdentifier(
      candidate.providerResponseId,
      /^[A-Za-z0-9_-]+$/
    ),
    usage: normalizedProviderUsage(candidate.usage),
    durationMs:
      Number.isSafeInteger(durationMs) && durationMs >= 0
        ? durationMs
        : Number.isSafeInteger(candidate.durationMs) &&
            candidate.durationMs >= 0
          ? candidate.durationMs
          : null
  };
}

function mergeProviderIdentity(current, next, durationMs = null) {
  const left = providerIdentityFrom(current);
  const right = providerIdentityFrom(next, durationMs);
  return {
    actualProvider:
      right.actualProvider ?? left.actualProvider,
    actualModel: right.actualModel ?? left.actualModel,
    providerResponseId:
      right.providerResponseId ?? left.providerResponseId,
    usage: Object.fromEntries(
      PROVIDER_USAGE_KEYS.map((key) => [
        key,
        right.usage[key] ?? left.usage[key]
      ])
    ),
    durationMs: right.durationMs ?? left.durationMs
  };
}

function assertProviderResult(result) {
  if (
    !hasExactKeys(result, PROVIDER_RESULT_KEYS) ||
    !hasExactKeys(result.usage, PROVIDER_USAGE_KEYS) ||
    !isPlainObject(result.output) ||
    typeof result.providerResponseId !== "string" ||
    !/^[A-Za-z0-9_-]{1,255}$/.test(result.providerResponseId) ||
    PROVIDER_USAGE_KEYS.some((key) => {
      const value = result.usage[key];
      return (
        value !== null &&
        (!Number.isSafeInteger(value) || value < 0)
      );
    })
  ) {
    throw new ProfileReviewRuntimeError(
      "output_schema_invalid",
      "Profile Review Agent provider result envelope is invalid",
      {
        safeDetail: {
          stage: "provider_response",
          code: "provider_result_shape",
          retryable: false
        }
      }
    );
  }
  if (
    result.provider !== PROFILE_REVIEW_PROVIDER ||
    result.requestedModel !== PROFILE_REVIEW_MODEL ||
    result.actualModel !== PROFILE_REVIEW_MODEL
  ) {
    throw new ProfileReviewRuntimeError(
      "actual_model_mismatch",
      "Profile Review Agent provider returned an unapproved model",
      {
        safeDetail: {
          stage: "provider_response",
          code: "actual_model_mismatch",
          retryable: false
        }
      }
    );
  }
}

function assertClaim(claim, unexpiredAt = null) {
  if (!isPlainObject(claim)) {
    throw new ProfileReviewRuntimeError(
      "tenant_integrity_failed",
      "Profile Review Agent claim is invalid",
      {
        safeDetail: {
          stage: "claim",
          code: "claim_shape",
          retryable: false
        }
      }
    );
  }
  const actual = Object.keys(claim).sort();
  const expected = [...CLAIM_KEYS].sort();
  if (
    actual.length !== expected.length ||
    actual.some((key, index) => key !== expected[index])
  ) {
    throw new ProfileReviewRuntimeError(
      "tenant_integrity_failed",
      "Profile Review Agent claim shape is invalid",
      {
        safeDetail: {
          stage: "claim",
          code: "claim_keys",
          retryable: false
        }
      }
    );
  }
  for (const key of [
    "run_id",
    "lease_token",
    "profile_revision_id",
    "business_ai_profile_id",
    "organization_id",
    "location_id"
  ]) {
    if (
      typeof claim[key] !== "string" ||
      !UUID_PATTERN.test(claim[key])
    ) {
      throw new ProfileReviewRuntimeError(
        "tenant_integrity_failed",
        "Profile Review Agent claim identity is invalid",
        {
          safeDetail: {
            stage: "claim",
            code: "claim_identity",
            retryable: false
          }
        }
      );
    }
  }
  const leaseExpiresAt =
    typeof claim.lease_expires_at === "string"
      ? Date.parse(claim.lease_expires_at)
      : Number.NaN;
  if (
    Number.isNaN(leaseExpiresAt) ||
    (Number.isFinite(unexpiredAt) && leaseExpiresAt <= unexpiredAt)
  ) {
    throw new ProfileReviewRuntimeError(
      "lease_expired",
      "Profile Review Agent claim lease is unavailable",
      {
        safeDetail: {
          stage: "claim",
          code: "claim_lease_expired",
          retryable: false
        },
        leaveForLeaseRecovery: true
      }
    );
  }
  if (
    !PROFILE_REVIEW_ENVIRONMENTS.includes(claim.environment) ||
    claim.contract_version !== PROFILE_REVIEW_CONTRACT_VERSION ||
    claim.provider !== PROFILE_REVIEW_PROVIDER ||
    claim.requested_model !== PROFILE_REVIEW_MODEL ||
    claim.reasoning_effort !== PROFILE_REVIEW_REASONING_EFFORT ||
    claim.max_output_tokens !== PROFILE_REVIEW_MAX_OUTPUT_TOKENS ||
    claim.store_enabled !== false ||
    claim.tools_enabled !== false ||
    claim.automatic_fallback_enabled !== false ||
    claim.prompt_version !== PROFILE_REVIEW_PROMPT_VERSION ||
    claim.input_schema_version !== PROFILE_REVIEW_INPUT_SCHEMA_VERSION ||
    claim.output_schema_version !== PROFILE_REVIEW_OUTPUT_SCHEMA_VERSION ||
    claim.rules_version !== PROFILE_REVIEW_RULES_VERSION ||
    typeof claim.input_snapshot_sha256 !== "string" ||
    !SHA256_PATTERN.test(claim.input_snapshot_sha256) ||
    typeof claim.configuration_fingerprint !== "string" ||
    !SHA256_PATTERN.test(claim.configuration_fingerprint)
  ) {
    throw new ProfileReviewRuntimeError(
      "tenant_integrity_failed",
      "Profile Review Agent claim contract is invalid",
      {
        safeDetail: {
          stage: "claim",
          code: "claim_contract",
          retryable: false
        }
      }
    );
  }
  if (
    !Number.isSafeInteger(claim.attempt_number) ||
    claim.attempt_number < 1 ||
    !Number.isSafeInteger(claim.revision_version) ||
    claim.revision_version < 1
  ) {
    throw new ProfileReviewRuntimeError(
      "tenant_integrity_failed",
      "Profile Review Agent claim counters are invalid",
      {
        safeDetail: {
          stage: "claim",
          code: "claim_counter",
          retryable: false
        }
      }
    );
  }
  return claim;
}

function claimedConfiguration(claim) {
  return {
    provider: claim.provider,
    requestedModel: claim.requested_model,
    reasoningEffort: claim.reasoning_effort,
    maxOutputTokens: claim.max_output_tokens,
    store: claim.store_enabled,
    toolsEnabled: claim.tools_enabled,
    automaticFallbackEnabled: claim.automatic_fallback_enabled,
    promptVersion: claim.prompt_version,
    inputSchemaVersion: claim.input_schema_version,
    outputSchemaVersion: claim.output_schema_version,
    rulesVersion: claim.rules_version
  };
}

function assertClaimedSourceMatchesRun(claim, source) {
  const exactMatches = [
    ["profileRevisionId", "profile_revision_id"],
    ["businessAiProfileId", "business_ai_profile_id"],
    ["organizationId", "organization_id"],
    ["locationId", "location_id"],
    ["revisionVersion", "revision_version"],
    ["inputSnapshotSha256", "input_snapshot_sha256"]
  ];
  if (
    !source ||
    typeof source !== "object" ||
    exactMatches.some(
      ([sourceKey, claimKey]) => source[sourceKey] !== claim[claimKey]
    )
  ) {
    throw new ProfileReviewRuntimeError(
      "tenant_integrity_failed",
      "Profile Review Agent claimed source does not match its run",
      {
        safeDetail: {
          stage: "source_resolution",
          code: "claimed_source_run_mismatch",
          retryable: false
        }
      }
    );
  }
}

function throwIfWorkerInterrupted(signal) {
  if (signal?.aborted) {
    throw new ProfileReviewWorkerInterruptedError();
  }
}

function configurationMatchesClaim(parsed, claim) {
  return (
    parsed.valid &&
    parsed.databaseBindingTrusted &&
    parsed.environment === claim.environment &&
    parsed.configurationFingerprint === claim.configuration_fingerprint &&
    parsed.configuration.provider === claim.provider &&
    parsed.configuration.requestedModel === claim.requested_model &&
    parsed.configuration.reasoningEffort === claim.reasoning_effort &&
    parsed.configuration.maxOutputTokens === claim.max_output_tokens &&
    parsed.configuration.store === claim.store_enabled &&
    parsed.configuration.toolsEnabled === claim.tools_enabled &&
    parsed.configuration.automaticFallbackEnabled ===
      claim.automatic_fallback_enabled &&
    parsed.configuration.promptVersion === claim.prompt_version &&
    parsed.configuration.inputSchemaVersion === claim.input_schema_version &&
    parsed.configuration.outputSchemaVersion === claim.output_schema_version &&
    parsed.configuration.rulesVersion === claim.rules_version
  );
}

function safeFailure(error, attemptNumber, providerIdentity) {
  const detail = isPlainObject(error.safeDetail)
    ? { ...error.safeDetail }
    : {};
  return {
    classification: error.classification,
    safeSummary: String(error.safeSummary || error.message).slice(0, 500),
    providerHttpStatus:
      Number.isInteger(error.providerHttpStatus)
        ? error.providerHttpStatus
        : null,
    safeDetail: {
      ...detail,
      attempt_number: attemptNumber
    },
    providerIdentity: providerIdentityFrom(providerIdentity)
  };
}

async function persistFailure(
  repository,
  claim,
  dispatchToken,
  error,
  providerIdentity
) {
  const failure = safeFailure(
    error,
    claim.attempt_number,
    providerIdentity
  );
  await repository.fail(
    claim.run_id,
    claim.lease_token,
    dispatchToken,
    failure
  );
  return {
    runId: claim.run_id,
    status: "failed",
    classification: failure.classification,
    providerCalled: false
  };
}

// A raw claim that fails assertClaim's own validation cannot be trusted
// enough to reuse persistFailure's normal claim object, but it usually
// still carries a well-formed run_id/lease_token (assertClaim's UUID
// checks run before its lease-timing check, for example). This makes a
// best-effort, defensive attempt to recover just enough identity to try
// a bounded fail-write, without ever guessing at or fabricating one.
function extractBestEffortClaimIdentity(rawClaim) {
  if (!isPlainObject(rawClaim)) return null;
  const runId = rawClaim.run_id;
  const leaseToken = rawClaim.lease_token;
  if (
    typeof runId !== "string" ||
    !UUID_PATTERN.test(runId) ||
    typeof leaseToken !== "string" ||
    !UUID_PATTERN.test(leaseToken)
  ) {
    return null;
  }
  return {
    run_id: runId,
    lease_token: leaseToken,
    attempt_number:
      typeof rawClaim.attempt_number === "number"
        ? rawClaim.attempt_number
        : null
  };
}

// A claim-validation failure happens before any lease/dispatch state can
// be trusted, so this is deliberately independent of the try/catch below:
// it never leaves the claimed run without an attempted terminal
// resolution, and it never makes a second provider call.
async function resolveClaimValidationFailure(repository, rawClaim, error) {
  const runtimeError =
    error instanceof ProfileReviewRuntimeError
      ? error
      : new ProfileReviewRuntimeError(
          "tenant_integrity_failed",
          "Profile Review Agent claim failed validation",
          {
            safeDetail: {
              stage: "claim",
              code: "claim_validation_failed",
              retryable: false
            },
            cause: error
          }
        );
  const identity = extractBestEffortClaimIdentity(rawClaim);
  // Mirrors the same leaveForLeaseRecovery precedence used below for every
  // other post-claim failure: a lease the claim itself says is unavailable
  // (expired, unparsable) is left alone rather than overwritten, since
  // another worker may already own it after reclaiming the same row.
  if (runtimeError.leaveForLeaseRecovery) {
    return {
      runId: identity ? identity.run_id : null,
      status: "interrupted",
      classification: runtimeError.classification,
      providerCalled: false
    };
  }
  if (!identity) {
    return {
      runId: null,
      status: "persistence_unconfirmed",
      classification: runtimeError.classification,
      providerCalled: false
    };
  }
  try {
    return await persistFailure(
      repository,
      identity,
      null,
      runtimeError,
      {
        actualProvider: null,
        actualModel: null,
        providerResponseId: null,
        usage: { ...EMPTY_PROVIDER_USAGE },
        durationMs: null
      }
    );
  } catch {
    // Never make a second provider call. A claim that cannot even be
    // safely failed is left for the database reconciler/operator, same
    // as the equivalent fallback later in this file.
    return {
      runId: identity.run_id,
      status: "persistence_unconfirmed",
      classification: runtimeError.classification,
      providerCalled: false
    };
  }
}

export async function processProfileReviewClaim({
  claim: rawClaim,
  repository,
  getRuntimeConfiguration,
  createProvider,
  signal = new AbortController().signal,
  now = () => Date.now(),
  leaseSeconds = PROFILE_REVIEW_LEASE_SECONDS
}) {
  // assertClaim runs before any lease/repository state is trusted, so a
  // throw here cannot yet use the normal claim/dispatchToken-based fail
  // path below. It gets its own bounded resolution instead of escaping
  // uncaught and leaving the claimed run stuck in "running" forever.
  let claim;
  try {
    claim = assertClaim(rawClaim, now());
  } catch (error) {
    return resolveClaimValidationFailure(repository, rawClaim, error);
  }

  let providerStarted = false;
  let providerCalled = false;
  let dispatchToken = null;
  let providerCallStartedAt = null;
  let providerIdentity = {
    actualProvider: null,
    actualModel: null,
    providerResponseId: null,
    usage: { ...EMPTY_PROVIDER_USAGE },
    durationMs: null
  };

  try {
    const initialRuntimeConfiguration = getRuntimeConfiguration();
    if (!initialRuntimeConfiguration.databaseBindingTrusted) {
      throw new ProfileReviewRuntimeError(
        "configuration_missing",
        "Profile Review Agent database binding is not trusted",
        {
          safeDetail: {
            stage: "configuration",
            code: "database_binding_untrusted",
            retryable: false
          }
        }
      );
    }
    if (
      initialRuntimeConfiguration.environment !== claim.environment
    ) {
      throw new ProfileReviewRuntimeError(
        "configuration_missing",
        "Profile Review Agent runtime environment does not match its claim",
        {
          safeDetail: {
            stage: "configuration",
            code: "claim_environment_mismatch",
            retryable: false
          }
        }
      );
    }
    throwIfWorkerInterrupted(signal);
    const source = await repository.loadClaimedSource(
      claim.run_id,
      claim.lease_token
    );
    assertClaimedSourceMatchesRun(claim, source);
    const prepared = prepareProfileReviewInput(source);
    await repository.recordInput(
      claim.run_id,
      claim.lease_token,
      prepared.normalizedSnapshot,
      prepared.providerProjection
    );
    throwIfWorkerInterrupted(signal);

    let runtimeConfiguration = getRuntimeConfiguration();
    if (!runtimeConfiguration.appGateEnabled) {
      await repository.cancel(
        claim.run_id,
        claim.lease_token,
        "gate_disabled"
      );
      return {
        runId: claim.run_id,
        status: "cancelled",
        classification: "gate_disabled",
        providerCalled: false
      };
    }
    if (
      !runtimeConfiguration.valid ||
      !configurationMatchesClaim(runtimeConfiguration, claim) ||
      !runtimeConfiguration.apiKey ||
      !runtimeConfiguration.safetyHmacSecret
    ) {
      throw new ProfileReviewRuntimeError(
        "configuration_missing",
        "Profile Review Agent runtime configuration is unavailable",
        {
          safeDetail: {
            stage: "configuration",
            code: "runtime_configuration_invalid",
            retryable: false
          }
        }
      );
    }

    await repository.renewLease(
      claim.run_id,
      claim.lease_token,
      leaseSeconds
    );
    throwIfWorkerInterrupted(signal);
    dispatchToken = await repository.acquireProviderFence(
      claim.run_id,
      claim.lease_token
    );
    if (dispatchToken === null) {
      return {
        runId: claim.run_id,
        status: "duplicate_delivery",
        providerCalled: false
      };
    }
    providerStarted = true;

    // The application gate is deliberately read again after the database RPC
    // has rechecked its own gate/config/source and immediately before provider
    // construction and request dispatch.
    runtimeConfiguration = getRuntimeConfiguration();
    if (!runtimeConfiguration.appGateEnabled) {
      throw new ProfileReviewRuntimeError(
        "gate_disabled",
        "Profile Review Agent application shadow gate closed before provider dispatch",
        {
          safeDetail: {
            stage: "pre_provider_gate",
            code: "application_gate_disabled",
            retryable: false
          }
        }
      );
    }
    if (
      !runtimeConfiguration.valid ||
      !configurationMatchesClaim(runtimeConfiguration, claim) ||
      !runtimeConfiguration.apiKey ||
      !runtimeConfiguration.safetyHmacSecret
    ) {
      throw new ProfileReviewRuntimeError(
        "configuration_missing",
        "Profile Review Agent configuration changed before provider dispatch",
        {
          safeDetail: {
            stage: "pre_provider_gate",
            code: "runtime_configuration_changed",
            retryable: false
          }
        }
      );
    }
    throwIfWorkerInterrupted(signal);

    const safetyIdentifier = deriveSafetyIdentifier(
      runtimeConfiguration.safetyHmacSecret,
      claim.organization_id
    );
    const provider = createProvider(runtimeConfiguration);
    if (
      !provider ||
      provider.name !== "openai" ||
      !provider.isConfigured()
    ) {
      throw new ProfileReviewRuntimeError(
        "configuration_missing",
        "Profile Review Agent approved provider is unavailable",
        {
          safeDetail: {
            stage: "configuration",
            code: "approved_provider_unavailable",
            retryable: false
          }
        }
      );
    }

    const startedAt = now();
    providerCallStartedAt = startedAt;
    providerCalled = true;
    providerIdentity = mergeProviderIdentity(providerIdentity, {
      actualProvider: provider.name
    });
    const providerAbortController = new AbortController();
    const forwardWorkerAbort = () =>
      providerAbortController.abort(signal.reason);
    signal.addEventListener("abort", forwardWorkerAbort, {
      once: true
    });
    let inFlightGateClosed = false;
    let inFlightGateFailureCode = null;
    const gatePoll = setInterval(() => {
      try {
        const current = getRuntimeConfiguration();
        if (
          !current.appGateEnabled ||
          !configurationMatchesClaim(current, claim)
        ) {
          inFlightGateClosed = true;
          inFlightGateFailureCode =
            "application_gate_changed_in_flight";
          providerAbortController.abort(
            new Error(
              "Profile Review Agent application gate changed in flight"
            )
          );
        }
      } catch {
        inFlightGateClosed = true;
        inFlightGateFailureCode =
          "application_gate_unreadable_after_dispatch";
        providerAbortController.abort(
          new Error(
            "Profile Review Agent application gate could not be read in flight"
          )
        );
      }
    }, IN_FLIGHT_GATE_POLL_MS);
    gatePoll.unref?.();

    let providerResult;
    try {
      providerResult = await provider.review(
        {
          providerProjection: prepared.providerProjection,
          configuration: runtimeConfiguration.configuration,
          safetyIdentifier
        },
        providerAbortController.signal
      );
      providerIdentity = mergeProviderIdentity(
        providerIdentity,
        providerResult,
        Math.max(0, now() - startedAt)
      );
      let postProviderConfiguration;
      try {
        postProviderConfiguration = getRuntimeConfiguration();
      } catch (error) {
        inFlightGateClosed = true;
        inFlightGateFailureCode =
          "application_gate_unreadable_after_dispatch";
        throw error;
      }
      if (
        inFlightGateClosed ||
        !postProviderConfiguration.appGateEnabled ||
        !configurationMatchesClaim(
          postProviderConfiguration,
          claim
        )
      ) {
        inFlightGateClosed = true;
        inFlightGateFailureCode ??=
          "application_gate_changed_in_flight";
        throw new Error(
          "Profile Review Agent provider completed after its application gate changed"
        );
      }
    } catch (error) {
      if (inFlightGateClosed) {
        throw new ProfileReviewRuntimeError(
          "ambiguous_provider_outcome",
          "Profile Review Agent application gate changed after provider dispatch",
          {
            safeDetail: {
              stage: "provider_transport",
              code:
                inFlightGateFailureCode ??
                "application_gate_changed_in_flight",
              retryable: false
            },
            cause: error
          }
        );
      }
      throw error;
    } finally {
      clearInterval(gatePoll);
      signal.removeEventListener("abort", forwardWorkerAbort);
    }
    const durationMs = Math.max(0, now() - startedAt);
    providerIdentity = mergeProviderIdentity(
      providerIdentity,
      providerResult,
      durationMs
    );
    assertProviderResult(providerResult);

    const validated = validateProfileReviewModelOutput(
      providerResult.output,
      prepared
    );

    // This is the last application-state read before result persistence. The
    // guarded database RPC independently locks and rechecks the database gate
    // and configuration in the same transaction as every result write.
    let persistenceConfiguration;
    try {
      persistenceConfiguration = getRuntimeConfiguration();
    } catch (cause) {
      throw new ProfileReviewRuntimeError(
        "ambiguous_provider_outcome",
        "Profile Review Agent application gate could not be read before persistence",
        {
          safeDetail: {
            stage: "pre_persistence_gate",
            code: "application_gate_unreadable_before_persistence",
            retryable: false
          },
          providerIdentity,
          cause
        }
      );
    }
    if (
      !persistenceConfiguration.appGateEnabled ||
      !configurationMatchesClaim(persistenceConfiguration, claim)
    ) {
      throw new ProfileReviewRuntimeError(
        "ambiguous_provider_outcome",
        "Profile Review Agent application gate changed before persistence",
        {
          safeDetail: {
            stage: "pre_persistence_gate",
            code: "application_gate_changed_before_persistence",
            retryable: false
          },
          providerIdentity
        }
      );
    }

    try {
      await repository.complete(
        claim.run_id,
        claim.lease_token,
        dispatchToken,
        {
          returnedModel: providerResult.actualModel,
          providerResponseId: providerResult.providerResponseId,
          assessmentSummary: validated.assessmentSummary,
          findingLimitReached: validated.findingLimitReached,
          submittedFindings: validated.combinedFindings,
          validModelOutput: validated.rawValidatedOutput,
          usage: providerResult.usage,
          durationMs
        }
      );
    } catch (error) {
      if (error instanceof ProfileReviewRuntimeError) throw error;
      throw new ProfileReviewRuntimeError(
        "persistence_failed",
        "Profile Review Agent result persistence failed",
        {
          safeDetail: {
            stage: "persistence",
            code: "result_persistence_failed",
            retryable: false
          },
          providerIdentity,
          cause: error
        }
      );
    }
    return {
      runId: claim.run_id,
      status: "succeeded",
      recommendation: validated.recommendation,
      deterministicFindingCount:
        prepared.deterministicFindings.length,
      modelFindingCount: validated.modelFindings.length,
      providerCalled: true
    };
  } catch (error) {
    if (providerCalled) {
      const elapsed =
        Number.isFinite(providerCallStartedAt)
          ? Math.max(0, now() - providerCallStartedAt)
          : null;
      providerIdentity = mergeProviderIdentity(
        providerIdentity,
        error instanceof ProfileReviewRuntimeError
          ? error.providerIdentity
          : null,
        elapsed
      );
    }
    if (error instanceof ProfileReviewWorkerInterruptedError) {
      return {
        runId: claim.run_id,
        status: "interrupted",
        classification: providerStarted
          ? "ambiguous_provider_outcome"
          : "lease_expired",
        providerCalled
      };
    }
    const runtimeError =
      error instanceof ProfileReviewRuntimeError
        ? error
        : new ProfileReviewRuntimeError(
            providerCalled
              ? "ambiguous_provider_outcome"
              : providerStarted
                ? "persistence_failed"
                : "unknown",
            providerCalled
              ? "Profile Review Agent provider outcome is ambiguous"
              : providerStarted
                ? "Profile Review Agent failed after provider fence acquisition"
                : "Profile Review Agent failed before provider start",
            {
              safeDetail: {
                stage: providerCalled
                  ? "provider_transport"
                  : providerStarted
                    ? "persistence"
                    : "runtime",
                code: providerCalled
                  ? "unexpected_post_dispatch_failure"
                  : providerStarted
                    ? "post_fence_failure"
                    : "unexpected_runtime_failure",
                retryable: false
              },
              providerIdentity,
              cause: error
            }
          );
    if (runtimeError.leaveForLeaseRecovery) {
      return {
        runId: claim.run_id,
        status: "interrupted",
        classification: runtimeError.classification,
        providerCalled
      };
    }
    try {
      const outcome = await persistFailure(
        repository,
        claim,
        dispatchToken,
        runtimeError,
        providerIdentity
      );
      return { ...outcome, providerCalled };
    } catch {
      // Never make a second provider call. A lost lease or uncertain terminal
      // write is left for the database reconciler/operator to classify.
      return {
        runId: claim.run_id,
        status: "persistence_unconfirmed",
        classification: runtimeError.classification,
        providerCalled
      };
    }
  }
}

export async function runProfileReviewWorkerBatch({
  repository,
  getRuntimeConfiguration,
  createProvider,
  workerId,
  batchSize = 1,
  leaseSeconds = 180,
  signal
}) {
  if (batchSize !== 1) {
    throw new ProfileReviewRuntimeError(
      "configuration_missing",
      "Profile Review Agent worker batch size must remain one",
      {
        safeDetail: {
          stage: "configuration",
          code: "worker_batch_size_not_one",
          retryable: false
        }
      }
    );
  }
  const configuration = getRuntimeConfiguration();
  if (
    !configuration.environment ||
    !configuration.databaseBindingTrusted
  ) {
    return [];
  }
  await repository.reconcileExpired(
    configuration.environment,
    25
  );
  if (!configuration.valid || !configuration.appGateEnabled) {
    return [];
  }
  const claims = await repository.claim(
    configuration.environment,
    workerId,
    batchSize,
    leaseSeconds
  );
  const outcomes = [];
  for (const claim of claims) {
    outcomes.push(
      await processProfileReviewClaim({
        claim,
        repository,
        getRuntimeConfiguration,
        createProvider,
        signal,
        leaseSeconds
      })
    );
  }
  return outcomes;
}

export function getClaimedProfileReviewConfiguration(claim) {
  return claimedConfiguration(assertClaim(claim));
}
