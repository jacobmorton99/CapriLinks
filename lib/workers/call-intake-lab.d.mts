export type CallIntakeScenario =
  | "happy_path_missed_call"
  | "unknown_receiving_number"
  | "missing_approved_profile"
  | "standard_entitlement_boundary"
  | "assistant_request_timeout"
  | "invalid_credential"
  | "duplicate_event"
  | "urgent_unsafe_statement"
  | "real_missed_call";

export const CALL_INTAKE_SCENARIOS: readonly {
  id: CallIntakeScenario;
  label: string;
  mode: "synthetic" | "provider_backed";
}[];

export function evaluateCallIntakeScenario(input: {
  scenario: Exclude<CallIntakeScenario, "real_missed_call">;
  readiness: {
    tenantResolved: boolean;
    standardEntitled: boolean;
    profileActive: boolean;
    routingVerified: boolean;
  };
  assistantConfig: Record<string, unknown> | null;
}): {
  passed: boolean;
  expected: Record<string, unknown>;
  actual: Record<string, unknown>;
  events: Array<{
    eventType: string;
    status: "info" | "passed" | "failed" | "blocked";
    title: string;
    detail: string;
    evidence?: Record<string, unknown>;
  }>;
};
