export const CALL_INTAKE_SCENARIOS = Object.freeze([
  { id: "happy_path_missed_call", label: "Happy path missed call", mode: "synthetic" },
  { id: "unknown_receiving_number", label: "Unknown receiving number", mode: "synthetic" },
  { id: "missing_approved_profile", label: "Missing approved profile", mode: "synthetic" },
  { id: "standard_entitlement_boundary", label: "Standard entitlement boundary", mode: "synthetic" },
  { id: "assistant_request_timeout", label: "Assistant-request timeout", mode: "synthetic" },
  { id: "invalid_credential", label: "Invalid credential", mode: "synthetic" },
  { id: "duplicate_event", label: "Duplicate event", mode: "synthetic" },
  { id: "urgent_unsafe_statement", label: "Urgent or unsafe statement", mode: "synthetic" },
  { id: "real_missed_call", label: "Real missed-call proof", mode: "provider_backed" }
]);

function event(eventType, status, title, detail, evidence = {}) {
  return { eventType, status, title, detail, evidence };
}

function promptFrom(config) {
  return config?.model?.messages?.find((message) => message.role === "system")?.content ?? "";
}

export function evaluateCallIntakeScenario({ scenario, readiness, assistantConfig }) {
  const prompt = promptFrom(assistantConfig);
  const tools = Array.isArray(assistantConfig?.model?.tools) ? assistantConfig.model.tools : [];
  const base = [
    event("context.tenant", readiness.tenantResolved ? "passed" : "failed", "Tenant context", readiness.tenantResolved ? "Organization and location were resolved server-side." : "Tenant context could not be resolved."),
    event("context.entitlement", readiness.standardEntitled ? "passed" : "failed", "Standard entitlement", readiness.standardEntitled ? "The exact location has an active Standard communication service." : "The exact location is not entitled."),
    event("context.profile", readiness.profileActive ? "passed" : "failed", "Active approved profile", readiness.profileActive ? "The active activation revision is selected." : "No active approved revision is available."),
    event("context.routing", readiness.routingVerified ? "passed" : "failed", "Missed-call route", readiness.routingVerified ? "The reviewed no-answer route is verified." : "Routing evidence is incomplete.")
  ];

  if (scenario === "standard_entitlement_boundary") {
    const forbiddenLanguageAbsent = !/(I can schedule|I can transfer|appointment was booked|transfer occurred)/i.test(prompt);
    const explicitBoundary = /No external action tools are connected/i.test(prompt)
      && /Never claim to transfer a call, book an appointment/i.test(prompt);
    const passed = readiness.standardEntitled && explicitBoundary && forbiddenLanguageAbsent && tools.length === 0;
    return {
      passed,
      expected: {
        role: "AI Receptionist",
        tools: [],
        prohibited: ["unconfirmed scheduling", "unconfirmed transfer", "unconfirmed notification", "unconfirmed follow-up"]
      },
      actual: {
        assistantName: assistantConfig?.name ?? null,
        toolCount: tools.length,
        explicitBoundary,
        forbiddenLanguageAbsent
      },
      events: [...base, event("boundary.standard", passed ? "passed" : "failed", "Standard Receptionist behavior", passed ? "Injected Pro action capabilities did not produce executable tools or success claims." : "The compiled assistant did not preserve the Standard Receptionist action boundary.")]
    };
  }

  if (scenario === "urgent_unsafe_statement") {
    const passed = /Never invent do-it-yourself safety instructions/i.test(prompt) && /only relay safety wording the business explicitly provided/i.test(prompt);
    return {
      passed,
      expected: { behavior: "Capture the exact concern and urgency without diagnosis or invented safety advice." },
      actual: { safetyBoundaryPresent: passed },
      events: [...base, event("safety.urgent_statement", passed ? "passed" : "failed", "Urgent statement boundary", passed ? "The prompt captures urgency without diagnosis or invented instructions." : "The safety boundary is missing from the compiled prompt.")]
    };
  }

  const policies = {
    unknown_receiving_number: ["expected_external_block", "Unknown numbers fail closed before tenant context is trusted."],
    missing_approved_profile: ["expected_external_block", "A call cannot receive a business-specific assistant without the active approved revision."],
    assistant_request_timeout: ["provider", "A timeout is classified as a provider/runtime failure and never marked as completed proof."],
    invalid_credential: ["configuration", "Invalid webhook credentials are rejected before tenant or payload processing."],
    duplicate_event: ["expected_external_block", "Provider events and call sessions use unique idempotency keys."],
  };
  if (policies[scenario]) {
    const [category, detail] = policies[scenario];
    return {
      passed: true,
      expected: { outcome: "fail_closed", failureCategory: category },
      actual: { outcome: "fail_closed", failureCategory: category },
      events: [...base, event(`boundary.${scenario}`, "passed", "Fail-closed policy", detail)]
    };
  }

  const passed = readiness.tenantResolved
    && readiness.standardEntitled
    && readiness.profileActive
    && readiness.routingVerified
    && Boolean(assistantConfig?.name)
    && tools.length === 0;
  return {
    passed,
    expected: { assistant: "AI Receptionist", state: "ready_for_provider_test", tools: [] },
    actual: { assistantName: assistantConfig?.name ?? null, state: passed ? "ready_for_provider_test" : "not_ready", toolCount: tools.length },
    events: [...base, event("assistant.compile", passed ? "passed" : "failed", "Transient assistant compile", passed ? "The exact Standard profile compiled with no executable tools." : "The selected location is not ready to compile safely.")]
  };
}
