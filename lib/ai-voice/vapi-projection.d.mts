import type { VoiceRuntimeContract } from "./runtime-contract.mjs";

export type VapiAssistantProjection = {
  name: string;
  firstMessage: string;
  model: {
    provider: string;
    model: string;
    messages: Array<{ role: "system"; content: string }>;
    tools: [];
  };
  voice: { provider: string; voiceId: string };
  transcriber: { provider: string; model: string; language: string };
};

export function projectVoiceRuntimeToVapi(runtimeConfig: VoiceRuntimeContract): VapiAssistantProjection;
