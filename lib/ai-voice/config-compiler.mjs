// Compiles CapriLinks' canonical AI Receptionist runtime contract. Provider-
// specific assistant JSON is derived later by a transport projection adapter.

import { createHash } from "node:crypto";
import { MANDATORY_INTAKE_VOICE_CAPABILITIES } from "./capabilities.mjs";
import { createVoiceRuntimeContract, VOICE_RUNTIME_CONFIG_VERSION } from "./runtime-contract.mjs";
import { AI_RECEPTIONIST_WORKER_ID } from "../workers/identity.mjs";

const COMPILER_POLICY_VERSION = "2026_08_ai_receptionist_v1";

const CAPABILITIES_BY_PACKAGE = {
  standard: new Set([
    "answer_call",
    "take_message",
    "capture_lead",
    "notify_team",
    "answer_faq",
    "service_intake",
    "qualify_lead",
    "human_handoff"
  ]),
  pro: new Set([
    "answer_call",
    "take_message",
    "capture_lead",
    "notify_team",
    "answer_faq",
    "service_intake",
    "qualify_lead",
    "human_handoff",
    "scheduling",
    "crm_actions",
    "workflow_actions",
    "automated_followup"
  ])
};

function capabilitiesForPackage(packageId, effectiveCapabilities) {
  const allowed = CAPABILITIES_BY_PACKAGE[packageId];
  if (!allowed) throw new Error(`Unsupported AI Receptionist package: ${packageId || "missing"}`);
  return [...new Set(effectiveCapabilities ?? [])]
    .filter((capability) => allowed.has(capability))
    .sort();
}

function section(title, lines) {
  if (!lines.length) return `${title}: (none provided)`;
  return `${title}:\n${lines.map((line) => `- ${line}`).join("\n")}`;
}

function buildReceptionistSystemPrompt({ revision, packageId, effectiveCapabilities }) {
  const identity = revision.businessIdentity || {};
  const businessName = identity.businessName || "this business";
  const canAnswerFaq = effectiveCapabilities.includes("answer_faq");
  const canPerformServiceIntake = effectiveCapabilities.includes("service_intake");
  const canQualifyLead = effectiveCapabilities.includes("qualify_lead");

  const parts = [
    `You are the AI Receptionist for ${businessName}. You are the one caller-facing assistant for live inbound calls. Speak naturally and briefly, the way a helpful receptionist would on the phone — not like you are reading a document.`,
    `Only use the approved information provided below. Never invent hours, pricing, availability, safety instructions, diagnoses, policies, or promises. If the approved information does not answer a question, say so and collect the caller's details for team follow-up.`,
    `Never invent do-it-yourself safety instructions (e.g. for gas leaks, electrical hazards, flooding, fire) under any circumstances — only relay safety wording the business explicitly provided below.`,
    `Greeting: ${revision.greeting || `Hi, thanks for calling ${businessName}. How can I help today?`}`,
    section("Hours", (revision.hours || []).map((item) => `${item.day}: ${item.value}`)),
    canPerformServiceIntake
      ? section("Services", (revision.services || []).map((item) => (item.description ? `${item.name} — ${item.description}` : item.name)))
      : `Service intake is not enabled. Collect a short reason for the call without explaining or recommending services.`,
    canPerformServiceIntake
      ? section("Service areas", (revision.serviceAreas || []).map((item) => item.name))
      : `Do not make service-area claims.`,
    canAnswerFaq
      ? section("Approved FAQs", (revision.faqs || []).map((item) => `Q: ${item.question} | A: ${item.answer}`))
      : `FAQ answering is not enabled. Collect the question for team follow-up.`,
    section("Policies", (revision.policies || []).map((item) => (item.description ? `${item.name} — ${item.description}` : item.name))),
    section("Communication rules", revision.communicationRules || []),
    section("Escalation rules", revision.escalationRules || []),
    canQualifyLead
      ? section("Approved lead qualification rules", revision.leadQualificationRules || [])
      : `Lead qualification is not enabled. Collect callback essentials only.`
  ];

  if (packageId === "pro" && effectiveCapabilities.includes("scheduling")) {
    parts.push(`You may collect preferred appointment dates and times as intake information. No scheduling execution endpoint is connected, so never say an appointment was booked, held, or confirmed.`);
  }

  parts.push(`No external action tools are connected to this pilot-complete assistant configuration. Never claim to transfer a call, book an appointment, update a CRM, run a workflow, send a notification, or send follow-up. When a human is needed, take a detailed callback message and say the team will follow up.`);
  return parts.join("\n\n");
}

