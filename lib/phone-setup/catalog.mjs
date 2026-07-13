export const PHONE_ROUTING_CATALOG_VERSION = "2026-07-13.1";

export const PHONE_ENVIRONMENTS = Object.freeze([
  {
    value: "mobile",
    label: "Mobile phone",
    description: "A business number on a mobile carrier or mobile virtual network."
  },
  {
    value: "landline",
    label: "Traditional landline",
    description: "A local or long-distance carrier voice line without a cloud-phone admin portal."
  },
  {
    value: "cable_fiber",
    label: "Cable or fiber phone",
    description: "Voice service bundled with a cable, fiber, or internet provider."
  },
  {
    value: "cloud_phone",
    label: "Cloud business phone",
    description: "A hosted system such as RingCentral, Nextiva, Dialpad, Zoom Phone, Teams Phone, or Webex Calling."
  },
  {
    value: "on_prem_pbx_call_center",
    label: "On-premise PBX or call center",
    description: "A locally managed PBX, SIP, hunt-group, or call-center routing environment."
  },
  {
    value: "other_unsure",
    label: "Other or not sure",
    description: "CapriLinks will identify the provider and safest supported routing path with the customer."
  }
]);

export const PHONE_ENVIRONMENT_VALUES = Object.freeze(PHONE_ENVIRONMENTS.map((item) => item.value));

export const FORWARDING_METHODS = Object.freeze([
  "conditional_no_answer",
  "conditional_busy",
  "conditional_unreachable",
  "cloud_phone_rule",
  "pbx_route",
  "sip_route",
  "provider_support",
  "unknown"
]);

export const PHONE_VERIFICATION_SCENARIOS = Object.freeze([
  { value: "no_answer", label: "No answer", required: true },
  { value: "busy", label: "Busy", required: false },
  { value: "unreachable", label: "Unreachable", required: false },
  { value: "human_transfer", label: "Human transfer or handoff", required: false },
  { value: "caller_id", label: "Caller ID", required: true },
  { value: "voicemail_conflict", label: "Voicemail conflict", required: true },
  { value: "team_notification", label: "Team notification", required: true },
  { value: "lead_creation", label: "Lead creation", required: true },
  { value: "recording_disclosure", label: "Recording disclosure", required: false },
  { value: "rollback", label: "Rollback", required: true }
]);

export const PHONE_VERIFICATION_SCENARIO_VALUES = Object.freeze(
  PHONE_VERIFICATION_SCENARIOS.map((item) => item.value)
);

/**
 * A deliberately small, versioned instruction catalog. Provider facts can
 * change, so each path is a reviewable snapshot—not a universal command.
 */
export const PHONE_PROVIDER_INSTRUCTIONS = Object.freeze([
  {
    providerSlug: "ringcentral",
    providerName: "RingCentral",
    serviceType: "cloud_business_phone",
    environmentType: "cloud_phone",
    networkFamily: "hosted_voip",
    version: PHONE_ROUTING_CATALOG_VERSION,
    sourceLabel: "RingCentral official support: Forwarding calls in the RingCentral app and Admin Portal",
    sourceUrl:
      "https://support.ringcentral.com/article-v2/Forwarding-calls-external-number.html?brand=RC_US&product=RingEX&language=en_US",
    sourceAccess: "login_required",
    lastReviewedAt: "2026-07-13",
    verificationStatus: "reference_reviewed_live_verification_required",
    requiresOperatorReview: true,
    requiresLiveVerification: true,
    method: "cloud_phone_rule",
    routingMethods: {
      noAnswer: "Use a reviewed external destination in the phone user's call-handling rule.",
      busy: "Account-specific; determine applicability during operator review.",
      unreachable: "Account-specific; determine applicability during operator review.",
      fullForward: "Not the default CapriLinks path; use only after explicit customer and operator review.",
      deactivation: "Remove or disable the external missed-call destination and restore the prior call-handling rule."
    },
    setupChannels: ["ringcentral_app", "admin_portal"],
    requiredTestScenarios: [
      "no_answer",
      "busy",
      "unreachable",
      "human_transfer",
      "caller_id",
      "voicemail_conflict",
      "team_notification",
      "lead_creation",
      "recording_disclosure",
      "rollback"
    ],
    internalNotes: [
      "The official reference requires account access; portal labels and permissions can vary.",
      "Busy, unreachable, transfer, and disclosure checks must be marked applicable or not applicable during review.",
      "Never replace this record with a universal forwarding code."
    ],
    customerFacingInstructions: [
      "Confirm administrator access and the CapriLinks destination assigned to this location.",
      "Open the phone user's call-handling settings and locate the missed-call or no-answer path.",
      "Add the CapriLinks destination as an external forwarding target.",
      "Choose the ring duration agreed during setup, then save the rule.",
      "Run the applicable no-answer, busy, unreachable, caller-ID, voicemail, notification, lead, and rollback checks."
    ],
    rollback:
      "Remove or disable the external missed-call destination, restore the prior call-handling rule, and place a confirmation call.",
    warning:
      "Do not substitute a universal star code. Portal labels and account permissions can change; an operator must review the current provider instructions before presenting this path."
  }
]);

export function getPhoneEnvironment(value) {
  return PHONE_ENVIRONMENTS.find((item) => item.value === value) ?? null;
}

export function getPhoneProviderInstruction(providerSlug) {
  return PHONE_PROVIDER_INSTRUCTIONS.find((item) => item.providerSlug === providerSlug) ?? null;
}

export function buildInstructionSnapshot(providerSlug) {
  const instruction = getPhoneProviderInstruction(providerSlug);
  if (!instruction) return null;
  return JSON.parse(JSON.stringify(instruction));
}

export function summarizeVerification(evidence = []) {
  const byScenario = new Map(evidence.map((item) => [item.scenario, item.status]));
  const required = PHONE_VERIFICATION_SCENARIOS.filter((item) => item.required);
  const mustPass = new Set([
    "no_answer",
    "caller_id",
    "team_notification",
    "lead_creation",
    "rollback"
  ]);
  const failed = evidence.filter((item) => item.status === "failed").map((item) => item.scenario);
  const missing = required
    .filter((item) => {
      const status = byScenario.get(item.value);
      return mustPass.has(item.value) ? status !== "passed" : !["passed", "not_applicable"].includes(status);
    })
    .map((item) => item.value);

  return {
    ready: failed.length === 0 && missing.length === 0,
    failed,
    missing
  };
}
