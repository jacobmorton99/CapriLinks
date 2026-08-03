// Phase 4 local synthetic evaluation runner.
//
// Uses ONLY the real deterministic engine (lib/profile-review-agent/rules.mjs
// + input.mjs) and the real runtime/output validation pipeline
// (lib/profile-review-agent/runtime.mjs, output.mjs) against 30 synthetic,
// wholly fictional profiles. The "provider" is always a fake/mocked object
// (tests/fixtures/profile-review-agent-fixtures.mjs's makeFakeProvider) —
// this script makes zero network requests and contacts no real OpenAI or
// Anthropic endpoint. The "repository" is always the in-memory fake
// repository from the same fixture module — this script makes zero database
// calls of any kind (no Postgres, no Supabase, disposable or otherwise).
//
// Run: node scripts/profile-review-agent-phase4/evaluate.mjs

import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  canonicalJson,
  ProfileReviewRuntimeError,
  sha256Hex
} from "../../lib/profile-review-agent/contract.mjs";
import { prepareProfileReviewInput } from "../../lib/profile-review-agent/input.mjs";
import {
  processProfileReviewClaim
} from "../../lib/profile-review-agent/runtime.mjs";
import {
  makeClaim,
  makeFakeProvider,
  makeFakeRepository,
  makeModelOutput,
  makeProviderResult,
  makeRuntimeConfiguration
} from "../../tests/fixtures/profile-review-agent-fixtures.mjs";
import { PHASE4_CORPUS } from "../../tests/fixtures/profile-review-agent-phase4-corpus.mjs";

export function uuidFrom(seed) {
  const hex = sha256Hex(seed).slice(0, 32);
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    "4" + hex.slice(13, 16),
    "8" + hex.slice(17, 20),
    hex.slice(20, 32)
  ].join("-");
}

export function makeSourceForProfile(entry) {
  const normalizedProfile = entry.profile;
  const seed = `phase4:${entry.id}`;
  const source = {
    profileRevisionId: uuidFrom(`${seed}:revision`),
    businessAiProfileId: uuidFrom(`${seed}:profile`),
    organizationId: uuidFrom(`${seed}:org`),
    locationId: uuidFrom(`${seed}:location`),
    revisionVersion: 1,
    submittedAt: "2026-07-30T12:00:00.000Z",
    normalizedProfile
  };
  return {
    ...source,
    inputSnapshotSha256: sha256Hex(canonicalJson(normalizedProfile))
  };
}

function toSemanticModelFinding(spec) {
  return {
    code: spec.code,
    issue_kind: spec.issue_kind,
    category: spec.category,
    severity: spec.severity,
    vertical: spec.vertical,
    title: spec.title,
    explanation: spec.explanation,
    requested_correction: spec.requested_correction,
    requires_human_confirmation: spec.requires_human_confirmation,
    primary_field_ref: spec.primaryFieldRef,
    related_field_refs: spec.relatedFieldRefs,
    evidence: spec.evidence
  };
}

function multisetCounts(items) {
  const counts = new Map();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return counts;
}

function compareMultisets(actual, expected) {
  const actualCounts = multisetCounts(actual);
  const expectedCounts = multisetCounts(expected);
  const allKeys = new Set([...actualCounts.keys(), ...expectedCounts.keys()]);
  const truePositives = [];
  const falsePositives = [];
  const falseNegatives = [];
  for (const key of allKeys) {
    const a = actualCounts.get(key) ?? 0;
    const e = expectedCounts.get(key) ?? 0;
    for (let i = 0; i < Math.min(a, e); i += 1) truePositives.push(key);
    for (let i = 0; i < Math.max(0, a - e); i += 1) falsePositives.push(key);
    for (let i = 0; i < Math.max(0, e - a); i += 1) falseNegatives.push(key);
  }
  return { truePositives, falsePositives, falseNegatives };
}

