import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  TEMPLATE_VERSION,
  LOCKED_VERTICALS,
  SOURCE_DOC_PATH,
  SOURCE_DOC_HASH,
  hashSourceDocContent,
  VERTICAL_TEMPLATES,
  detectLikelyVertical,
  getVerticalTemplate
} from "../lib/profile-setup/vertical-templates.mjs";
import { validateVerticalTemplate, validateVerticalTemplateSet } from "../lib/profile-setup/template-schema.mjs";

const root = process.cwd();
async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// ─── VERSIONED CONTRACT: UNIQUE VERTICAL AND VERSION IDENTIFIERS ─────────────────

test("TEMPLATE_VERSION is a stable, non-empty version identifier", () => {
  assert.equal(typeof TEMPLATE_VERSION, "string");
  assert.ok(TEMPLATE_VERSION.length > 0);
});

test("only the three locked verticals exist: Restoration, HVAC, Plumbing", () => {
  assert.deepEqual(new Set(Object.keys(VERTICAL_TEMPLATES)), new Set(["restoration", "hvac", "plumbing"]));
  assert.deepEqual(new Set(LOCKED_VERTICALS), new Set(["restoration", "hvac", "plumbing"]));
});

test("every template's own key is unique and matches the map key it's stored under", () => {
  const keys = Object.entries(VERTICAL_TEMPLATES).map(([mapKey, template]) => {
    assert.equal(template.key, mapKey, `template stored under "${mapKey}" has mismatched key "${template.key}"`);
    return template.key;
  });
  assert.equal(new Set(keys).size, keys.length, "vertical keys must be unique");
});

// ─── SCHEMA VALIDATION: ALL THREE REAL TEMPLATES SATISFY THE CONTRACT ────────────

test("all three locked vertical templates individually satisfy the contract", () => {
  for (const [key, template] of Object.entries(VERTICAL_TEMPLATES)) {
    assert.doesNotThrow(() => validateVerticalTemplate(template), `${key} should satisfy the contract`);
  }
});

test("the full template set passes validateVerticalTemplateSet (module already self-validates at load, this re-confirms independently)", () => {
  assert.doesNotThrow(() => validateVerticalTemplateSet(VERTICAL_TEMPLATES));
});

test("required sections are present for services, FAQs, escalation, qualification, restricted promises, customization points, and reviewer checks", () => {
  for (const template of Object.values(VERTICAL_TEMPLATES)) {
    assert.ok(template.expectedServices.length > 0, "expectedServices (services)");
    assert.ok(template.commonFaqs.length > 0, "commonFaqs (FAQs)");
    assert.ok(template.escalation.scenarios.length > 0, "escalation.scenarios (escalation)");
    assert.ok(template.escalation.questions.length > 0, "escalation.questions (escalation)");
    assert.ok(template.leadQualificationFields.length > 0, "leadQualificationFields (qualification)");
    assert.ok(template.restrictedPromises.length > 0, "restrictedPromises (restricted promises)");
    assert.ok(template.customizationPoints.length > 0, "customizationPoints (customization points)");
    assert.ok(template.reviewerChecklist.length > 0, "reviewerChecklist (reviewer checks)");
  }
});

// ─── SCHEMA VALIDATION: THE VALIDATOR ACTUALLY REJECTS MALFORMED TEMPLATES ───────

function validTemplateFixture() {
  return {
    key: "test-vertical",
    label: "Test Vertical",
    keywords: ["test"],
    expectedServices: ["Test service"],
    commonFaqs: ["Test FAQ?"],
    escalation: { scenarios: ["Test scenario"], questions: ["Test question?"] },
    leadQualificationFields: ["Test field?"],
    restrictedPromises: ["Test promise"],
    customizationPoints: ["Test point"],
    reviewerChecklist: ["Test check"]
  };
}

test("validateVerticalTemplate rejects a template missing a required section", () => {
  for (const section of ["expectedServices", "commonFaqs", "leadQualificationFields", "restrictedPromises", "customizationPoints", "reviewerChecklist"]) {
    const broken = validTemplateFixture();
    delete broken[section];
    assert.throws(() => validateVerticalTemplate(broken), new RegExp(section));
  }
});

