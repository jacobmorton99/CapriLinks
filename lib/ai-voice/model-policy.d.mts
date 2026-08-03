export type VoiceModelCandidate = {
  provider: string;
  model: string;
  transportCompatibility: readonly string[];
  latencyTargetMs: number;
  qualityThreshold: number;
  costClass: "low" | "balanced" | "premium";
};

export type ResolvedVoiceModelPolicy = {
  modelPolicyId: string;
  modelPolicyVersion: string;
  selectedCandidate: VoiceModelCandidate;
  fallbackCandidates: readonly VoiceModelCandidate[];
  failureBehavior: "safe_message" | "next_candidate" | "human_escalation";
  selectionSource:
    | "policy"
    | "ai_voice_compatibility_override"
    | "legacy_vapi_compatibility_override"
    | "mixed_compatibility_override";
  compatibilityEvidence: {
    providerSource: "ai_voice" | "legacy_vapi" | null;
    modelSource: "ai_voice" | "legacy_vapi" | null;
  };
};

export const DEFAULT_VOICE_MODEL_POLICY_ID: "receptionist_balanced";
export const DEFAULT_VOICE_MODEL_POLICY_VERSION: "2026_08_v1";

export function resolveVoiceModelPolicy(options?: {
  modelPolicyId?: string | null;
  environment?: Record<string, string | undefined>;
}): ResolvedVoiceModelPolicy;
