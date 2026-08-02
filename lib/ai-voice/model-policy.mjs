// CapriLinks-owned, versioned reasoning policy. Provider/model environment
// variables are compatibility and emergency overrides only; callers always
// receive a resolved policy decision with its own identity and version.

export const DEFAULT_VOICE_MODEL_POLICY_ID = "receptionist_balanced";
export const DEFAULT_VOICE_MODEL_POLICY_VERSION = "2026_08_v1";

const POLICY_REGISTRY = Object.freeze({
  [DEFAULT_VOICE_MODEL_POLICY_ID]: Object.freeze({
    modelPolicyId: DEFAULT_VOICE_MODEL_POLICY_ID,
    modelPolicyVersion: DEFAULT_VOICE_MODEL_POLICY_VERSION,
    candidates: Object.freeze([
      Object.freeze({
        provider: "openai",
        model: "gpt-4.1-mini",
        transportCompatibility: Object.freeze(["vapi"]),
        latencyTargetMs: 1_200,
        qualityThreshold: 0.8,
        costClass: "balanced"
      })
    ]),
    failureBehavior: "safe_message"
  })
});

function firstNonBlank(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

export function resolveVoiceModelPolicy(options = {}) {
  const environment = options.environment ?? process.env;
  const requestedPolicyId = firstNonBlank(
    options.modelPolicyId,
    environment.AI_VOICE_MODEL_POLICY,
    DEFAULT_VOICE_MODEL_POLICY_ID
  );
  const policy = POLICY_REGISTRY[requestedPolicyId];
  if (!policy) throw new Error(`Unsupported voice model policy: ${requestedPolicyId}`);

  const policyCandidate = policy.candidates[0];
  const providerOverride = firstNonBlank(
    environment.AI_VOICE_MODEL_PROVIDER,
    environment.VAPI_MASTER_MODEL_PROVIDER
  );
  const modelOverride = firstNonBlank(
    environment.AI_VOICE_MODEL,
    environment.VAPI_MASTER_MODEL
  );
  const selectedCandidate = {
    ...policyCandidate,
    provider: providerOverride ?? policyCandidate.provider,
    model: modelOverride ?? policyCandidate.model
  };

  return {
    modelPolicyId: policy.modelPolicyId,
    modelPolicyVersion: policy.modelPolicyVersion,
    selectedCandidate,
    fallbackCandidates: policy.candidates.slice(1),
    failureBehavior: policy.failureBehavior,
    selectionSource: providerOverride || modelOverride ? "compatibility_override" : "policy"
  };
}
