import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  getEffectiveVoiceCapabilities,
  hasVoiceCapability,
  MANDATORY_INTAKE_VOICE_CAPABILITIES,
  VOICE_CAPABILITY_MATRIX
} from "../lib/ai-voice/capabilities.mjs";
import { computeVapiSignature, verifyVapiSignature, isVapiTimestampFresh } from "../lib/communications/providers/vapi-signature.mjs";
import { computeVoiceRuntimeFingerprint, compileVoiceRuntimeConfig } from "../lib/ai-voice/config-compiler.mjs";
import { resolveVoiceModelPolicy } from "../lib/ai-voice/model-policy.mjs";
import { resolveVoiceTransportCompatibility } from "../lib/ai-voice/runtime-contract.mjs";
import { projectVoiceRuntimeToVapi } from "../lib/ai-voice/vapi-projection.mjs";
import { extractMessageType, extractAssistantRequestFields } from "../lib/ai-voice/parse-webhook.mjs";

const root = process.cwd();
async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

function compileVapiAssistantConfig({ revision, packageId, effectiveCapabilities, masterTemplate }) {
  const compatibility = resolveVoiceTransportCompatibility({
    VAPI_MASTER_VOICE_PROVIDER: masterTemplate?.voiceProvider,
    VAPI_MASTER_VOICE_ID: masterTemplate?.voiceId,
    VAPI_MASTER_TRANSCRIBER_PROVIDER: masterTemplate?.transcriberProvider,
    VAPI_MASTER_TRANSCRIBER_MODEL: masterTemplate?.transcriberModel,
    VAPI_MASTER_TRANSCRIBER_LANGUAGE: masterTemplate?.transcriberLanguage,
    VAPI_MASTER_TEMPLATE_VERSION: masterTemplate?.templateVersion
  });
  const modelPolicy = resolveVoiceModelPolicy({ environment: {
    AI_VOICE_MODEL_PROVIDER: masterTemplate?.modelProvider,
    AI_VOICE_MODEL: masterTemplate?.model
  } });
  return projectVoiceRuntimeToVapi(compileVoiceRuntimeConfig({
    revision,
    packageId,
    effectiveCapabilities,
    modelPolicy,
    speech: { voice: compatibility.voice, transcriber: compatibility.transcriber },
    legacyTemplateVersion: compatibility.legacyTemplateVersion
  }));
}

const computeAssistantConfigFingerprint = computeVoiceRuntimeFingerprint;

// ─── CAPABILITY RESOLVER: PLAN GATING ─────────────────────────────────────────────

test("current Standard grants governed AI Receptionist capabilities without advanced Pro actions", () => {
  const caps = getEffectiveVoiceCapabilities({ packageId: "standard", subscriptionStatus: "active" });
  for (const capability of [...MANDATORY_INTAKE_VOICE_CAPABILITIES, "answer_faq", "service_intake", "qualify_lead", "human_handoff"]) {
    assert.equal(caps.includes(capability), true, `Standard should include ${capability}`);
  }
  assert.equal(hasVoiceCapability(caps, "scheduling"), false);
  assert.equal(hasVoiceCapability(caps, "crm_actions"), false);
});

test("current Standard contains the complete baseline Receptionist capability set", () => {
  const caps = getEffectiveVoiceCapabilities({ packageId: "standard", subscriptionStatus: "active" });
  for (const standardCap of VOICE_CAPABILITY_MATRIX.standard) {
    assert.ok(caps.includes(standardCap), `Standard should include ${standardCap}`);
  }
  assert.equal(hasVoiceCapability(caps, "human_handoff"), true);
  assert.equal(hasVoiceCapability(caps, "scheduling"), false);
  assert.equal(hasVoiceCapability(caps, "crm_actions"), false);
});

test("current Pro includes every Standard capability plus bounded advanced capabilities", () => {
  const caps = getEffectiveVoiceCapabilities({ packageId: "pro", subscriptionStatus: "active" });
  for (const proCap of VOICE_CAPABILITY_MATRIX.standard) {
    assert.ok(caps.includes(proCap), `Pro should include Standard capability ${proCap}`);
  }
  for (const cap of ["scheduling", "crm_actions", "workflow_actions", "automated_followup"]) {
    assert.equal(hasVoiceCapability(caps, cap), true, `Pro should include ${cap}`);
  }
});

test("a caller claiming a higher package never unlocks capabilities — only resolved package/subscription/entitlements decide", () => {
  // The resolver has no parameter for "what the caller/LLM said" at all —
  // this test documents that invariant by construction: passing an
  // unrecognized/attacker-supplied plan string grants nothing.
  const caps = getEffectiveVoiceCapabilities({ packageId: "attacker_claims_pro_plus", subscriptionStatus: "active" });
  assert.deepEqual(caps, []);
});

