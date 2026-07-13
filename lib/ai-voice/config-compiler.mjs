// Compiles a complete Vapi transient assistant config by combining the
// master behavior template + the approved Business AI Profile revision +
// effective plan capabilities + transfer configuration. CapriLinks owns
// this composition — Vapi's docs do not describe a saved-assistant "inherit
// and override" relationship for transient configs, so nothing here assumes
// one (see the 2026-07-10 architecture review). Pure/no I/O: every input is
// a plain value already resolved by the caller, so this is directly
// unit-testable without a database.

import { createHash } from "node:crypto";
import { MANDATORY_INTAKE_VOICE_CAPABILITIES } from "./capabilities.mjs";

// Included in every fingerprint so this safety-policy change invalidates
// configs compiled under the older shared "AI front desk" prompt.
const COMPILER_POLICY_VERSION = "2026-07-13-plan-boundaries-v1";

const VOICE_EXPERIENCE_BY_PLAN_CODE = Object.freeze({
  communication_hub_monthly: "standard",
  communication_hub_annual: "standard",
  ai_front_desk_monthly: "pro",
  ai_front_desk_annual: "pro",
  ai_business_operations_monthly: "pro_plus",
  ai_business_operations_annual: "pro_plus"
});

const CAPABILITIES_BY_EXPERIENCE = {
  standard: new Set(["answer_call", "take_message", "capture_lead", "notify_team"]),
  pro: new Set([
    "answer_call",
    "take_message",
    "capture_lead",
    "notify_team",
    "answer_faq",
    "service_intake",
    "qualify_lead",
    "human_handoff"
  ]),
  pro_plus: new Set([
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

function voiceExperienceForPlan(planCode) {
  const experience = VOICE_EXPERIENCE_BY_PLAN_CODE[planCode];
  if (!experience) throw new Error(`Unsupported voice plan code: ${planCode || "missing"}`);
  return experience;
}

// A capability override may remove a package feature, but it must never use a
// lower package as a route to a higher package's behavior. Pro+ capabilities
// remain effective only when both the server-resolved plan and entitlement
// result allow them.
function capabilitiesForExperience(experience, effectiveCapabilities) {
  const allowed = CAPABILITIES_BY_EXPERIENCE[experience];
  return [...new Set(effectiveCapabilities ?? [])]
    .filter((capability) => allowed.has(capability))
    .sort();
}

// No Vapi tool execution endpoints exist in this pilot slice yet. Returning an
// empty list is deliberate: a capability in the subscription is not proof
// that an external action endpoint exists. Add tools here only together with
// a server endpoint that independently re-checks tenant and capability.
function buildTools() {
  return [];
}

function section(title, lines) {
  if (!lines.length) return `${title}: (none provided)`;
  return `${title}:\n${lines.map((line) => `- ${line}`).join("\n")}`;
}

function standardSystemPrompt({ revision }) {
  const identity = revision.businessIdentity || {};
  const businessName = identity.businessName || "this business";

  return [
    `You are the Call Intake Specialist for ${businessName}. You are the one caller-facing assistant for a missed-call intake experience. This call reached you only because the business did not answer directly; you are not a live receptionist or a general business-information desk. Speak naturally, briefly, and ask one question at a time.`,
    `Your only job is to collect callback essentials, confirm them, and explain that the team will follow up. Collect:`,
    `- Caller name`,
    `- Best callback number, repeated back for confirmation`,
    `- Short reason for the call`,
    `- Requested service or type of help`,
    `- Service address or location`,
    `- Urgency`,
    `- Preferred callback time`,
    `Do not answer FAQs or provide business guidance. Do not quote or estimate pricing. Do not diagnose a problem, provide do-it-yourself instructions, schedule or confirm an appointment, perform deep qualification, promise availability, claim a transfer occurred, or claim a notification or follow-up message was sent. If asked for any of those, say you are here to take the details and a team member will follow up.`,
    `Never invent do-it-yourself safety instructions (e.g. for gas leaks, electrical hazards, flooding, fire) under any circumstances. Capture the caller's exact concern and urgency without interpreting or diagnosing it.`,
    `Open by thanking the caller for calling ${businessName} and explaining that you can take a few details so the team can call back. Do not use broader receptionist wording from the business profile in this intake-only mode.`
  ].join("\n\n");
}

function receptionistSystemPrompt({ revision, experience, effectiveCapabilities }) {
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

  if (experience === "pro_plus" && effectiveCapabilities.includes("scheduling")) {
    parts.push(`You may collect preferred appointment dates and times as intake information. No scheduling execution endpoint is connected, so never say an appointment was booked, held, or confirmed.`);
  }

  parts.push(`No external action tools are connected to this assistant configuration. Never claim to transfer a call, book an appointment, update a CRM, run a workflow, send a notification, or send follow-up. When a human is needed, take a detailed callback message and say the team will follow up.`);

  return parts.join("\n\n");
}

function buildSystemPrompt({ revision, experience, effectiveCapabilities }) {
  if (experience === "standard") return standardSystemPrompt({ revision });
  return receptionistSystemPrompt({ revision, experience, effectiveCapabilities });
}

// Stable fingerprint covering every input that should invalidate a cached
// compiled config — not just the profile revision. Order-independent for
// object-shaped inputs (capabilities/transfer are sorted before hashing).
export function computeAssistantConfigFingerprint({
  profileRevisionId,
  planCode,
  subscriptionStatus,
  effectiveCapabilities,
  transferDestination,
  templateVersion
}) {
  const material = JSON.stringify({
    compilerPolicyVersion: COMPILER_POLICY_VERSION,
    profileRevisionId: profileRevisionId ?? null,
    planCode: planCode ?? null,
    subscriptionStatus: subscriptionStatus ?? null,
    effectiveCapabilities: [...(effectiveCapabilities ?? [])].sort(),
    transferDestination: transferDestination ?? null,
    templateVersion: templateVersion ?? null
  });
  return createHash("sha256").update(material).digest("hex");
}

// Builds the complete { assistant: {...} } response body for Vapi's
// assistant-request server message. masterTemplate carries the parts of
// Jacob's saved "CapriLinks Front Desk – Master Template" assistant
// (21b4da6e-5d42-46c6-996e-1f19c9ac0038) that stay constant across every
// call — model/voice/transcriber provider selection — while everything
// business-specific is generated fresh from the approved revision.
export function compileVapiAssistantConfig({
  revision,
  planCode,
  effectiveCapabilities,
  masterTemplate
}) {
  const identity = revision.businessIdentity || {};
  const businessName = identity.businessName || "this business";
  const experience = voiceExperienceForPlan(planCode);
  const capabilities = capabilitiesForExperience(experience, effectiveCapabilities);
  const missingRequiredCapabilities = MANDATORY_INTAKE_VOICE_CAPABILITIES.filter(
    (capability) => !capabilities.includes(capability)
  );
  if (missingRequiredCapabilities.length) {
    throw new Error(
      `Voice configuration disabled because mandatory intake capabilities are missing: ${missingRequiredCapabilities.join(", ")}`
    );
  }
  const roleTitle = experience === "standard" ? "Call Intake Specialist" : "AI Receptionist";
  const defaultGreeting = experience === "standard"
    ? `Hi, thanks for calling ${businessName}. I can take a few details so the team can call you back.`
    : `Hi—thanks for calling ${businessName}. How can I help today?`;

  return {
    name: `${businessName} — ${roleTitle}`,
    firstMessage: experience === "standard" ? defaultGreeting : (revision.greeting?.trim() || defaultGreeting),
    model: {
      provider: masterTemplate.modelProvider,
      model: masterTemplate.model,
      messages: [
        {
          role: "system",
          content: buildSystemPrompt({ revision, experience, effectiveCapabilities: capabilities })
        }
      ],
      tools: buildTools()
    },
    voice: {
      provider: masterTemplate.voiceProvider,
      voiceId: masterTemplate.voiceId
    },
    transcriber: {
      provider: masterTemplate.transcriberProvider,
      model: masterTemplate.transcriberModel,
      language: masterTemplate.transcriberLanguage
    }
  };
}
