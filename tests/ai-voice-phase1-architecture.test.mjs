import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { compileVoiceRuntimeConfig } from "../lib/ai-voice/config-compiler.mjs";
import { resolveVoiceModelPolicy } from "../lib/ai-voice/model-policy.mjs";
import {
  resolveVoiceTransportCompatibility,
  VOICE_RUNTIME_CONFIG_VERSION
} from "../lib/ai-voice/runtime-contract.mjs";
import { projectVoiceRuntimeToVapi } from "../lib/ai-voice/vapi-projection.mjs";
import { AI_RECEPTIONIST_WORKER_ID } from "../lib/workers/identity.mjs";

const root = process.cwd();
const revision = {
  businessIdentity: { businessName: "North Star Plumbing" },
  greeting: "Thanks for calling North Star Plumbing.",
  hours: [],
  services: [],
  serviceAreas: [],
  faqs: [],
  policies: [],
  communicationRules: [],
  escalationRules: [],
  leadQualificationRules: []
};
const baselineCapabilities = [
  "answer_call",
  "take_message",
  "capture_lead",
  "notify_team"
];

function buildRuntime(packageId = "standard", environment = {}) {
  const compatibility = resolveVoiceTransportCompatibility(environment);
  return compileVoiceRuntimeConfig({
    revision,
    profileRevisionId: "revision-1",
    packageId,
    effectiveCapabilities: baselineCapabilities,
    modelPolicy: resolveVoiceModelPolicy({ environment }),
    speech: { voice: compatibility.voice, transcriber: compatibility.transcriber },
    legacyTemplateVersion: compatibility.legacyTemplateVersion
  });
}

test("the current package resolver is the only billing-plan-to-package map used by voice", async () => {
  const [resolver, capabilities, compiler, inbound] = await Promise.all([
    readFile(path.join(root, "lib", "package-identity.ts"), "utf8"),
    readFile(path.join(root, "lib", "ai-voice", "capabilities.mjs"), "utf8"),
    readFile(path.join(root, "lib", "ai-voice", "config-compiler.mjs"), "utf8"),
    readFile(path.join(root, "lib", "ai-voice", "inbound-call.ts"), "utf8")
  ]);

  assert.match(resolver, /communication_hub_monthly: null/);
  assert.match(resolver, /ai_front_desk_monthly: "standard"/);
  assert.match(resolver, /ai_business_operations_monthly: "pro"/);
  assert.match(inbound, /planSlugFromCode\(planCode\)/);
  assert.doesNotMatch(capabilities + compiler, /communication_hub_monthly|ai_front_desk_monthly|ai_business_operations_monthly/);
});

test("the canonical AI Receptionist runtime identity is package-independent and legacy Role Lab identity remains isolated", async () => {
  assert.equal(AI_RECEPTIONIST_WORKER_ID, "ai_receptionist");
  const standard = buildRuntime("standard");
  const pro = buildRuntime("pro");
  assert.equal(standard.workerId, "ai_receptionist");
  assert.equal(pro.workerId, "ai_receptionist");
  assert.equal(standard.packageId, "standard");
  assert.equal(pro.packageId, "pro");

  const [registry, inbound] = await Promise.all([
    readFile(path.join(root, "lib", "workers", "registry.ts"), "utf8"),
    readFile(path.join(root, "lib", "ai-voice", "inbound-call.ts"), "utf8")
  ]);
  assert.match(registry, /standard\.call_intake_specialist/);
  assert.match(registry, /pro\.ai_receptionist/);
  assert.doesNotMatch(registry, /workerId:/);
  assert.match(inbound, /resolution\.role_lab_run_id \? \{\} : \{ role_id: AI_RECEPTIONIST_WORKER_ID \}/);
});