test("validateVerticalTemplate rejects an empty-array section (present but no content)", () => {
  const broken = validTemplateFixture();
  broken.expectedServices = [];
  assert.throws(() => validateVerticalTemplate(broken));
});

test("validateVerticalTemplate rejects missing or malformed escalation.scenarios/questions", () => {
  const missingScenarios = validTemplateFixture();
  delete missingScenarios.escalation.scenarios;
  assert.throws(() => validateVerticalTemplate(missingScenarios), /escalation\.scenarios/);

  const missingQuestions = validTemplateFixture();
  delete missingQuestions.escalation.questions;
  assert.throws(() => validateVerticalTemplate(missingQuestions), /escalation\.questions/);

  const noEscalationObject = validTemplateFixture();
  delete noEscalationObject.escalation;
  assert.throws(() => validateVerticalTemplate(noEscalationObject), /escalation/);
});

test("validateVerticalTemplate rejects a missing key or label", () => {
  const noKey = validTemplateFixture();
  delete noKey.key;
  assert.throws(() => validateVerticalTemplate(noKey), /key/);

  const noLabel = validTemplateFixture();
  delete noLabel.label;
  assert.throws(() => validateVerticalTemplate(noLabel), /label/);
});

test("validateVerticalTemplateSet rejects a template key that doesn't match its map key (the mechanism that guarantees uniqueness for this data shape — see template-schema.mjs's comment on why a separate duplicate-key scan would be unreachable dead code)", () => {
  const mismatched = { ...validTemplateFixture(), key: "wrong-key" };
  assert.throws(() => validateVerticalTemplateSet({ "test-vertical": mismatched }), /mismatched key/);
});

// ─── DETERMINISTIC VERTICAL LOOKUP/MATCHING ────────────────────────────────────

test("detectLikelyVertical is deterministic — same input always produces the same output", () => {
  const text = "We offer plumbing and drain cleaning services";
  const first = detectLikelyVertical(text);
  const second = detectLikelyVertical(text);
  assert.deepEqual(first, second);
});

test("detectLikelyVertical matches plumbing-specific text", () => {
  assert.deepEqual(detectLikelyVertical("Drain cleaning and water heater repair"), ["plumbing"]);
});

test("detectLikelyVertical matches HVAC-specific text", () => {
  assert.deepEqual(detectLikelyVertical("Furnace repair and duct cleaning"), ["hvac"]);
});

test("detectLikelyVertical matches restoration-specific text", () => {
  assert.deepEqual(detectLikelyVertical("24/7 water damage and mold remediation"), ["restoration"]);
});

test("detectLikelyVertical returns multiple verticals when text spans more than one", () => {
  const matches = detectLikelyVertical("We offer plumbing and HVAC furnace repair services");
  assert.deepEqual(new Set(matches), new Set(["plumbing", "hvac"]));
});

test("detectLikelyVertical returns no matches for unrelated text — it never forces a guess", () => {
  assert.deepEqual(detectLikelyVertical("Graphic design and branding services"), []);
});

test("getVerticalTemplate returns the matching template or null for an unknown key", () => {
  assert.equal(getVerticalTemplate("plumbing").key, "plumbing");
  assert.equal(getVerticalTemplate("not-a-real-vertical"), null);
});

// ─── GUIDANCE, NOT FACT: STRUCTURAL SAFEGUARDS ─────────────────────────────────

test("detection is a separate function from template content — detecting a vertical never returns template facts, only a key", () => {
  const result = detectLikelyVertical("plumbing services");
  assert.deepEqual(result, ["plumbing"]);
  // detectLikelyVertical's return type is a plain array of key strings —
  // asserting here that it cannot structurally leak expectedServices/FAQs/etc.
  // the way a single combined "detect and describe" function might.
  for (const item of result) assert.equal(typeof item, "string");
});

