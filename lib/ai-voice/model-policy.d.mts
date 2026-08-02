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
  selectionSource: "policy" | "compatibility_override";
};

export const DEFAULT_VOICE_MODEL_POLICY_ID: "receptionist_balanced";
export const DEFAULT_VOICE_MODEL_POLICY_VERSION: "2026_08_v1";

export function resolveVoiceModelPolicy(options?: {
  modelPolicyId?: string | null;
  environment?: Record<string, string | undefined>;
}): ResolvedVoiceModelPolicy;