export function computeVoiceRuntimeFingerprint({
  profileRevisionId,
  packageId,
  subscriptionStatus,
  effectiveCapabilities,
  transferDestination,
  configVersion = VOICE_RUNTIME_CONFIG_VERSION,
  modelPolicyId,
  modelPolicyVersion,
  selectedProvider,
  selectedModel,
  modelSelectionSource,
  providerOverrideSource,
  modelOverrideSource,
  legacyTemplateVersion
}) {
  const material = JSON.stringify({
    compilerPolicyVersion: COMPILER_POLICY_VERSION,
    configVersion,
    profileRevisionId: profileRevisionId ?? null,
    packageId: packageId ?? null,
    subscriptionStatus: subscriptionStatus ?? null,
    effectiveCapabilities: [...(effectiveCapabilities ?? [])].sort(),
    transferDestination: transferDestination ?? null,
    modelPolicyId: modelPolicyId ?? null,
    modelPolicyVersion: modelPolicyVersion ?? null,
    selectedProvider: selectedProvider ?? null,
    selectedModel: selectedModel ?? null,
    modelSelectionSource: modelSelectionSource ?? null,
    providerOverrideSource: providerOverrideSource ?? null,
    modelOverrideSource: modelOverrideSource ?? null,
    legacyTemplateVersion: legacyTemplateVersion ?? null
  });
  return createHash("sha256").update(material).digest("hex");
}

export const computeAssistantConfigFingerprint = computeVoiceRuntimeFingerprint;

export function compileVoiceRuntimeConfig({
  revision,
  profileRevisionId,
  packageId,
  effectiveCapabilities,
  modelPolicy,
  speech,
  legacyTemplateVersion
}) {
  const capabilities = capabilitiesForPackage(packageId, effectiveCapabilities);
  const missingRequiredCapabilities = MANDATORY_INTAKE_VOICE_CAPABILITIES.filter(
    (capability) => !capabilities.includes(capability)
  );
  if (missingRequiredCapabilities.length) {
    throw new Error(`Voice configuration disabled because mandatory intake capabilities are missing: ${missingRequiredCapabilities.join(", ")}`);
  }

  const identity = revision.businessIdentity || {};
  const businessName = identity.businessName || "this business";
  const defaultGreeting = `Hi—thanks for calling ${businessName}. How can I help today?`;

  return createVoiceRuntimeContract({
    workerId: AI_RECEPTIONIST_WORKER_ID,
    packageId,
    profileRevisionId,
    assistantName: `${businessName} — AI Receptionist`,
    firstMessage: revision.greeting?.trim() || defaultGreeting,
    systemPrompt: buildReceptionistSystemPrompt({ revision, packageId, effectiveCapabilities: capabilities }),
    effectiveCapabilities: capabilities,
    modelPolicy,
    speech,
    legacyTemplateVersion
  });
}

export function compileFallbackVoiceRuntimeConfig({ modelPolicy, speech, packageId = "standard", legacyTemplateVersion = null }) {
  return createVoiceRuntimeContract({
    workerId: AI_RECEPTIONIST_WORKER_ID,
    packageId,
    profileRevisionId: null,
    assistantName: "CapriLinks Voice — Fallback",
    firstMessage: "Hi, thanks for calling. We're having a brief technical issue on our end — can I get your name and the best number to reach you, so someone can call you back shortly?",
    systemPrompt: "You are a minimal fallback AI Receptionist. You have no business-specific information available right now. Your only job is to apologize briefly, collect the caller's name, phone number, and a short description of why they're calling, confirm it back to them, and end the call politely. Never guess at business details, hours, pricing, or availability.",
    effectiveCapabilities: [...MANDATORY_INTAKE_VOICE_CAPABILITIES],
    modelPolicy,
    speech,
    legacyTemplateVersion
  });
}
