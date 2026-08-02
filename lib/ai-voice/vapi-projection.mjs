// Vapi is a transport projection boundary, not the source of the canonical
// Worker, package, prompt, model-policy, or configuration version.
export function projectVoiceRuntimeToVapi(runtimeConfig) {
  if (runtimeConfig?.schema !== "caprilinks.voice_runtime") {
    throw new Error("A canonical CapriLinks voice runtime contract is required");
  }
  const candidate = runtimeConfig.modelPolicy?.selectedCandidate;
  if (!candidate?.transportCompatibility?.includes("vapi")) {
    throw new Error("The selected voice model candidate is not compatible with Vapi");
  }
  if (runtimeConfig.tools?.length) {
    throw new Error("Executable voice tools are disabled in Phase 1");
  }

  return {
    name: runtimeConfig.assistantName,
    firstMessage: runtimeConfig.firstMessage,
    model: {
      provider: candidate.provider,
      model: candidate.model,
      messages: [{ role: "system", content: runtimeConfig.systemPrompt }],
      tools: []
    },
    voice: {
      provider: runtimeConfig.speech.voice.provider,
      voiceId: runtimeConfig.speech.voice.voiceId
    },
    transcriber: {
      provider: runtimeConfig.speech.transcriber.provider,
      model: runtimeConfig.speech.transcriber.model,
      language: runtimeConfig.speech.transcriber.language
    }
  };
}
