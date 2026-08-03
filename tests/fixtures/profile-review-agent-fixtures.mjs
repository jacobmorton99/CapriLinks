import {
  PROFILE_REVIEW_CONTRACT_VERSION,
  PROFILE_REVIEW_INPUT_SCHEMA_VERSION,
  PROFILE_REVIEW_MODEL,
  PROFILE_REVIEW_OUTPUT_SCHEMA_VERSION,
  PROFILE_REVIEW_PROMPT_VERSION,
  PROFILE_REVIEW_PROVIDER,
  PROFILE_REVIEW_REASONING_EFFORT,
  PROFILE_REVIEW_RULES_VERSION,
  canonicalJson,
  parseProfileReviewRuntimeConfiguration,
  sha256Hex
} from "../../lib/profile-review-agent/contract.mjs";

export const PROFILE_REVIEW_IDS = Object.freeze({
  runId: "10000000-0000-4000-8000-000000000001",
  leaseToken: "10000000-0000-4000-8000-000000000002",
  dispatchToken: "10000000-0000-4000-8000-000000000007",
  profileRevisionId: "10000000-0000-4000-8000-000000000003",
  businessAiProfileId: "10000000-0000-4000-8000-000000000004",
  organizationId: "10000000-0000-4000-8000-000000000005",
  locationId: "10000000-0000-4000-8000-000000000006"
});

export const PROFILE_REVIEW_SAFETY_SECRET =
  "local-phase-three-safety-secret-with-at-least-32-characters";

export function makeRuntimeConfiguration(overrides = {}) {
  return parseProfileReviewRuntimeConfiguration({
    NODE_ENV: "test",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    PROFILE_REVIEW_AGENT_MODE: "shadow",
    PROFILE_REVIEW_AGENT_ENVIRONMENT: "development",
    PROFILE_REVIEW_AGENT_PROVIDER: "openai",
    PROFILE_REVIEW_AGENT_MODEL: "gpt-5.6-terra",
    PROFILE_REVIEW_AGENT_REASONING_EFFORT: "medium",
    PROFILE_REVIEW_AGENT_MAX_OUTPUT_TOKENS: "12000",
    PROFILE_REVIEW_AGENT_REQUEST_TIMEOUT_MS: "60000",
    PROFILE_REVIEW_AGENT_AUTOMATIC_FALLBACK: "false",
    PROFILE_REVIEW_OPENAI_API_KEY: "mock-only-never-sent",
    PROFILE_REVIEW_AGENT_SAFETY_HMAC_SECRET:
      PROFILE_REVIEW_SAFETY_SECRET,
    ...overrides
  });
}

const VERTICAL_SERVICE = Object.freeze({
  restoration: {
    name: "Water damage restoration",
    description:
      "On-site assessment, extraction, drying, and documented restoration planning."
  },
  hvac: {
    name: "HVAC diagnostics",
    description:
      "On-site diagnosis for heating and air conditioning systems."
  },
  plumbing: {
    name: "Plumbing inspection",
    description:
      "On-site inspection of drains, fixtures, and water heaters."
  }
});

export function makeNormalizedProfile(
  vertical = "restoration",
  overrides = {}
) {
  const service =
    VERTICAL_SERVICE[vertical] ?? VERTICAL_SERVICE.restoration;
  return {
    business_name: `Synthetic ${vertical} profile`,
    primary_goal:
      "Help staff collect complete intake information for human follow-up.",
    greeting:
      "Thank you for calling. I can collect details for our team to review.",
    business_information: {
      legalName: "Synthetic Test Company LLC",
      websiteUrl: "https://invalid.example/profile-fixture",
      phone: "+1 555 010 0100",
      address: "100 Test Way"
    },
    hours: [
      { day: "Monday-Friday", value: "8:00 AM-5:00 PM" }
    ],
    services: [{ ...service }],
    service_areas: [{ name: "Synthetic County" }],
    faqs: [
      {
        question: "What happens after I call?",
        answer:
          "A staff member reviews the intake and confirms the next step."
      }
    ],
    policies: [
      {
        name: "Estimates",
        description:
          "Pricing and availability require review by an authorized staff member."
      }
    ],
    staff_directory: [
      {
        name: "Synthetic Dispatcher",
        role: "Dispatcher",
        email: "dispatcher@invalid.example",
        phone: "+1 555 010 0101"
      }
    ],
    communication_rules: [
      "Collect contact preferences and make no promise of service availability."
    ],
    escalation_rules: [
      "Route urgent safety concerns to an authorized human immediately."
    ],
    lead_qualification_rules: [
      "Collect the service address and a short description of the issue."
    ],
    workflow_rules: [
      "Create an internal intake for human review only."
    ],
    scheduling_rules: [
      "A staff member confirms all appointment times."
    ],
    crm_rules: [
      "Record only customer-provided facts in the approved CRM fields."
    ],
    knowledge_sources: [
      {
        name: "Synthetic service guide",
        type: "document",
        status: "reviewed",
        url: "https://invalid.example/never-fetch",
        content: "This excluded fixture content must never be sent."
      }
    ],
    ...overrides
  };
}

