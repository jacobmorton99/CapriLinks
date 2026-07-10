// Compiles a complete Vapi transient assistant config by combining the
// master behavior template + the approved Business AI Profile revision +
// effective plan capabilities + transfer configuration. CapriLinks owns
// this composition — Vapi's docs do not describe a saved-assistant "inherit
// and override" relationship for transient configs, so nothing here assumes
// one (see the 2026-07-10 architecture review). Pure/no I/O: every input is
// a plain value already resolved by the caller, so this is directly
// unit-testable without a database.

import { createHash } from "node:crypto";

const CAPABILITY_TOOL_DESCRIPTIONS = {
  human_handoff: "Transfer the caller to a human team member when they ask for one, when the AI cannot help, or when a listed escalation rule applies.",
  scheduling: "Check availability and schedule an appointment for the caller when they request one.",
  crm_actions: "Create or update a CRM record for this caller (e.g. lead, contact, service request).",
  workflow_actions: "Trigger a configured follow-up workflow for this caller after the call.",
  automated_followup: "Queue an automated follow-up message to the caller after the call ends."
};

// Tool names are stable and reused as-is by the tool-endpoint handlers this
// pilot exposes to Vapi — only capabilities present in effectiveCapabilities
// ever appear here, and every one of these endpoints must still
// independently re-check the capability at execution time (a stale cached
// config must never be trusted as authorization on its own).
function buildTools(effectiveCapabilities) {
  return effectiveCapabilities
    .filter((capability) => CAPABILITY_TOOL_DESCRIPTIONS[capability])
    .map((capability) => ({
      type: "function",
      function: {
        name: capability,
        description: CAPABILITY_TOOL_DESCRIPTIONS[capability]
      }
    }));
}

function section(title, lines) {
  if (!lines.length) return `${title}: (none provided)`;
  return `${title}:\n${lines.map((line) => `- ${line}`).join("\n")}`;
}

function buildSystemPrompt({ revision, effectiveCapabilities, transferDestination }) {
  const identity = revision.businessIdentity || {};
  const businessName = identity.businessName || "this business";

  const parts = [
    `You are the AI front desk for ${businessName}, answering an inbound phone call that was forwarded here because the business could not answer directly. Speak naturally and briefly, the way a helpful front-desk person would on the phone — not like you are reading a document.`,
    `Only use information explicitly provided below. Never invent hours, pricing, availability, safety instructions, or promises the business has not given you. If you don't know something, say so and offer to have a team member follow up.`,
    `Never invent do-it-yourself safety instructions (e.g. for gas leaks, electrical hazards, flooding, fire) under any circumstances — only relay safety wording the business has explicitly provided below.`,
    `Greeting: ${revision.greeting || `Hi, thanks for calling ${businessName}. How can I help today?`}`,
    section("Hours", (revision.hours || []).map((item) => `${item.day}: ${item.value}`)),
    section("Services", (revision.services || []).map((item) => (item.description ? `${item.name} — ${item.description}` : item.name))),
    section("Service areas", (revision.serviceAreas || []).map((item) => item.name)),
    section("FAQs", (revision.faqs || []).map((item) => `Q: ${item.question} | A: ${item.answer}`)),
    section("Policies", (revision.policies || []).map((item) => (item.description ? `${item.name} — ${item.description}` : item.name))),
    section("Communication rules", revision.communicationRules || []),
    section("Escalation rules", revision.escalationRules || []),
    section("Lead qualification rules", revision.leadQualificationRules || [])
  ];

  if (effectiveCapabilities.includes("human_handoff")) {
    parts.push(
      transferDestination
        ? `If the caller needs a human, or an escalation rule applies, use the human_handoff tool to transfer them.`
        : `Human transfer is enabled for this business but no transfer destination is configured yet — if a human is needed, apologize, take a detailed message, and confirm a team member will call back.`
    );
  } else {
    parts.push(`This business's current plan does not include live human transfer. If the caller needs a human, take a detailed message and confirm a team member will follow up.`);
  }

  const availableTools = effectiveCapabilities.filter((capability) => CAPABILITY_TOOL_DESCRIPTIONS[capability]);
  if (availableTools.length) {
    parts.push(`Tools available to you on this call: ${availableTools.join(", ")}. Never claim to do something (like scheduling or CRM actions) that isn't in this list.`);
  }

  return parts.join("\n\n");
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
  effectiveCapabilities,
  transferDestination,
  masterTemplate
}) {
  const identity = revision.businessIdentity || {};
  const businessName = identity.businessName || "this business";
  const capabilities = [...(effectiveCapabilities ?? [])].sort();

  return {
    name: `${businessName} — CapriLinks Voice`,
    firstMessage: revision.greeting?.trim() || `Hi—thanks for calling ${businessName}. How can I help today?`,
    model: {
      provider: masterTemplate.modelProvider,
      model: masterTemplate.model,
      messages: [
        {
          role: "system",
          content: buildSystemPrompt({ revision, effectiveCapabilities: capabilities, transferDestination })
        }
      ],
      tools: buildTools(capabilities)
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