test("past_due retains voice during the grace period, while suspended or terminal states grant nothing", () => {
  assert.deepEqual(
    getEffectiveVoiceCapabilities({
      packageId: "standard",
      subscriptionStatus: "past_due"
    }),
    getEffectiveVoiceCapabilities({
      packageId: "standard",
      subscriptionStatus: "active"
    })
  );

  for (const status of ["cancelled", "paused", "expired", undefined, null]) {
    const caps = getEffectiveVoiceCapabilities({ packageId: "pro", subscriptionStatus: status });
    assert.deepEqual(caps, [], `status ${status} should grant nothing`);
  }
});

test("an unrecognized package grants zero capabilities — fails closed, never 'everything'", () => {
  const caps = getEffectiveVoiceCapabilities({ packageId: "some_future_plan", subscriptionStatus: "active" });
  assert.deepEqual(caps, []);
});

test("entitlement overrides are removal-only and cannot promote a lower package", () => {
  const withExtra = getEffectiveVoiceCapabilities({
    packageId: "standard",
    subscriptionStatus: "active",
    entitlements: { voice_capability_overrides: { scheduling: true } }
  });
  assert.equal(hasVoiceCapability(withExtra, "scheduling"), false);

  const withRemoval = getEffectiveVoiceCapabilities({
    packageId: "pro",
    subscriptionStatus: "active",
    entitlements: { voice_capability_overrides: { scheduling: false } }
  });
  assert.equal(hasVoiceCapability(withRemoval, "scheduling"), false);
  assert.equal(hasVoiceCapability(withRemoval, "crm_actions"), true);
});

test("resolved Standard and Pro packages use their bounded capability matrices", () => {
  assert.deepEqual(
    getEffectiveVoiceCapabilities({ packageId: "standard", subscriptionStatus: "active" }),
    VOICE_CAPABILITY_MATRIX.standard.slice().sort()
  );
  assert.deepEqual(
    getEffectiveVoiceCapabilities({ packageId: "pro", subscriptionStatus: "active" }),
    VOICE_CAPABILITY_MATRIX.pro.slice().sort()
  );
});

// ─── VAPI SIGNATURE VERIFICATION ───────────────────────────────────────────────────

// Settings confirmed 2026-07-10 directly from the Vapi dashboard credential:
// SHA256, signed payload "{timestamp}.{rawBody}", hex encoding, plain-text
// secret, no prefix, timestamp required. See vapi-signature.mjs's header
// comment for the full list.

// 1. A valid {timestamp}.{rawBody} signature passes.
test("verifyVapiSignature accepts a correctly computed {timestamp}.{rawBody} signature", () => {
  const secret = "test-secret";
  const timestamp = String(Date.now());
  const body = JSON.stringify({ message: { type: "assistant-request" } });
  const signature = computeVapiSignature(secret, timestamp, body);
  assert.equal(verifyVapiSignature(secret, timestamp, body, signature), true);
});

// 2. A body-only signature (the old, incorrect construction) fails.
test("verifyVapiSignature rejects a signature computed over the body alone, without the timestamp folded in", () => {
  const secret = "test-secret";
  const timestamp = String(Date.now());
  const body = JSON.stringify({ message: { type: "assistant-request" } });
  const bodyOnlySignature = createHmac("sha256", secret).update(body, "utf8").digest("hex");
  assert.equal(verifyVapiSignature(secret, timestamp, body, bodyOnlySignature), false);
});

// 3. A missing timestamp fails.
test("verifyVapiSignature rejects a missing timestamp", () => {
  const secret = "test-secret";
  const body = "{}";
  const signature = computeVapiSignature(secret, "", body);
  assert.equal(verifyVapiSignature(secret, null, body, signature), false);
  assert.equal(verifyVapiSignature(secret, undefined, body, signature), false);
  assert.equal(verifyVapiSignature(secret, "", body, signature), false);
});

// 4. An expired timestamp fails (isVapiTimestampFresh is the replay-window
// check — verifyVapiSignature and isVapiTimestampFresh are both required,
// enforced together at the route level).
test("isVapiTimestampFresh rejects a timestamp outside the 5-minute replay window", () => {
  const now = 1_000_000_000;
  assert.equal(isVapiTimestampFresh(String(now - 60_000), { now }), true, "1 minute old should still be fresh");
  assert.equal(isVapiTimestampFresh(String(now - 5 * 60 * 1000 - 1), { now }), false, "just past 5 minutes should be stale");
});

