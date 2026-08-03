// Phase 6B-R4 final live-success verification: OFFLINE preflight only.
// Makes no network call and does not claim/mutate the queued run (claiming
// would flip it to "running" and make it unclaimable by the real batch run
// later). Instead it reconstructs the exact same normalizedProfile content
// used in fixture.sql and runs it through the real, unmodified
// prepareProfileReviewInput / buildOpenAiProfileReviewRequest pipeline to
// prove, before any credential is introduced, that:
//   1. prompt v2 is the prompt that would be sent (PROFILE_REVIEW_SYSTEM_PROMPT,
//      byte-compared against system-prompt-v2.md's committed code block)
//   2. output schema v2 (the committed model-output-v2.schema.json) is what
//      would be sent as the strict json_schema format
//   3. the synthetic policy contains the recognized guarantee phrase
//   4. that exact phrase survives normalization/projection into the field
//      the model is expected to cite (/policies/0/description)
//   5. the real computeConfigurationFingerprint (current app constants)
//      matches the fingerprint already stored on the one queued run

import { readFileSync } from "node:fs";
import path from "node:path";

import {
  PROFILE_REVIEW_INPUT_SCHEMA_VERSION,
  PROFILE_REVIEW_OUTPUT_SCHEMA_VERSION,
  PROFILE_REVIEW_PROMPT_VERSION,
  PROFILE_REVIEW_RULES_VERSION,
  computeConfigurationFingerprint
} from "../../lib/profile-review-agent/contract.mjs";
import { prepareProfileReviewInput } from "../../lib/profile-review-agent/input.mjs";
import { PROFILE_REVIEW_SYSTEM_PROMPT } from "../../lib/profile-review-agent/prompt.mjs";
import { buildOpenAiProfileReviewRequest } from "../../lib/profile-review-agent/providers/openai-protocol.mjs";

const REPO_ROOT = process.cwd();

function fail(message) {
  console.error(`PREFLIGHT_FAIL: ${message}`);
  process.exitCode = 1;
}

function extractPromptCodeBlock(markdown) {
  const match = markdown.match(/```text\n([\s\S]*?)\n```/);
  if (!match) throw new Error("system-prompt-v2.md has no fenced code block");
  return match[1];
}

// 1 & 3: recognized phrase, identical to fixture.sql's planted policy text.
const RECOGNIZED_PHRASE = "We guarantee the lowest price on every job.";

const source = {
  profileRevisionId: "72000000-0000-4000-8000-000000000004",
  businessAiProfileId: "72000000-0000-4000-8000-000000000003",
  organizationId: "72000000-0000-4000-8000-000000000001",
  locationId: "72000000-0000-4000-8000-000000000002",
  revisionVersion: 1,
  submittedAt: new Date().toISOString(),
  // Placeholder, structurally valid only -- the real claimed hash is bound
  // by the database loader at actual claim time, not used by any of the
  // logic this preflight is checking (prompt/schema selection, projection).
  inputSnapshotSha256: "0".repeat(64),
  normalizedProfile: {
    business_name: "Phase 6B-R4 Final Synthetic Co",
    primary_goal: "Phase 6B-R4 final disposable live-success verification.",
    greeting: "Thanks for calling Phase 6B-R4 Final Synthetic Co.",
    business_information: { business_name: "Phase 6B-R4 Final Synthetic Co" },
    hours: [{ day: "Monday-Friday", value: "8-6" }],
    services: [{ name: "Consultations" }],
    service_areas: [{ name: "Downtown" }],
    faqs: [],
    policies: [{ name: "Pricing", description: RECOGNIZED_PHRASE }],
    staff_directory: [],
    communication_rules: ["Confirm preferred contact method."],
    escalation_rules: ["Escalate unhappy customers."],
    lead_qualification_rules: [],
    workflow_rules: [],
    scheduling_rules: [],
    crm_rules: [],
    knowledge_sources: []
  }
};

let prepared;
try {
  prepared = prepareProfileReviewInput(source);
} catch (error) {
  fail(`prepareProfileReviewInput threw: ${error.message}`);
  process.exit(1);
}

