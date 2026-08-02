// Code-defined current Standard/Pro voice capability matrix. Package identity
// is resolved before this module is called by lib/package-identity.ts; this
// module deliberately contains no billing-plan-code aliases.
//
// Deliberately NOT
// derived from the coarse activated_service_type entitlement boolean
// (communication_hub/ai_front_desk/ai_business_operations) — that only
// tells you a tier is active at all, not which capabilities within it a
// Vapi tool call is allowed to use. This is the single source of truth
// every voice tool endpoint must call fresh at execution time; a cached
// assistant config listing a tool is never itself authorization (see
// config-compiler.mjs and docs/communications-future-channel-roadmap.md's
// 2026-07-10 pilot note).
//
// Enterprise is contract-defined and receives no implicit capabilities here.

export const MANDATORY_INTAKE_VOICE_CAPABILITIES = Object.freeze([
  "answer_call",
  "take_message",
  "capture_lead",
  "notify_team"
]);

const STANDARD_VOICE_CAPABILITIES = [
  "answer_call",
  "take_message",
  "capture_lead",
  "notify_team",
  "answer_faq",
  "service_intake",
  "qualify_lead",
  "human_handoff"
];

const PRO_VOICE_CAPABILITIES = [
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
];

export const VOICE_CAPABILITY_MATRIX = {
  standard: STANDARD_VOICE_CAPABILITIES,
  pro: PRO_VOICE_CAPABILITIES
};

// Billing keeps service available during the bounded past-due grace period.
// Suspension, not the first failed invoice, is the runtime cutoff.
const ACTIVE_SUBSCRIPTION_STATUSES = new Set(["trialing", "active", "past_due"]);

function overridesFromEntitlements(entitlements) {
  const overrides = entitlements && typeof entitlements === "object" ? entitlements.voice_capability_overrides : null;
  return overrides && typeof overrides === "object" ? overrides : {};
}

// Returns the sorted list of capability keys this resolved package
// currently grants for voice. Empty (never throws, never "all") for any
// unrecognized package or inactive subscription — the safe default is
// "no tool capabilities," matching this codebase's house style of failing
// closed rather than open.
export function getEffectiveVoiceCapabilities({ packageId, subscriptionStatus, entitlements } = {}) {
  if (!ACTIVE_SUBSCRIPTION_STATUSES.has(subscriptionStatus)) return [];
  const base = VOICE_CAPABILITY_MATRIX[packageId] ?? [];
  const overrides = overridesFromEntitlements(entitlements);

  const result = new Set(base);
  for (const [capability, enabled] of Object.entries(overrides)) {
    // Overrides can suspend a package capability, but they cannot promote a
    // subscription into a higher package. Additions require a reviewed plan
    // matrix change and cannot be smuggled through mutable entitlement JSON.
    if (enabled === false) result.delete(capability);
  }
  return [...result].sort();
}

export function hasVoiceCapability(effectiveCapabilities, capability) {
  return Array.isArray(effectiveCapabilities) && effectiveCapabilities.includes(capability);
}