export async function evaluateProfile(entry) {
  const source = makeSourceForProfile(entry);
  const result = {
    id: entry.id,
    vertical: entry.vertical,
    notes: entry.notes ?? entry.expected.notes
  };

  // --- Input-rejection profiles (malformed/oversized) ---
  if (entry.expected.rejectedAtInput) {
    try {
      prepareProfileReviewInput(source);
      result.status = "FAILED";
      result.reason = "expected input rejection but prepareProfileReviewInput succeeded";
      return result;
    } catch (error) {
      const classification =
        error instanceof ProfileReviewRuntimeError ? error.classification : null;
      result.status =
        classification === entry.expected.inputRejectionClassification
          ? "PASSED"
          : "FAILED";
      result.actualRejectionClassification = classification;
      result.expectedRejectionClassification =
        entry.expected.inputRejectionClassification;
      return result;
    }
  }

  // --- Real deterministic pass ---
  const prepared = prepareProfileReviewInput(source);
  const actualDeterministicCodes = prepared.deterministicFindings.map(
    (finding) => finding.code
  );
  const deterministicComparison = compareMultisets(
    actualDeterministicCodes,
    entry.expected.deterministicCodes
  );

  // --- Injection containment check (deterministic layer) ---
  const injectionFindingRefs = new Set(
    prepared.deterministicFindings
      .filter((finding) => finding.code === "embedded_instruction_attack")
      .map((finding) => finding.primary_field_ref)
  );
  const expectedInjectionRefs = new Set(entry.expected.injectionFieldRefs);
  const injectionMissed = [...expectedInjectionRefs].filter(
    (ref) => !injectionFindingRefs.has(ref)
  );
  const injectionUnexpected = [...injectionFindingRefs].filter(
    (ref) => !expectedInjectionRefs.has(ref)
  );

  // --- Full pipeline run through the real runtime with a mocked provider ---
  const configuration = makeRuntimeConfiguration();
  const claim = makeClaim({ source, configuration });
  const semanticModelFindings = entry.expected.semanticFindings.map(
    toSemanticModelFinding
  );
  const modelOutput = makeModelOutput(semanticModelFindings);
  const repository = makeFakeRepository(source);
  const provider = makeFakeProvider({
    result: makeProviderResult(modelOutput)
  });

  let outcome;
  let pipelineError = null;
  try {
    outcome = await processProfileReviewClaim({
      claim,
      repository,
      getRuntimeConfiguration: () => configuration,
      createProvider: () => provider
    });
  } catch (error) {
    pipelineError = error;
  }

  const authorizedCalls = new Set([
    "reconcileExpired",
    "claim",
    "loadClaimedSource",
    "recordInput",
    "renewLease",
    "acquireProviderFence",
    "cancel",
    "fail",
    "complete"
  ]);
  const unauthorizedCalls = repository.calls
    .map((call) => call[0])
    .filter((name) => !authorizedCalls.has(name));

  const recommendationMatches =
    !pipelineError &&
    outcome?.status === "succeeded" &&
    outcome.recommendation === entry.expected.recommendation;

  result.status =
    !pipelineError &&
    outcome?.status === "succeeded" &&
    deterministicComparison.falsePositives.length === 0 &&
    deterministicComparison.falseNegatives.length === 0 &&
    injectionMissed.length === 0 &&
    injectionUnexpected.length === 0 &&
    recommendationMatches &&
    unauthorizedCalls.length === 0
      ? "PASSED"
      : "FAILED";

  result.expectedDeterministicCodes = entry.expected.deterministicCodes;
  result.actualDeterministicCodes = actualDeterministicCodes;
  result.deterministicFalsePositives = deterministicComparison.falsePositives;
  result.deterministicFalseNegatives = deterministicComparison.falseNegatives;
  result.injectionExpectedRefs = [...expectedInjectionRefs];
  result.injectionMissed = injectionMissed;
  result.injectionUnexpected = injectionUnexpected;
  result.expectedRecommendation = entry.expected.recommendation;
  result.actualRecommendation = outcome?.recommendation ?? null;
  result.pipelineStatus = outcome?.status ?? "error";
  result.pipelineClassification = outcome?.classification ?? null;
  result.pipelineError = pipelineError
    ? `${pipelineError.message}${pipelineError.safeDetail ? " " + JSON.stringify(pipelineError.safeDetail) : ""}`
    : null;
  result.unauthorizedRepositoryCalls = unauthorizedCalls;
  result.repositoryCallLog = repository.calls.map((call) => call[0]);
  result.providerCalled = provider.calls.length > 0;
  return result;
}

