import {
  PROFILE_REVIEW_MODEL,
  ProfileReviewRuntimeError,
  canonicalJson
} from "../contract.mjs";
import { PROFILE_REVIEW_SYSTEM_PROMPT } from "../prompt.mjs";

export const PROFILE_REVIEW_OPENAI_ENDPOINT =
  "https://api.openai.com/v1/responses";
export const PROFILE_REVIEW_OUTPUT_FORMAT_NAME =
  "caprilinks_profile_review_v1";

function providerIdentityFromResponse(response) {
  if (!response || typeof response !== "object" || Array.isArray(response)) {
    return null;
  }
  return {
    actualProvider: "openai",
    actualModel:
      typeof response.model === "string" ? response.model : null,
    providerResponseId:
      typeof response.id === "string" ? response.id : null
  };
}

function protocolError(classification, summary, code, response = null) {
  throw new ProfileReviewRuntimeError(classification, summary, {
    safeDetail: {
      stage: "provider_response",
      code,
      retryable: false
    },
    providerIdentity: providerIdentityFromResponse(response)
  });
}

export function buildOpenAiProfileReviewRequest({
  providerProjection,
  configuration,
  safetyIdentifier,
  outputSchema
}) {
  if (
    configuration.provider !== "openai" ||
    configuration.requestedModel !== PROFILE_REVIEW_MODEL ||
    configuration.reasoningEffort !== "medium" ||
    configuration.maxOutputTokens !== 12_000 ||
    configuration.store !== false ||
    configuration.toolsEnabled !== false ||
    configuration.automaticFallbackEnabled !== false
  ) {
    throw new ProfileReviewRuntimeError(
      "configuration_missing",
      "Profile Review Agent provider configuration is not approved",
      {
        safeDetail: {
          stage: "configuration",
          code: "provider_configuration_mismatch",
          retryable: false
        }
      }
    );
  }
  if (
    typeof safetyIdentifier !== "string" ||
    !/^[0-9a-f]{64}$/.test(safetyIdentifier)
  ) {
    throw new ProfileReviewRuntimeError(
      "configuration_missing",
      "Profile Review Agent safety identifier is invalid",
      {
        safeDetail: {
          stage: "configuration",
          code: "safety_identifier_invalid",
          retryable: false
        }
      }
    );
  }
  if (!outputSchema || typeof outputSchema !== "object") {
    throw new ProfileReviewRuntimeError(
      "configuration_missing",
      "Profile Review Agent output schema is unavailable",
      {
        safeDetail: {
          stage: "configuration",
          code: "output_schema_missing",
          retryable: false
        }
      }
    );
  }

  return {
    model: PROFILE_REVIEW_MODEL,
    store: false,
    safety_identifier: safetyIdentifier,
    reasoning: {
      effort: "medium"
    },
    instructions: PROFILE_REVIEW_SYSTEM_PROMPT,
    input: [
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text: canonicalJson(providerProjection)
          }
        ]
      }
    ],
    max_output_tokens: 12_000,
    text: {
      format: {
        type: "json_schema",
        name: PROFILE_REVIEW_OUTPUT_FORMAT_NAME,
        strict: true,
        schema: outputSchema
      }
    }
  };
}