test("isVapiTimestampFresh's default tolerance is exactly 5 minutes", () => {
  const now = 1_000_000_000;
  assert.equal(isVapiTimestampFresh(String(now - 5 * 60 * 1000), { now }), true);
  assert.equal(isVapiTimestampFresh(String(now - 5 * 60 * 1000 - 1000), { now }), false);
});

test("isVapiTimestampFresh rejects a missing or unparseable timestamp (fails closed)", () => {
  assert.equal(isVapiTimestampFresh(null), false);
  assert.equal(isVapiTimestampFresh(undefined), false);
  assert.equal(isVapiTimestampFresh("not-a-number"), false);
});

// 5. Requests using the old x-vapi-signature/x-vapi-timestamp headers fail —
// verified structurally: the route no longer reads those header names at
// all, so Vapi (or an attacker) sending them is equivalent to sending
// nothing, which the missing-timestamp/missing-signature checks already
// reject. See the route source-inspection tests below for the header-name
// assertion; this test covers the underlying function-level behavior for
// "no recognized signature/timestamp were supplied."
test("verifyVapiSignature treats an absent signature the same as one under an unrecognized header (both are simply not present)", () => {
  const secret = "test-secret";
  const timestamp = String(Date.now());
  const body = "{}";
  assert.equal(verifyVapiSignature(secret, timestamp, body, null), false);
  assert.equal(verifyVapiSignature(secret, timestamp, body, undefined), false);
});

// 6. A modified body fails.
test("verifyVapiSignature rejects a modified body", () => {
  const secret = "test-secret";
  const timestamp = String(Date.now());
  const body = JSON.stringify({ message: { type: "assistant-request" } });
  const signature = computeVapiSignature(secret, timestamp, body);
  assert.equal(verifyVapiSignature(secret, timestamp, body + "tampered", signature), false);
});

// 7. A wrong secret fails.
test("verifyVapiSignature rejects a signature computed with the wrong secret", () => {
  const timestamp = String(Date.now());
  const body = JSON.stringify({ message: { type: "assistant-request" } });
  const signature = computeVapiSignature("wrong-secret", timestamp, body);
  assert.equal(verifyVapiSignature("test-secret", timestamp, body, signature), false);
});

test("verifyVapiSignature rejects a missing secret", () => {
  const timestamp = String(Date.now());
  const body = "{}";
  assert.equal(verifyVapiSignature("", timestamp, body, "somesig"), false);
});

// ─── ASSISTANT CONFIG COMPILER: FINGERPRINT INVALIDATION ─────────────────────────

const baseFingerprintInput = {
  profileRevisionId: "rev-1",
  packageId: "standard",
  subscriptionStatus: "active",
  effectiveCapabilities: ["answer_call", "human_handoff"],
  transferDestination: "+15551234567",
  legacyTemplateVersion: "template-v1"
};

test("computeAssistantConfigFingerprint is stable for identical inputs", () => {
  const a = computeAssistantConfigFingerprint(baseFingerprintInput);
  const b = computeAssistantConfigFingerprint({ ...baseFingerprintInput });
  assert.equal(a, b);
});

test("computeAssistantConfigFingerprint is order-independent for the capabilities list", () => {
  const a = computeAssistantConfigFingerprint({ ...baseFingerprintInput, effectiveCapabilities: ["answer_call", "human_handoff"] });
  const b = computeAssistantConfigFingerprint({ ...baseFingerprintInput, effectiveCapabilities: ["human_handoff", "answer_call"] });
  assert.equal(a, b);
});

test("computeAssistantConfigFingerprint changes when any dependency changes — profile, package, capabilities, transfer, or legacy compatibility", () => {
  const base = computeAssistantConfigFingerprint(baseFingerprintInput);
  assert.notEqual(computeAssistantConfigFingerprint({ ...baseFingerprintInput, profileRevisionId: "rev-2" }), base, "profile revision change must invalidate");
  assert.notEqual(computeAssistantConfigFingerprint({ ...baseFingerprintInput, packageId: "pro" }), base, "package change must invalidate");
  assert.notEqual(computeAssistantConfigFingerprint({ ...baseFingerprintInput, effectiveCapabilities: ["answer_call"] }), base, "capability change must invalidate");
  assert.notEqual(computeAssistantConfigFingerprint({ ...baseFingerprintInput, transferDestination: "+15559999999" }), base, "transfer destination change must invalidate");
  assert.notEqual(computeAssistantConfigFingerprint({ ...baseFingerprintInput, modelSelectionSource: "legacy_vapi_compatibility_override", providerOverrideSource: "legacy_vapi", modelOverrideSource: "legacy_vapi" }), base, "model compatibility evidence change must invalidate");
  assert.notEqual(computeAssistantConfigFingerprint({ ...baseFingerprintInput, legacyTemplateVersion: "template-v2" }), base, "legacy compatibility version change must invalidate");
});