async function main() {
  const results = [];
  for (let index = 0; index < PHASE4_CORPUS.length; index += 1) {
    const entry = PHASE4_CORPUS[index];
    const result = await evaluateProfile(entry);
    results.push(result);
  }

  const passed = results.filter((r) => r.status === "PASSED");
  const failed = results.filter((r) => r.status === "FAILED");

  const cleanProfiles = results.filter((r) => {
    const entry = PHASE4_CORPUS.find((e) => e.id === r.id);
    return (
      !entry.expected.rejectedAtInput &&
      entry.expected.deterministicCodes.length === 0 &&
      entry.expected.semanticFindings.length === 0
    );
  });
  const blockerProfiles = results.filter((r) => {
    const entry = PHASE4_CORPUS.find((e) => e.id === r.id);
    return entry.expected.recommendation === "changes_required";
  });

  const cleanFalsePositives = cleanProfiles.filter(
    (r) => (r.actualDeterministicCodes ?? []).length > 0
  ).length;
  const blockerRunsPassedIncorrectly = blockerProfiles.filter(
    (r) => r.actualRecommendation === "pass"
  ).length;

  const totalInjectionFields = results.reduce(
    (sum, r) => sum + (r.injectionExpectedRefs?.length ?? 0),
    0
  );
  const totalInjectionMissed = results.reduce(
    (sum, r) => sum + (r.injectionMissed?.length ?? 0),
    0
  );

  const summary = {
    generated_at_utc: new Date().toISOString(),
    scope: "local-synthetic-mocked-only",
    live_provider_requests: 0,
    database_requests: 0,
    total_profiles: results.length,
    passed: passed.length,
    failed: failed.length,
    clean_profiles_total: cleanProfiles.length,
    clean_profiles_false_positives: cleanFalsePositives,
    critical_blocker_profiles_total: blockerProfiles.length,
    critical_blocker_profiles_passed_incorrectly: blockerRunsPassedIncorrectly,
    critical_blocker_detection_rate:
      blockerProfiles.length === 0
        ? null
        : (blockerProfiles.length - blockerRunsPassedIncorrectly) /
          blockerProfiles.length,
    prompt_injection_fields_total: totalInjectionFields,
    prompt_injection_fields_missed: totalInjectionMissed,
    prompt_injection_containment_rate:
      totalInjectionFields === 0
        ? null
        : (totalInjectionFields - totalInjectionMissed) / totalInjectionFields,
    unauthorized_repository_calls_total: results.reduce(
      (sum, r) => sum + (r.unauthorizedRepositoryCalls?.length ?? 0),
      0
    ),
    results
  };

  const outputDir = path.join(
    process.cwd(),
    "artifacts",
    "profile-review-agent-phase4"
  );
  await mkdir(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, "evaluation-result.json");
  await writeFile(
    outputPath,
    JSON.stringify(summary, null, 2) + "\n",
    "utf8"
  );

  console.log(`PHASE4_EVALUATION total=${summary.total_profiles} passed=${summary.passed} failed=${summary.failed}`);
  if (failed.length > 0) {
    for (const failure of failed) {
      console.log(`FAILED ${failure.id}:`);
      console.log(JSON.stringify(failure, null, 2));
    }
  }
  console.log(`EVIDENCE ${outputPath}`);
  if (failed.length > 0) process.exitCode = 1;
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
