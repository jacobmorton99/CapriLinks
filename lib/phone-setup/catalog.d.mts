export type PhoneEnvironmentType =
  | "mobile"
  | "landline"
  | "cable_fiber"
  | "cloud_phone"
  | "on_prem_pbx_call_center"
  | "other_unsure";

export type ForwardingMethod =
  | "conditional_no_answer"
  | "conditional_busy"
  | "conditional_unreachable"
  | "cloud_phone_rule"
  | "pbx_route"
  | "sip_route"
  | "provider_support"
  | "unknown";

export type PhoneVerificationScenario =
  | "no_answer"
  | "busy"
  | "unreachable"
  | "human_transfer"
  | "caller_id"
  | "voicemail_conflict"
  | "team_notification"
  | "lead_creation"
  | "recording_disclosure"
  | "rollback";

export type PhoneVerificationStatus = "pending" | "passed" | "failed" | "not_applicable";

export const PHONE_ROUTING_CATALOG_VERSION: string;
export const PHONE_ENVIRONMENTS: readonly Array<{
  value: PhoneEnvironmentType;
  label: string;
  description: string;
}>;
export const PHONE_ENVIRONMENT_VALUES: readonly PhoneEnvironmentType[];
export const FORWARDING_METHODS: readonly ForwardingMethod[];
export const PHONE_VERIFICATION_SCENARIOS: readonly Array<{
  value: PhoneVerificationScenario;
  label: string;
  required: boolean;
}>;
export const PHONE_VERIFICATION_SCENARIO_VALUES: readonly PhoneVerificationScenario[];
export const PHONE_PROVIDER_INSTRUCTIONS: readonly Array<{
  providerSlug: string;
  providerName: string;
  serviceType: string;
  environmentType: PhoneEnvironmentType;
  networkFamily: string;
  version: string;
  sourceLabel: string;
  sourceUrl: string;
  sourceAccess: "public" | "login_required";
  lastReviewedAt: string;
  verificationStatus: "reference_reviewed_live_verification_required";
  requiresOperatorReview: boolean;
  requiresLiveVerification: boolean;
  method: ForwardingMethod;
  routingMethods: {
    noAnswer: string;
    busy: string;
    unreachable: string;
    fullForward: string;
    deactivation: string;
  };
  setupChannels: string[];
  requiredTestScenarios: PhoneVerificationScenario[];
  internalNotes: string[];
  customerFacingInstructions: string[];
  rollback: string;
  warning: string;
}>;

export function getPhoneEnvironment(value: string): (typeof PHONE_ENVIRONMENTS)[number] | null;
export function getPhoneProviderInstruction(providerSlug: string): (typeof PHONE_PROVIDER_INSTRUCTIONS)[number] | null;
export function buildInstructionSnapshot(providerSlug: string): Record<string, unknown> | null;
export function summarizeVerification(
  evidence?: Array<{ scenario: string; status: string }>
): { ready: boolean; failed: PhoneVerificationScenario[]; missing: PhoneVerificationScenario[] };