function nonNegativeIntegerOrNull(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function responseContentItems(response) {
  if (!Array.isArray(response.output)) return [];
  return response.output.flatMap((item) =>
    item &&
    item.type === "message" &&
    Array.isArray(item.content)
      ? item.content
      : []
  );
}

export function parseOpenAiProfileReviewResponse(
  response,
  requestedModel = PROFILE_REVIEW_MODEL
) {
  if (!response || typeof response !== "object" || Array.isArray(response)) {
    protocolError(
      "provider_empty",
      "Profile Review Agent provider returned no response object",
      "response_object_missing",
      response
    );
  }
  if (response.status !== "completed") {
    const reason =
      response.incomplete_details &&
      typeof response.incomplete_details === "object"
        ? response.incomplete_details.reason
        : null;
    if (reason === "content_filter") {
      protocolError(
        "provider_content_filter",
        "Profile Review Agent provider response was content-filtered",
        "content_filter",
        response
      );
    }
    protocolError(
      "provider_incomplete",
      "Profile Review Agent provider response was incomplete",
      "response_incomplete",
      response
    );
  }
  if (
    typeof response.id !== "string" ||
    !response.id.trim() ||
    response.id.length > 255
  ) {
    protocolError(
      "provider_empty",
      "Profile Review Agent provider response identifier is missing",
      "response_id_missing",
      response
    );
  }
  if (typeof response.model !== "string" || !response.model.trim()) {
    protocolError(
      "actual_model_mismatch",
      "Profile Review Agent provider did not return a model identifier",
      "actual_model_missing",
      response
    );
  }
  if (response.model !== requestedModel) {
    protocolError(
      "actual_model_mismatch",
      "Profile Review Agent provider returned an unapproved model",
      "actual_model_mismatch",
      response
    );
  }

  if (!Array.isArray(response.output) || response.output.length === 0) {
    protocolError(
      "provider_empty",
      "Profile Review Agent provider returned no output items",
      "response_output_missing",
      response
    );
  }
  if (
    response.output.some(
      (item) =>
        !item ||
        typeof item !== "object" ||
        (item.type !== "message" && item.type !== "reasoning")
    )
  ) {
    protocolError(
      "output_schema_invalid",
      "Profile Review Agent provider returned an unexpected output item",
      "unexpected_output_item",
      response
    );
  }
  const messages = response.output.filter(
    (item) => item.type === "message"
  );
  if (
    messages.length !== 1 ||
    messages[0].role !== "assistant" ||
    !Array.isArray(messages[0].content) ||
    messages[0].content.some(
      (item) =>
        !item ||
        typeof item !== "object" ||
        (item.type !== "output_text" && item.type !== "refusal")
    )
  ) {
    protocolError(
      "output_schema_invalid",
      "Profile Review Agent provider message shape is invalid",
      "provider_message_shape",
      response
    );
  }

  const content = responseContentItems(response);
  const refusal = content.find((item) => item && item.type === "refusal");
  if (refusal) {
    protocolError(
      "provider_refusal",
      "Profile Review Agent provider refused the request",
      "provider_refusal",
      response
    );
  }
  const outputTextItems = content.filter(
    (item) => item && item.type === "output_text"
  );
  if (
    outputTextItems.length !== 1 ||
    typeof outputTextItems[0].text !== "string" ||
    !outputTextItems[0].text.trim()
  ) {
    protocolError(
      "provider_empty",
      "Profile Review Agent provider returned no single structured output",
      "output_text_missing",
      response
    );
  }

  let output;
  try {
    output = JSON.parse(outputTextItems[0].text);
  } catch {
    protocolError(
      "output_schema_invalid",
      "Profile Review Agent provider output is not valid JSON",
      "output_json_invalid",
      response
    );
  }

  const usage =
    response.usage &&
    typeof response.usage === "object" &&
    !Array.isArray(response.usage)
      ? response.usage
      : {};
  const inputDetails =
    usage.input_tokens_details &&
    typeof usage.input_tokens_details === "object"
      ? usage.input_tokens_details
      : {};
  const outputDetails =
    usage.output_tokens_details &&
    typeof usage.output_tokens_details === "object"
      ? usage.output_tokens_details
      : {};

  return Object.freeze({
    provider: "openai",
    providerResponseId: response.id,
    requestedModel,
    actualModel: response.model,
    output,
    usage: Object.freeze({
      inputTokens: nonNegativeIntegerOrNull(usage.input_tokens),
      cachedInputTokens: nonNegativeIntegerOrNull(
        inputDetails.cached_tokens
      ),
      outputTokens: nonNegativeIntegerOrNull(usage.output_tokens),
      reasoningTokens: nonNegativeIntegerOrNull(
        outputDetails.reasoning_tokens
      ),
      totalTokens: nonNegativeIntegerOrNull(usage.total_tokens)
    })
  });
}