// ─── ASSISTANT CONFIG COMPILER: TRANSIENT CONFIG SHAPE ────────────────────────────

const masterTemplate = {
  modelProvider: "openai",
  model: "gpt-4.1-mini",
  voiceProvider: "vapi",
  voiceId: "elliot",
  transcriberProvider: "deepgram",
  transcriberModel: "nova-3",
  transcriberLanguage: "multi",
  templateVersion: "test-template-v1"
};
const baselineIntakeCapabilities = ["answer_call", "take_message", "capture_lead", "notify_team"];

const sampleRevision = {
  businessIdentity: { businessName: "Acme Plumbing" },
  greeting: "Thanks for calling Acme Plumbing!",
  hours: [{ day: "Monday", value: "8am-5pm" }],
  services: [{ name: "Drain cleaning" }],
  serviceAreas: [{ name: "Metro area" }],
  faqs: [{ question: "Do you offer financing?", answer: "Yes" }],
  policies: [],
  communicationRules: [],
  escalationRules: ["Escalate active flooding immediately"],
  leadQualificationRules: []
};

test("the Vapi projection uses resolved policy and transport compatibility values", () => {
  const config = compileVapiAssistantConfig({ revision: sampleRevision, packageId: "standard", effectiveCapabilities: baselineIntakeCapabilities, masterTemplate });
  assert.equal(config.model.provider, "openai");
  assert.equal(config.model.model, "gpt-4.1-mini");
  assert.equal(config.voice.provider, "vapi");
  assert.equal(config.voice.voiceId, "elliot");
  assert.equal(config.transcriber.provider, "deepgram");
  assert.equal(config.transcriber.model, "nova-3");
  assert.equal(config.transcriber.language, "multi");
});

test("the projected firstMessage uses the approved profile's business-specific greeting", () => {
  const config = compileVapiAssistantConfig({ revision: sampleRevision, packageId: "standard", effectiveCapabilities: baselineIntakeCapabilities, masterTemplate });
  assert.equal(config.firstMessage, "Thanks for calling Acme Plumbing!");
});

test("the compiled runtime falls back to a business-name greeting when none is set", () => {
  const config = compileVapiAssistantConfig({ revision: { ...sampleRevision, greeting: "" }, packageId: "standard", effectiveCapabilities: baselineIntakeCapabilities, masterTemplate });
  assert.match(config.firstMessage, /Acme Plumbing/);
});

test("the projected system prompt embeds approved profile hours, services, and escalation rules", () => {
  const config = compileVapiAssistantConfig({
    revision: sampleRevision,
    packageId: "standard",
    effectiveCapabilities: [...baselineIntakeCapabilities, "answer_faq", "service_intake", "qualify_lead"],
    transferDestination: null,
    masterTemplate
  });
  const prompt = config.model.messages[0].content;
  assert.match(prompt, /Monday: 8am-5pm/);
  assert.match(prompt, /Drain cleaning/);
  assert.match(prompt, /Escalate active flooding immediately/);
});

test("the compiled system prompt always includes the hard DIY-safety-instruction rule", () => {
  const config = compileVapiAssistantConfig({ revision: sampleRevision, packageId: "standard", effectiveCapabilities: baselineIntakeCapabilities, masterTemplate });
  assert.match(config.model.messages[0].content, /[Nn]ever invent do-it-yourself safety instructions/);
});

test("the compiler refuses to answer when a mandatory intake capability is removed", () => {
  for (const removed of baselineIntakeCapabilities) {
    assert.throws(
      () => compileVapiAssistantConfig({
        revision: sampleRevision,
        packageId: "standard",
        effectiveCapabilities: baselineIntakeCapabilities.filter((capability) => capability !== removed),
        masterTemplate
      }),
      new RegExp(`mandatory intake capabilities are missing:.*${removed}`)
    );
  }
});

test("Standard compiles the package-independent AI Receptionist and filters injected Pro capabilities", () => {
  const config = compileVapiAssistantConfig({
    revision: sampleRevision,
    packageId: "standard",
    effectiveCapabilities: [
      "answer_call",
      "take_message",
      "capture_lead",
      "notify_team",
      "answer_faq",
      "service_intake",
      "qualify_lead",
      "human_handoff",
      "scheduling",
      "crm_actions"
    ],
    transferDestination: "+15551234567",
    masterTemplate
  });
  const prompt = config.model.messages[0].content;

  assert.match(config.name, /AI Receptionist$/);
  assert.match(prompt, /one caller-facing assistant for live inbound calls/);
  assert.match(prompt, /Do you offer financing/);
  assert.doesNotMatch(prompt, /collect preferred appointment dates and times/);
  assert.match(prompt, /No external action tools are connected/);
  assert.deepEqual(config.model.tools, []);
});