test("CapriLinks owns the runtime version independently of legacy Vapi metadata", () => {
  const first = buildRuntime("standard", { VAPI_MASTER_TEMPLATE_VERSION: "external-assistant-a" });
  const second = buildRuntime("standard", { VAPI_MASTER_TEMPLATE_VERSION: "external-assistant-b" });
  const removed = buildRuntime("standard", {});
  assert.equal(first.configVersion, VOICE_RUNTIME_CONFIG_VERSION);
  assert.equal(second.configVersion, VOICE_RUNTIME_CONFIG_VERSION);
  assert.equal(removed.configVersion, VOICE_RUNTIME_CONFIG_VERSION);
  assert.equal(first.configVersion, "voice_runtime_2026_08_v1");
  assert.notEqual(first.compatibility.legacyTemplateVersion, second.compatibility.legacyTemplateVersion);
  assert.equal(removed.compatibility.legacyTemplateVersion, null);
});

test("model policy is primary; modern and legacy provider/model variables are compatibility overrides", () => {
  const policy = resolveVoiceModelPolicy({ environment: {} });
  assert.equal(policy.modelPolicyId, "receptionist_balanced");
  assert.equal(policy.modelPolicyVersion, "2026_08_v1");
  assert.equal(policy.selectionSource, "policy");
  assert.deepEqual(policy.compatibilityEvidence, { providerSource: null, modelSource: null });
  assert.deepEqual(policy.fallbackCandidates, []);
  assert.equal(policy.failureBehavior, "safe_message");

  const modern = resolveVoiceModelPolicy({ environment: {
    AI_VOICE_MODEL_PROVIDER: "modern-provider",
    AI_VOICE_MODEL: "modern-model",
    VAPI_MASTER_MODEL_PROVIDER: "legacy-provider",
    VAPI_MASTER_MODEL: "legacy-model"
  } });
  assert.equal(modern.selectedCandidate.provider, "modern-provider");
  assert.equal(modern.selectedCandidate.model, "modern-model");
  assert.equal(modern.selectionSource, "ai_voice_compatibility_override");
  assert.deepEqual(modern.compatibilityEvidence, { providerSource: "ai_voice", modelSource: "ai_voice" });
  assert.equal(modern.modelPolicyId, policy.modelPolicyId);
  assert.equal(modern.modelPolicyVersion, policy.modelPolicyVersion);

  const legacy = resolveVoiceModelPolicy({ environment: {
    VAPI_MASTER_MODEL_PROVIDER: "legacy-provider",
    VAPI_MASTER_MODEL: "legacy-model"
  } });
  assert.equal(legacy.selectedCandidate.provider, "legacy-provider");
  assert.equal(legacy.selectedCandidate.model, "legacy-model");
  assert.equal(legacy.selectionSource, "legacy_vapi_compatibility_override");
  assert.deepEqual(legacy.compatibilityEvidence, { providerSource: "legacy_vapi", modelSource: "legacy_vapi" });
  assert.equal(legacy.modelPolicyId, policy.modelPolicyId);
  assert.equal(legacy.modelPolicyVersion, policy.modelPolicyVersion);
  assert.throws(
    () => resolveVoiceModelPolicy({ modelPolicyId: "unknown-policy", environment: {} }),
    /Unsupported voice model policy/
  );
});

test("Vapi receives only a transport projection and no executable tools", () => {
  const runtime = buildRuntime("standard");
  const projection = projectVoiceRuntimeToVapi(runtime);
  assert.equal(runtime.schema, "caprilinks.voice_runtime");
  assert.equal(runtime.completionLevel, "pilot-complete");
  assert.deepEqual(runtime.tools, []);
  assert.deepEqual(projection.model.tools, []);
  assert.equal(projection.model.model, runtime.modelPolicy.selectedCandidate.model);
  assert.equal("workerId" in projection, false);
  assert.equal("packageId" in projection, false);
  assert.equal("configVersion" in projection, false);
});

test("projection rejects noncanonical input and any attempted executable tool", () => {
  assert.throws(() => projectVoiceRuntimeToVapi({}), /canonical CapriLinks voice runtime contract/);
  const runtime = buildRuntime("standard");
  assert.throws(
    () => projectVoiceRuntimeToVapi({ ...runtime, tools: [{ name: "transfer" }] }),
    /Executable voice tools are disabled/
  );
});
