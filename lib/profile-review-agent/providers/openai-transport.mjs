import { ProfileReviewRuntimeError } from "../contract.mjs";
import {
  PROFILE_REVIEW_OPENAI_ENDPOINT,
  buildOpenAiProfileReviewRequest,
  parseOpenAiProfileReviewResponse
} from "./openai-protocol.mjs";

const CLEAR_PRE_DISPATCH_NETWORK_CODES = new Set([
  "EAI_AGAIN",
  "EAI_FAIL",
  "ENOTFOUND",
  "ECONNREFUSED",
  "EHOSTUNREACH",
  "ENETUNREACH"
]);

function hasClearPreDispatchNetworkCode(error) {
  const visited = new Set();
  const pending = [error];
  while (pending.length > 0) {
    const candidate = pending.pop();
    if (
      !candidate ||
      (typeof candidate !== "object" && typeof candidate !== "function") ||
      visited.has(candidate)
    ) {
      continue;
    }
    visited.add(candidate);
    if (
      typeof candidate.code === "string" &&
      CLEAR_PRE_DISPATCH_NETWORK_CODES.has(candidate.code)
    ) {
      return true;
    }
    if (candidate.cause) pending.push(candidate.cause);
    if (Array.isArray(candidate.errors)) pending.push(...candidate.errors);
  }
  return false;
}

export async function executeOpenAiProfileReviewRequest({
  apiKey,
  requestTimeoutMs,
  fetchImplementation,
  outputSchema,
  request,
  parentSignal
}) {
  if (typeof apiKey !== "string" || !apiKey) {
    throw new ProfileReviewRuntimeError(
      "configuration_missing",
      "Profile Review Agent provider credential is unavailable",
      {
        safeDetail: {
          stage: "configuration",
          code: "openai_api_key_missing",
          retryable: false
        }
      }
    );
  }
  if (typeof fetchImplementation !== "function") {
    throw new ProfileReviewRuntimeError(
      "configuration_missing",
      "Profile Review Agent provider transport is unavailable",
      {
        safeDetail: {
          stage: "configuration",
          code: "openai_transport_missing",
          retryable: false
        }
      }
    );
  }

  const body = buildOpenAiProfileReviewRequest({
    ...request,
    outputSchema
  });
  if (parentSignal.aborted) {
    throw new ProfileReviewRuntimeError(
      "ambiguous_provider_outcome",
      "Profile Review Agent provider request was interrupted",
      {
        safeDetail: {
          stage: "provider_transport",
          code: "worker_abort_before_dispatch",
          retryable: false
        }
      }
    );
  }

  const controller = new AbortController();
  let timedOut = false;
  const onParentAbort = () => controller.abort(parentSignal.reason);
  parentSignal.addEventListener("abort", onParentAbort, { once: true });
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error("Profile Review Agent provider timeout"));
  }, requestTimeoutMs);

  try {
    const response = await fetchImplementation(
      PROFILE_REVIEW_OPENAI_ENDPOINT,
      {
        method: "POST",
        redirect: "error",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify(body),
        signal: controller.signal
      }
    );
    if (!response.ok) {
      const status = response.status;
      const classification =
        status === 401 || status === 403
          ? "provider_auth"
          : status === 429
            ? "provider_rate_limit"
            : status >= 500
              ? "provider_http_5xx"
              : "provider_http_4xx";
      throw new ProfileReviewRuntimeError(
        classification,
        "Profile Review Agent provider request failed",
        {
          providerHttpStatus: status,
          safeDetail: {
            stage: "provider_transport",
            code: classification,
            retryable: false
          }
        }
      );
    }

    let payload;
    try {
      payload = await response.json();
    } catch (cause) {
      if (timedOut || parentSignal.aborted) throw cause;
      if (!(cause instanceof SyntaxError)) {
        throw new ProfileReviewRuntimeError(
          "ambiguous_provider_outcome",
          "Profile Review Agent provider response stream ended ambiguously",
          {
            safeDetail: {
              stage: "provider_transport",
              code: "response_stream_ambiguous",
              retryable: false
            },
            cause
          }
        );
      }
      throw new ProfileReviewRuntimeError(
        "provider_empty",
        "Profile Review Agent provider response could not be decoded",
        {
          safeDetail: {
            stage: "provider_response",
            code: "response_json_unavailable",
            retryable: false
          },
          cause
        }
      );
    }
    if (timedOut) {
      throw new ProfileReviewRuntimeError(
        "provider_timeout",
        "Profile Review Agent provider request timed out",
        {
          safeDetail: {
            stage: "provider_transport",
            code: "provider_timeout",
            retryable: false
          }
        }
      );
    }
    if (parentSignal.aborted) {
      throw new ProfileReviewRuntimeError(
        "ambiguous_provider_outcome",
        "Profile Review Agent provider request was interrupted",
        {
          safeDetail: {
            stage: "provider_transport",
            code: "worker_abort_after_provider_start",
            retryable: false
          }
        }
      );
    }
    return parseOpenAiProfileReviewResponse(
      payload,
      request.configuration.requestedModel
    );
  } catch (error) {
    if (error instanceof ProfileReviewRuntimeError) throw error;
    if (timedOut) {
      throw new ProfileReviewRuntimeError(
        "provider_timeout",
        "Profile Review Agent provider request timed out",
        {
          safeDetail: {
            stage: "provider_transport",
            code: "provider_timeout",
            retryable: false
          },
          cause: error
        }
      );
    }
    if (parentSignal.aborted) {
      throw new ProfileReviewRuntimeError(
        "ambiguous_provider_outcome",
        "Profile Review Agent provider request was interrupted",
        {
          safeDetail: {
            stage: "provider_transport",
            code: "worker_abort_after_provider_start",
            retryable: false
          },
          cause: error
        }
      );
    }
    if (hasClearPreDispatchNetworkCode(error)) {
      throw new ProfileReviewRuntimeError(
        "provider_network",
        "Profile Review Agent provider network request failed before dispatch",
        {
          safeDetail: {
            stage: "provider_transport",
            code: "provider_network_pre_dispatch",
            retryable: false
          },
          cause: error
        }
      );
    }
    throw new ProfileReviewRuntimeError(
      "ambiguous_provider_outcome",
      "Profile Review Agent provider request ended with an ambiguous outcome",
      {
        safeDetail: {
          stage: "provider_transport",
          code: "provider_transport_ambiguous",
          retryable: false
        },
        cause: error
      }
    );
  } finally {
    clearTimeout(timeout);
    parentSignal.removeEventListener("abort", onParentAbort);
  }
}