test("Standard compiles as the one pilot AI Receptionist using approved content, without executable action tools", () => {
  const config = compileVapiAssistantConfig({
    revision: { ...sampleRevision, leadQualificationRules: ["Ask whether service is needed today"] },
    packageId: "standard",
    effectiveCapabilities: [
      "answer_call",
      "take_message",
      "capture_lead",
      "notify_team",
      "answer_faq",
      "service_intake",
      "qualify_lead",
      "human_handoff"
    ],
    transferDestination: "+15551234567",
    masterTemplate
  });
  const prompt = config.model.messages[0].content;

  assert.match(config.name, /AI Receptionist$/);
  assert.match(prompt, /one caller-facing assistant for live inbound calls/);
  assert.match(prompt, /Monday: 8am-5pm/);
  assert.match(prompt, /Drain cleaning/);
  assert.match(prompt, /Do you offer financing/);
  assert.match(prompt, /Ask whether service is needed today/);
  assert.match(prompt, /No external action tools are connected/);
  assert.doesNotMatch(prompt, /use the human_handoff tool/);
  assert.deepEqual(config.model.tools, []);
});

test("Pro scheduling intake guidance remains gated by both package and effective entitlement", () => {
  const proPlusWithScheduling = compileVapiAssistantConfig({
    revision: sampleRevision,
    packageId: "pro",
    effectiveCapabilities: [...baselineIntakeCapabilities, "scheduling"],
    masterTemplate
  });
  const proPlusWithoutScheduling = compileVapiAssistantConfig({
    revision: sampleRevision,
    packageId: "pro",
    effectiveCapabilities: baselineIntakeCapabilities,
    masterTemplate
  });
  const proWithInjectedScheduling = compileVapiAssistantConfig({
    revision: sampleRevision,
    packageId: "standard",
    effectiveCapabilities: [...baselineIntakeCapabilities, "scheduling"],
    masterTemplate
  });

  assert.match(proPlusWithScheduling.model.messages[0].content, /collect preferred appointment dates and times/);
  assert.doesNotMatch(proPlusWithoutScheduling.model.messages[0].content, /collect preferred appointment dates and times/);
  assert.doesNotMatch(proWithInjectedScheduling.model.messages[0].content, /collect preferred appointment dates and times/);
  assert.deepEqual(proPlusWithScheduling.model.tools, []);
});

test("the compiler rejects an unknown package instead of guessing a voice experience", () => {
  assert.throws(
    () => compileVapiAssistantConfig({ revision: sampleRevision, packageId: "attacker_claims_pro", effectiveCapabilities: ["answer_call"], masterTemplate }),
    /Unsupported AI Receptionist package/
  );
});