test("the module's header explicitly documents the guidance-vs-fact distinction and the runtime tables this must never touch", async () => {
  const src = await readSource("lib", "profile-setup", "vertical-templates.mjs");
  assert.match(src, /GUIDANCE, NOT FACT/);
  assert.match(src, /never a claim about what any specific/);
  assert.doesNotMatch(src, /ai_knowledge_sources\.insert|from\("ai_knowledge_sources"\)\.insert/);
});

// ─── ISOLATION: NO PRODUCTION PROFILE OR RUNTIME BEHAVIOR CHANGES ─────────────────
// Phase 1 ships zero integration points. This is the test that would fail if
// that were ever silently violated — a deliberate tripwire, not a formality.
//
// THIS IS A PHASE 1 GUARD, NOT A PERMANENT ARCHITECTURAL RULE. It is
// deliberately blunt ("nothing may import this module at all") because
// nothing should import it yet. Once a later phase intentionally wires
// components/onboarding-form.tsx (or wherever the confirmation UI lands) to
// lib/profile-setup, this test's premise becomes false by design and it
// must be REPLACED — not deleted, not loosened — with a narrower permanent
// boundary test proving the actual invariant that matters:
// unconfirmed/suggested facts can never reach `business_ai_profiles.
// approved_revision_id`, `ai_knowledge_sources`, or the live answer engine
// without explicit customer confirmation in between. The goal was never
// "nothing may import this module" — it's "template suggestions cannot
// silently become business facts." See the Phase 2 identity spike section
// of the plan (snug-mixing-sutherland.md) for when this swap happens.

test("no existing profile, onboarding, runtime, or pre-screen file imports lib/profile-setup — Phase 1 is fully isolated", async () => {
  const filesToCheck = [
    ["lib", "profile.ts"],
    ["lib", "profile-schema.ts"],
    ["app", "actions", "profile.ts"],
    ["app", "actions", "onboarding.ts"],
    ["components", "profile-editor.tsx"],
    ["components", "onboarding-form.tsx"],
    ["lib", "ai-front-desk", "answer-engine.ts"],
    ["lib", "ai-front-desk", "inbound-answer.ts"],
    ["lib", "profile-prescreen", "vertical-rules.mjs"],
    ["lib", "profile", "prescreen.ts"]
  ];
  for (const parts of filesToCheck) {
    const src = await readSource(...parts);
    assert.doesNotMatch(src, /profile-setup/, `${parts.join("/")} must not reference lib/profile-setup yet (Phase 1 is isolated)`);
  }
});

test("no existing migration references a profile_fact_provenance table — that's Phase 2, not shipped yet", async () => {
  const { readdir } = await import("node:fs/promises");
  const migrationsDir = path.join(root, "supabase", "migrations");
  const files = await readdir(migrationsDir);
  for (const file of files) {
    if (!file.endsWith(".sql")) continue;
    const src = await readFile(path.join(migrationsDir, file), "utf8");
    assert.doesNotMatch(src, /profile_fact_provenance/, `${file} must not reference profile_fact_provenance (Phase 2 work, not yet started)`);
  }
});

// ─── DRIFT PREVENTION: STRUCTURED TEMPLATES VS. THE SOURCE MARKDOWN DOC ──────────

test("docs/vertical-review-templates.md still matches the pinned SOURCE_DOC_HASH — if this fails, review the doc's changes and update both the templates and the hash together", async () => {
  const content = await readSource(SOURCE_DOC_PATH);
  const actualHash = hashSourceDocContent(content);
  assert.equal(
    actualHash,
    SOURCE_DOC_HASH,
    "docs/vertical-review-templates.md changed since lib/profile-setup/vertical-templates.mjs was last synced to it. " +
    "Review what changed, update the structured templates to match if needed, then update SOURCE_DOC_HASH to the new hash to acknowledge the sync."
  );
});

test("SOURCE_DOC_PATH points at the real file this module is meant to stay in sync with", async () => {
  // Fails with a clear ENOENT-style error if the path is ever wrong, rather
  // than the hash test failing for a confusing reason.
  await assert.doesNotReject(readSource(SOURCE_DOC_PATH));
});
