export type VoiceCapability =
  | "answer_call"
  | "take_message"
  | "capture_lead"
  | "notify_team"
  | "answer_faq"
  | "service_intake"
  | "qualify_lead"
  | "human_handoff"
  | "scheduling"
  | "crm_actions"
  | "workflow_actions"
  | "automated_followup";

export const VOICE_CAPABILITY_MATRIX: Record<string, VoiceCapability[]>;
export const MANDATORY_INTAKE_VOICE_CAPABILITIES: readonly VoiceCapability[];

export function getEffectiveVoiceCapabilities(params: {
  packageId?: string | null;
  subscriptionStatus?: string | null;
  entitlements?: Record<string, unknown> | null;
}): VoiceCapability[];

export function hasVoiceCapability(effectiveCapabilities: string[], capability: string): boolean;