test("the inbound handler resolves the server plan once and passes package identity into the canonical compiler", async () => {
  const src = await readSource("lib", "ai-voice", "inbound-call.ts");
  assert.match(src, /const planCode = resolution\.subscription_plan_code;/);
  assert.match(src, /const packageId = planSlugFromCode\(planCode\);/);
  assert.match(src, /compileVoiceRuntimeConfig\(\{/);
  assert.match(src, /packageId,/);
});

// ─── WEBHOOK PAYLOAD PARSING (defensive multi-path, per the verify-live TODO) ────

test("extractMessageType reads message.type from the standard Vapi envelope", () => {
  assert.equal(extractMessageType({ message: { type: "assistant-request" } }), "assistant-request");
});

test("extractMessageType returns null for a body with no message/type", () => {
  assert.equal(extractMessageType({}), null);
  assert.equal(extractMessageType(null), null);
  assert.equal(extractMessageType("not an object"), null);
});

test("extractAssistantRequestFields resolves call id, numbers, and phone number id from the primary expected shape", () => {
  const body = {
    message: {
      type: "assistant-request",
      call: { id: "call-123", customer: { number: "+15551112222" } },
      phoneNumber: { id: "phone-abc", number: "+15559998888" }
    }
  };
  const fields = extractAssistantRequestFields(body);
  assert.deepEqual(fields, { callId: "call-123", toNumber: "+15559998888", fromNumber: "+15551112222", phoneNumberId: "phone-abc" });
});

test("extractAssistantRequestFields falls back to call.phoneNumber/call.from when the top-level phoneNumber/customer aren't present", () => {
  const body = {
    message: {
      type: "assistant-request",
      call: { id: "call-456", from: "+15550001111", phoneNumber: { id: "phone-xyz", number: "+15557776666" } }
    }
  };
  const fields = extractAssistantRequestFields(body);
  assert.equal(fields.callId, "call-456");
  assert.equal(fields.toNumber, "+15557776666");
  assert.equal(fields.fromNumber, "+15550001111");
});

test("extractAssistantRequestFields returns null (never throws) when required fields are missing", () => {
  assert.equal(extractAssistantRequestFields({ message: { type: "assistant-request", call: {} } }), null);
  assert.equal(extractAssistantRequestFields({}), null);
  assert.equal(extractAssistantRequestFields(null), null);
  assert.equal(extractAssistantRequestFields("garbage"), null);
  assert.equal(extractAssistantRequestFields(42), null);
});

// ─── SOURCE-INSPECTED: inbound-call.ts, route.ts (server-only, Next-coupled) ─────

test("handleVapiAssistantRequest wraps everything in try/catch and never rethrows", async () => {
  const src = await readSource("lib", "ai-voice", "inbound-call.ts");
  assert.match(src, /export async function handleVapiAssistantRequest/);
  assert.match(src, /try \{/);
  assert.match(src, /\} catch \(error\) \{/);
  assert.match(src, /kind: "fallback"/);
});

test("routing, entitlement, and required-config failures fail closed instead of receiving the live fallback assistant", async () => {
  const [handler, migration] = await Promise.all([
    readSource("lib", "ai-voice", "inbound-call.ts"),
    readSource("supabase", "migrations", "202607100002_ai_voice_pilot_foundation.sql")
  ]);

  assert.match(migration, /'reason', 'endpoint_not_found'/);
  assert.match(migration, /'reason', 'not_entitled'/);
  assert.match(handler, /if \(!resolution\.resolved\) return \{ kind: "unavailable", reason: resolution\.reason \?\? "unresolved" \};/);
  for (const reason of [
    "no_approved_profile",
    "missing_plan_code",
    "unsupported_package",
    "no_voice_capabilities",
    "mandatory_intake_capability_missing",
    "assistant_config_invalid"
  ]) {
    assert.match(handler, new RegExp(`kind: "unavailable", reason: "${reason}"`));
  }
  assert.match(handler, /MANDATORY_INTAKE_VOICE_CAPABILITIES\.every/);
  assert.match(handler, /catch \{\s*return \{ kind: "unavailable", reason: "assistant_config_invalid" \};\s*\}/);
  assert.ok(
    handler.indexOf("mandatory_intake_capability_missing") < handler.indexOf("protectedBoundaryResolved = true"),
    "mandatory intake must be proven before the transient fallback boundary opens"
  );
  assert.doesNotMatch(handler, /if \(!resolution\.resolved\) return \{ kind: "fallback"/);
});

test("pre-authorization unknown failures fail closed while post-authorization failures may use the minimal fallback", async () => {
  const handler = await readSource("lib", "ai-voice", "inbound-call.ts");
  assert.match(handler, /let protectedBoundaryResolved = false/);
  assert.match(handler, /if \(error\) return \{ kind: "unavailable", reason: `rpc_error:/);
  assert.match(handler, /protectedBoundaryResolved = true/);
  assert.match(handler, /revisionError \|\| !revisionRow\) return \{ kind: "fallback", reason: "profile_fetch_failed" \}/);
  assert.match(handler, /return protectedBoundaryResolved \? \{ kind: "fallback", reason \} : \{ kind: "unavailable", reason \}/);
});

test("CapriLinks owns runtime and policy versions independently of any saved Vapi assistant UUID", async () => {
  const [runtime, policy, inbound] = await Promise.all([
    readSource("lib", "ai-voice", "runtime-contract.mjs"),
    readSource("lib", "ai-voice", "model-policy.mjs"),
    readSource("lib", "ai-voice", "inbound-call.ts")
  ]);
  assert.match(runtime, /voice_runtime_2026_08_v1/);
  assert.match(policy, /receptionist_balanced/);
  assert.match(policy, /2026_08_v1/);
  assert.doesNotMatch(runtime + policy + inbound, /saved Vapi assistant|VAPI_MASTER_TEMPLATE_VERSION\s*\|\|/i);
});

test("fallback assistant never claims business-specific knowledge — apology and message-taking only", async () => {
  const src = await readSource("lib", "ai-voice", "config-compiler.mjs");
  const fallbackBlock = src.slice(src.indexOf("export function compileFallbackVoiceRuntimeConfig"));
  assert.match(fallbackBlock, /technical issue/);
  assert.match(fallbackBlock, /call.*back/i);
  // The instruction explicitly forbids guessing at hours/pricing — that's
  // the opposite of claiming knowledge, so assert the prohibition is there
  // rather than asserting the words never appear at all.
  assert.match(fallbackBlock, /[Nn]ever guess at business details, hours, pricing, or availability/);
});

test("processVapiCallEvent never rethrows to the webhook caller", async () => {
  const src = await readSource("lib", "ai-voice", "inbound-call.ts");
  const startIdx = src.indexOf("export async function processVapiCallEvent");
  const block = src.slice(startIdx);
  assert.match(block, /try \{/);
  assert.match(block, /\} catch \{/);
});

test("assistant-request route is gated behind an explicit feature flag before doing anything else", async () => {
  const src = await readSource("app", "api", "webhooks", "communications", "vapi", "assistant-request", "route.ts");
  const lines = src.split("\n");
  const flagIdx = lines.findIndex((line) => line.includes("VAPI_VOICE_PILOT_ENABLED"));
  const bodyReadIdx = lines.findIndex((line) => line.includes("request.text()"));
  assert.ok(flagIdx > -1 && bodyReadIdx > -1 && flagIdx < bodyReadIdx, "feature flag check must precede reading the request body");
});

test("assistant-request route reads the raw body before parsing JSON (required for HMAC verification over exact bytes)", async () => {
  const src = await readSource("app", "api", "webhooks", "communications", "vapi", "assistant-request", "route.ts");
  const rawBodyIdx = src.indexOf("await request.text()");
  const jsonParseIdx = src.indexOf("JSON.parse(rawBody)");
  assert.ok(rawBodyIdx > -1 && jsonParseIdx > -1 && rawBodyIdx < jsonParseIdx);
});

test("assistant-request route verifies the signature before parsing or acting on the body", async () => {
  const src = await readSource("app", "api", "webhooks", "communications", "vapi", "assistant-request", "route.ts");
  const verifyIdx = src.indexOf("verifyVapiSignature(");
  const jsonParseIdx = src.indexOf("JSON.parse(rawBody)");
  const handleIdx = src.indexOf("handleVapiAssistantRequest(");
  assert.ok(verifyIdx > -1 && verifyIdx < jsonParseIdx && verifyIdx < handleIdx);
  assert.match(src, /status: 403/);
});

// 5. Requests using the old x-vapi-signature/x-vapi-timestamp headers fail —
// confirmed structurally: the route only ever reads x-signature/x-timestamp,
// so the old header names are never even looked at, let alone honored.
test("the route reads exactly x-signature and x-timestamp — never the old x-vapi-signature/x-vapi-timestamp names", async () => {
  const src = await readSource("app", "api", "webhooks", "communications", "vapi", "assistant-request", "route.ts");
  assert.match(src, /const VAPI_SIGNATURE_HEADER = "x-signature";/);
  assert.match(src, /const VAPI_TIMESTAMP_HEADER = "x-timestamp";/);
  assert.doesNotMatch(src, /x-vapi-signature/);
  assert.doesNotMatch(src, /x-vapi-timestamp/);
});

test("the route requires the timestamp header explicitly, before signature verification, matching 'timestamp required' (not optional)", async () => {
  const src = await readSource("app", "api", "webhooks", "communications", "vapi", "assistant-request", "route.ts");
  const missingTimestampIdx = src.indexOf('if (!timestamp) {');
  const verifyIdx = src.indexOf("verifyVapiSignature(");
  const freshIdx = src.indexOf("isVapiTimestampFresh(");
  assert.ok(missingTimestampIdx > -1 && missingTimestampIdx < verifyIdx && verifyIdx < freshIdx,
    "timestamp presence must be checked before signature verification, and freshness checked after");
  assert.match(src, /verifyVapiSignature\(secret, timestamp, rawBody, signature\)/);
});

test("vapi-signature.mjs signs exactly '{timestamp}.{rawBody}', hex-encoded, plain-text secret, no prefix", async () => {
  const src = await readSource("lib", "communications", "providers", "vapi-signature.mjs");
  assert.match(src, /update\(`\$\{timestamp\}\.\$\{rawBody\}`, "utf8"\)/);
  assert.match(src, /\.digest\("hex"\)/);
  // Secret must be used as-is (plain text), never base64-decoded first.
  assert.doesNotMatch(src, /from\(secret,\s*["'`]base64["'`]\)/i);
  assert.doesNotMatch(src, /["'`]sha256=/); // no "sha256=" or similar prefix stripped/expected
});

test("assistant-request route rejects an unparseable call identity instead of serving a fallback assistant", async () => {
  const src = await readSource("app", "api", "webhooks", "communications", "vapi", "assistant-request", "route.ts");
  const unparsedStart = src.indexOf("if (!fields) {");
  const outcomeStart = src.indexOf("const outcome = await handleVapiAssistantRequest");
  const unparsedBlock = src.slice(unparsedStart, outcomeStart);

  assert.ok(unparsedStart > -1 && outcomeStart > unparsedStart);
  assert.match(unparsedBlock, /Invalid assistant request identity/);
  assert.match(unparsedBlock, /status: 400/);
  assert.doesNotMatch(unparsedBlock, /getFallbackAssistantConfig/);
});

test("assistant-request route maps unavailable routing/authorization outcomes to one generic 404", async () => {
  const src = await readSource("app", "api", "webhooks", "communications", "vapi", "assistant-request", "route.ts");
  assert.match(src, /outcome\.kind === "assistant"/);
  assert.match(src, /outcome\.kind === "unavailable"/);
  assert.match(src, /Voice assistant unavailable/);
  assert.match(src, /status: 404/);

  const unavailableIndex = src.indexOf('outcome.kind === "unavailable"');
  const fallbackIndex = src.indexOf("getFallbackAssistantConfig()", unavailableIndex);
  assert.ok(unavailableIndex > -1 && fallbackIndex > unavailableIndex, "transient fallback must only occur after the unavailable branch returns");
});

// ─── MIGRATION AND ISOLATION FROM THE SMS PATH ────────────────────────────────────

test("the voice pilot migration is additive: new tables/enums/function only, no changes to existing SMS/entitlement functions", async () => {
  const src = await readSource("supabase", "migrations", "202607100002_ai_voice_pilot_foundation.sql");
  assert.match(src, /create table public\.call_sessions/);
  assert.match(src, /create table public\.voice_assistant_configs/);
  assert.match(src, /create or replace function public\.resolve_voice_assistant_request/);
  assert.doesNotMatch(src, /create or replace function public\.ingest_inbound_sms/);
  assert.doesNotMatch(src, /create or replace function public\.queue_ai_sms_reply/);
  assert.doesNotMatch(src, /create or replace function public\.ingest_missed_call/);
});

test("call_sessions and voice_assistant_configs are service-role only for this pilot phase (RLS enabled, no policies)", async () => {
  const src = await readSource("supabase", "migrations", "202607100002_ai_voice_pilot_foundation.sql");
  assert.match(src, /alter table public\.call_sessions enable row level security;/);
  assert.match(src, /alter table public\.voice_assistant_configs enable row level security;/);
  assert.doesNotMatch(src, /create policy .* on public\.call_sessions/);
  assert.doesNotMatch(src, /create policy .* on public\.voice_assistant_configs/);
});

test("resolve_voice_assistant_request is security definer, service_role only, and re-checks entitlement itself", async () => {
  const src = await readSource("supabase", "migrations", "202607100002_ai_voice_pilot_foundation.sql");
  const fn = src.match(/create or replace function public\.resolve_voice_assistant_request[\s\S]+?\n\$\$;/)?.[0] ?? "";
  assert.match(fn, /security definer/);
  assert.match(fn, /if auth\.role\(\) <> 'service_role' then raise exception/);
  assert.match(fn, /has_active_communication_entitlement/);
  assert.match(fn, /check_entitlement\(endpoint\.organization_id, 'ai_front_desk', endpoint\.location_id\)/);
  assert.match(src, /grant execute on function public\.resolve_voice_assistant_request\([^)]*\) to service_role;/);
  assert.doesNotMatch(src, /grant execute on function public\.resolve_voice_assistant_request\([^)]*\) to authenticated;/);
});

test("call_sessions dedupes by (provider_key, provider_call_id), mirroring provider_events' idempotency pattern", async () => {
  const src = await readSource("supabase", "migrations", "202607100002_ai_voice_pilot_foundation.sql");
  assert.match(src, /constraint call_sessions_provider_call_unique unique \(provider_key, provider_call_id\)/);
  assert.match(src, /on conflict on constraint call_sessions_provider_call_unique do nothing/);
});

test("the existing SMS ingestion path is completely untouched by the voice pilot", async () => {
  const [service, inboundAnswer] = await Promise.all([
    readSource("lib", "communications", "service.ts"),
    readSource("lib", "ai-front-desk", "inbound-answer.ts")
  ]);
  assert.doesNotMatch(service, /vapi/i);
  assert.doesNotMatch(inboundAnswer, /vapi/i);
  assert.match(service, /if \(command\.channel !== "sms"\) throw new Error\("Inbound channel is not implemented"\);/);
});

test("the roadmap doc's sequencing rule carries an explicit, narrow, dated pilot override rather than being silently ignored", async () => {
  const src = await readSource("docs", "communications-future-channel-roadmap.md");
  assert.match(src, /Narrow override \(2026-07-10\)/);
  assert.match(src, /single feature-flagged internal\/single-location pilot only/);
  assert.match(src, /does \*\*not\*\* authorize production voice activation/);
});
