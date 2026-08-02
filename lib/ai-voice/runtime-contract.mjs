import { AI_RECEPTIONIST_WORKER_ID } from "../workers/identity.mjs";

export const VOICE_RUNTIME_SCHEMA = "caprilinks.voice_runtime";
export const VOICE_RUNTIME_SCHEMA_VERSION = 1;
export const VOICE_RUNTIME_CONFIG_VERSION = "voice_runtime_2026_08_v1";

const ALLOWED_PACKAGES = new Set(["standard", "pro"]);

function firstNonBlank(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

// Temporary compatibility boundary for Vapi-specific speech settings. These
// values describe the transport projection; they do not select the reasoning
// policy or define CapriLinks' canonical configuration version.
export function resolveVoiceTransportCompatibility(environment = process.env) {
  return {
    voice: {
      provider: firstNonBlank(environment.VAPI_MASTER_VOICE_PROVIDER, "vapi"),
      voiceId: firstNonBlank(environment.VAPI_MASTER_VOICE_ID, "elliot")
    },
    transcriber: {
      provider: firstNonBlank(environment.VAPI_MASTER_TRANSCRIBER_PROVIDER, "deepgram"),
      model: firstNonBlank(environment.VAPI_MASTER_TRANSCRIBER_MODEL, "nova-3"),
      language: firstNonBlank(environment.VAPI_MASTER_TRANSCRIBER_LANGUAGE, "multi")
    },
    legacyTemplateVersion: firstNonBlank(environment.VAPI_MASTER_TEMPLATE_VERSION)
  };
}

export function createVoiceRuntimeContract(input) {
  if (!ALLOWED_PACKAGES.has(input.packageId)) {
    throw new Error(`Unsupported AI Receptionist package: ${input.packageId || "missing"}`);
  }
  if (input.workerId !== AI_RECEPTIONIST_WORKER_ID) {
    throw new Error(`Unsupported voice Worker: ${input.workerId || "missing"}`);
  }
  if (!input.modelPolicy?.modelPolicyId || !input.modelPolicy?.modelPolicyVersion) {
    throw new Error("A resolved, versioned voice model policy is required");
  }
  if (!input.systemPrompt || !input.firstMessage) {
    throw new Error("Voice runtime prompt and first message are required");
  }

  return {
    schema: VOICE_RUNTIME_SCHEMA,
    schemaVersion: VOICE_RUNTIME_SCHEMA_VERSION,
    configVersion: VOICE_RUNTIME_CONFIG_VERSION,
    completionLevel: "pilot-complete",
    workerId: input.workerId,
    packageId: input.packageId,
    profileRevisionId: input.profileRevisionId ?? null,
    assistantName: input.assistantName,
    firstMessage: input.firstMessage,
    systemPrompt: input.systemPrompt,
    effectiveCapabilities: [...new Set(input.effectiveCapabilities ?? [])].sort(),
    modelPolicy: input.modelPolicy,
    speech: input.speech,
    tools: [],
    compatibility: {
      legacyTemplateVersion: input.legacyTemplateVersion ?? null
    }
  };
}