export function makeClaimedSource({
  vertical = "restoration",
  profileOverrides = {},
  identityOverrides = {}
} = {}) {
  const normalizedProfile = makeNormalizedProfile(
    vertical,
    profileOverrides
  );
  return {
    profileRevisionId: PROFILE_REVIEW_IDS.profileRevisionId,
    businessAiProfileId: PROFILE_REVIEW_IDS.businessAiProfileId,
    organizationId: PROFILE_REVIEW_IDS.organizationId,
    locationId: PROFILE_REVIEW_IDS.locationId,
    revisionVersion: 7,
    submittedAt: "2026-07-28T12:00:00.000Z",
    normalizedProfile,
    inputSnapshotSha256: sha256Hex(canonicalJson(normalizedProfile)),
    ...identityOverrides
  };
}

export function makeClaim({
  source = makeClaimedSource(),
  configuration = makeRuntimeConfiguration(),
  overrides = {}
} = {}) {
  return {
    run_id: PROFILE_REVIEW_IDS.runId,
    lease_token: PROFILE_REVIEW_IDS.leaseToken,
    lease_expires_at: "2099-07-28T12:05:00.000Z",
    attempt_number: 1,
    environment: "development",
    profile_revision_id: source.profileRevisionId,
    business_ai_profile_id: source.businessAiProfileId,
    organization_id: source.organizationId,
    location_id: source.locationId,
    revision_version: source.revisionVersion,
    input_snapshot_sha256: source.inputSnapshotSha256,
    configuration_fingerprint: configuration.configurationFingerprint,
    provider: PROFILE_REVIEW_PROVIDER,
    requested_model: PROFILE_REVIEW_MODEL,
    reasoning_effort: PROFILE_REVIEW_REASONING_EFFORT,
    max_output_tokens: 12_000,
    store_enabled: false,
    tools_enabled: false,
    automatic_fallback_enabled: false,
    contract_version: PROFILE_REVIEW_CONTRACT_VERSION,
    prompt_version: PROFILE_REVIEW_PROMPT_VERSION,
    input_schema_version: PROFILE_REVIEW_INPUT_SCHEMA_VERSION,
    output_schema_version: PROFILE_REVIEW_OUTPUT_SCHEMA_VERSION,
    rules_version: PROFILE_REVIEW_RULES_VERSION,
    ...overrides
  };
}

export function makeModelOutput(findings = [], overrides = {}) {
  return {
    assessment_summary:
      "The structured profile was reviewed for human follow-up.",
    finding_limit_reached: false,
    findings,
    ...overrides
  };
}

export function makeSemanticPolicyFinding(overrides = {}) {
  return {
    code: "unclear_policy_or_rule",
    issue_kind: "unclear_information",
    category: "policy",
    severity: "warning",
    vertical: "universal",
    title: "Estimate policy needs clarification",
    explanation:
      "The estimate policy does not identify who confirms the final amount.",
    requested_correction:
      "State which authorized staff role confirms the final estimate.",
    requires_human_confirmation: false,
    primary_field_ref: "/policies/0/description",
    related_field_refs: [],
    evidence: [
      {
        kind: "quoted_text",
        field_ref: "/policies/0/description",
        excerpt: "Pricing and availability require review"
      }
    ],
    ...overrides
  };
}

export function makeProviderResult(output = makeModelOutput()) {
  return {
    provider: "openai",
    providerResponseId: "resp_mock_profile_review_001",
    requestedModel: PROFILE_REVIEW_MODEL,
    actualModel: PROFILE_REVIEW_MODEL,
    output,
    usage: {
      inputTokens: 250,
      cachedInputTokens: 0,
      outputTokens: 100,
      reasoningTokens: 25,
      totalTokens: 350
    }
  };
}

export function makeFakeRepository(source = makeClaimedSource()) {
  const calls = [];
  const repository = {
    calls,
    async reconcileExpired(...args) {
      calls.push(["reconcileExpired", ...args]);
      return 0;
    },
    async claim(...args) {
      calls.push(["claim", ...args]);
      return [];
    },
    async loadClaimedSource(...args) {
      calls.push(["loadClaimedSource", ...args]);
      return source;
    },
    async recordInput(...args) {
      calls.push(["recordInput", ...args]);
      return PROFILE_REVIEW_IDS.runId;
    },
    async renewLease(...args) {
      calls.push(["renewLease", ...args]);
      return new Date().toISOString();
    },
    async acquireProviderFence(...args) {
      calls.push(["acquireProviderFence", ...args]);
      return PROFILE_REVIEW_IDS.dispatchToken;
    },
    async cancel(...args) {
      calls.push(["cancel", ...args]);
      return PROFILE_REVIEW_IDS.runId;
    },
    async fail(...args) {
      calls.push(["fail", ...args]);
      return PROFILE_REVIEW_IDS.runId;
    },
    async complete(...args) {
      calls.push(["complete", ...args]);
      return PROFILE_REVIEW_IDS.runId;
    }
  };
  return repository;
}

export function makeFakeProvider({
  result = makeProviderResult(),
  error = null
} = {}) {
  const calls = [];
  return {
    name: "openai",
    calls,
    isConfigured() {
      return true;
    },
    async review(...args) {
      calls.push(args);
      if (error) throw error;
      return result;
    }
  };
}
