import type { BusinessProfileRevisionLike } from "../profile-shape.d.mts";
import type { ResolvedVoiceModelPolicy } from "./model-policy.mjs";
import type { VoiceRuntimeContract } from "./runtime-contract.mjs";

export type VoiceSpeechConfig = VoiceRuntimeContract["speech"];

export function computeVoiceRuntimeFingerprint(params: {
  profileRevisionId?: string | null;
  packageId?: string | null;
  subscriptionStatus?: string | null;
  effectiveCapabilities?: string[];
  transferDestination?: string | null;
  configVersion?: string | null;
  modelPolicyId?: string | null;
  modelPolicyVersion?: string | null;
  selectedProvider?: string | null;
  selectedModel?: string | null;
  modelSelectionSource?: string | null;
  providerOverrideSource?: string | null;
  modelOverrideSource?: string | null;
  legacyTemplateVersion?: string | null;
}): string;

export const computeAssistantConfigFingerprint: typeof computeVoiceRuntimeFingerprint;

export function compileVoiceRuntimeConfig(params: {
  revision: BusinessProfileRevisionLike;
  profileRevisionId?: string | null;
  packageId: "standard" | "pro";
  effectiveCapabilities: string[];
  modelPolicy: ResolvedVoiceModelPolicy;
  speech: VoiceSpeechConfig;
  legacyTemplateVersion?: string | null;
}): VoiceRuntimeContract;

export function compileFallbackVoiceRuntimeConfig(params: {
  modelPolicy: ResolvedVoiceModelPolicy;
  speech: VoiceSpeechConfig;
  packageId?: "standard" | "pro";
  legacyTemplateVersion?: string | null;
}): VoiceRuntimeContract;