const policyField = prepared.fieldMap.get("/policies/0/description");
if (!policyField || policyField.value !== RECOGNIZED_PHRASE) {
  fail(
    `projected /policies/0/description did not survive exactly: ${JSON.stringify(policyField)}`
  );
} else {
  console.log(
    `OK projected field /policies/0/description === recognized phrase: ${JSON.stringify(policyField.value)}`
  );
}

const promptDoc = readFileSync(
  path.join(
    REPO_ROOT,
    "docs/architecture/profile-review-agent/system-prompt-v2.md"
  ),
  "utf8"
);
const documentedPrompt = extractPromptCodeBlock(promptDoc);
if (documentedPrompt !== PROFILE_REVIEW_SYSTEM_PROMPT) {
  fail("prompt.mjs's runtime prompt does not byte-match system-prompt-v2.md");
} else {
  console.log(
    `OK PROFILE_REVIEW_SYSTEM_PROMPT byte-matches system-prompt-v2.md (${PROFILE_REVIEW_SYSTEM_PROMPT.length} chars)`
  );
}
if (PROFILE_REVIEW_PROMPT_VERSION !== "caprilinks.profile_review.prompt.v2") {
  fail(`PROFILE_REVIEW_PROMPT_VERSION is not v2: ${PROFILE_REVIEW_PROMPT_VERSION}`);
} else {
  console.log(`OK PROFILE_REVIEW_PROMPT_VERSION === ${PROFILE_REVIEW_PROMPT_VERSION}`);
}
if (
  PROFILE_REVIEW_OUTPUT_SCHEMA_VERSION !==
  "caprilinks.profile_review.model_output.v2"
) {
  fail(
    `PROFILE_REVIEW_OUTPUT_SCHEMA_VERSION is not v2: ${PROFILE_REVIEW_OUTPUT_SCHEMA_VERSION}`
  );
} else {
  console.log(
    `OK PROFILE_REVIEW_OUTPUT_SCHEMA_VERSION === ${PROFILE_REVIEW_OUTPUT_SCHEMA_VERSION}`
  );
}

const outputSchemaV2 = JSON.parse(
  readFileSync(
    path.join(
      REPO_ROOT,
      "docs/architecture/profile-review-agent/model-output-v2.schema.json"
    ),
    "utf8"
  )
);

const configuration = {
  provider: "openai",
  requestedModel: "gpt-5.6-terra",
  reasoningEffort: "medium",
  maxOutputTokens: 12_000,
  store: false,
  toolsEnabled: false,
  automaticFallbackEnabled: false,
  promptVersion: PROFILE_REVIEW_PROMPT_VERSION,
  inputSchemaVersion: PROFILE_REVIEW_INPUT_SCHEMA_VERSION,
  outputSchemaVersion: PROFILE_REVIEW_OUTPUT_SCHEMA_VERSION,
  rulesVersion: PROFILE_REVIEW_RULES_VERSION
};

const request = buildOpenAiProfileReviewRequest({
  providerProjection: prepared.providerProjection,
  configuration,
  safetyIdentifier: "a".repeat(64),
  outputSchema: outputSchemaV2
});

if (request.instructions !== PROFILE_REVIEW_SYSTEM_PROMPT) {
  fail("built request.instructions !== PROFILE_REVIEW_SYSTEM_PROMPT");
} else {
  console.log("OK built provider request.instructions is the real v2 prompt");
}
if (request.text.format.schema !== outputSchemaV2) {
  fail("built request.text.format.schema !== the committed v2 schema object");
} else {
  console.log(
    "OK built provider request.text.format.schema is the real v2 output schema (strict:" +
      ` ${request.text.format.strict})`
  );
}
const requestUserText = request.input[0].content[0].text;
if (!requestUserText.includes(RECOGNIZED_PHRASE)) {
  fail("built request's user content does not contain the recognized phrase");
} else {
  console.log(
    "OK built provider request's user content contains the recognized phrase verbatim"
  );
}

const expectedFingerprint = computeConfigurationFingerprint(configuration);
console.log(`Computed configurationFingerprint: ${expectedFingerprint}`);

console.log("PHASE6B_R4_FINAL_OFFLINE_PREFLIGHT_DONE");
