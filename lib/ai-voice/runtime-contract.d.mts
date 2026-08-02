import type { ResolvedVoiceModelPolicy } from "./model-policy.mjs";

export type VoiceRuntimeContract = {
  schema: "caprilinks.voice_runtime";
  schemaVersion: 1;
  configVersion: "voice_runtime_2026_08_v1";
  completionLevel: "pilot-complete";
  workerId: "ai_receptionist";
  packageId: "standard" | "pro";
  profileRevisionId: string | null;
  assistantName: string;
  firstMessage: string;
  systemPrompt: string;
  effectiveCapabilities: string[];
  modelPolicy: ResolvedVoiceModelPolicy;
  speech: {
    voice: { provider: string; voiceId: string };
    transcriber: { provider: string; model: string; language: string };
  };
  tools: [];
  compatibility: { legacyTemplateVersion: string | null };
};

export const VOICE_RUNTIME_SCHEMA: "caprilinks.voice_runtime";
export const VOICE_RUNTIME_SCHEMA_VERSION: 1;
export const VOICE_RUNTIME_CONFIG_VERSION: "voice_runtime_2026_08_v1";

export function resolveVoiceTransportCompatibility(environment?: Record<string, string | undefined>): {
  voice: { provider: string; voiceId: string };
  transcriber: { provider: string; model: string; language: string };
  legacyTemplateVersion: string | null;
};

export function createVoiceRuntimeContract(input: Omit<VoiceRuntimeContract,
  "schema" | "schemaVersion" | "configVersion" | "completionLevel" | "tools" | "compatibility"
> & { legacyTemplateVersion?: string | null }): VoiceRuntimeContract;
