import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import Ajv from "ajv";

import { PROFILE_REVIEW_FINDING_RULES } from "../lib/profile-review-agent/rules.mjs";
import { generateOutputSchemaV2 } from "../scripts/profile-review-agent-output-schema/generate-output-schema-v2.mjs";

const root = process.cwd();
const SCHEMA_PATH = path.join(
  root,
  "docs",
  "architecture",
  "profile-review-agent",
  "model-output-v2.schema.json"
);
const GENERATOR_PATH = path.join(
  root,
  "scripts",
  "profile-review-agent-output-schema",
  "generate-output-schema-v2.mjs"
);

const committedSchema = JSON.parse(readFileSync(SCHEMA_PATH, "utf8"));

function findingsItemSchema(schema) {
  return schema.properties.findings.items;
}

function branchesByCode(schema) {
  const map = new Map();
  for (const branch of findingsItemSchema(schema).anyOf) {
    map.set(branch.properties.code.enum[0], branch);
  }
  return map;
}

const codes = Object.keys(PROFILE_REVIEW_FINDING_RULES);

function baseFindingFields(overrides = {}) {
  return {
    title: "Synthetic test finding",
    explanation: "Synthetic explanation for offline schema validation.",
    requested_correction: "Confirm with an authorized staff member.",
    requires_human_confirmation: false,
    primary_field_ref: "/policies/0/description",
    related_field_refs: [],
    evidence: [
      {
        kind: "quoted_text",
        field_ref: "/policies/0/description",
        excerpt: "synthetic excerpt"
      }
    ],
    ...overrides
  };
}

function validFindingFor(code) {
  const rule = PROFILE_REVIEW_FINDING_RULES[code];
  return {
    code,
    issue_kind: rule.issueKinds[0],
    category: rule.categories[0],
    severity: rule.severities[0],
    vertical: rule.verticals[0],
    ...baseFindingFields()
  };
}

// --- Schema/rules parity -----------------------------------------------

test("the committed v2 schema exactly matches what the generator produces from PROFILE_REVIEW_FINDING_RULES", () => {
  assert.deepEqual(committedSchema, generateOutputSchemaV2());
});

test("the generator's own --check mode passes against the committed file", () => {
  // Runs the generator as a real subprocess in check mode, catching
  // whitespace/formatting drift a parsed deepEqual would not.
  const output = execFileSync(
    process.execPath,
    [GENERATOR_PATH, "--check"],
    { encoding: "utf8" }
  );
  assert.match(output, /matches PROFILE_REVIEW_FINDING_RULES/);
});

test("every finding code has exactly one anyOf branch, and its taxonomy enums exactly match PROFILE_REVIEW_FINDING_RULES", () => {
  const branches = branchesByCode(committedSchema);
  assert.equal(branches.size, codes.length);
  for (const code of codes) {
    const rule = PROFILE_REVIEW_FINDING_RULES[code];
    const branch = branches.get(code);
    assert.ok(branch, `missing branch for ${code}`);
    assert.deepEqual(branch.properties.issue_kind.enum, [...rule.issueKinds], code);
    assert.deepEqual(branch.properties.category.enum, [...rule.categories], code);
    assert.deepEqual(branch.properties.severity.enum, [...rule.severities], code);
    assert.deepEqual(branch.properties.vertical.enum, [...rule.verticals], code);
  }
});

// --- Taxonomy combination coverage --------------------------------------

const ajv = new Ajv({ allErrors: true });
const validateFinding = ajv.compile(findingsItemSchema(committedSchema));

test("every permitted taxonomy combination for every code validates against the schema", () => {
  let checked = 0;
  for (const code of codes) {
    const rule = PROFILE_REVIEW_FINDING_RULES[code];
    for (const issueKind of rule.issueKinds) {
      for (const category of rule.categories) {
        for (const severity of rule.severities) {
          for (const vertical of rule.verticals) {
            const finding = {
              code,
              issue_kind: issueKind,
              category,
              severity,
              vertical,
              ...baseFindingFields()
            };
            const valid = validateFinding(finding);
            assert.ok(
              valid,
              `${code} / ${issueKind} / ${category} / ${severity} / ${vertical}: ${JSON.stringify(validateFinding.errors)}`
            );
            checked += 1;
          }
        }
      }
    }
  }
  assert.ok(checked > 0);
});

test("for every code, an out-of-set issue_kind, category, severity, or vertical is independently rejected", () => {
  const ALL_ISSUE_KINDS = [
    "missing_information",
    "unclear_information",
    "conflicting_information",
    "unsafe_instruction",
    "human_confirmation_required"
  ];
  const ALL_SEVERITIES = ["blocker", "warning", "info"];
  const ALL_VERTICALS = ["universal", "restoration", "hvac", "plumbing"];
  const ALL_CATEGORIES = committedSchema.properties.findings.items.anyOf
    .flatMap((branch) => branch.properties.category.enum)
    .filter((value, index, all) => all.indexOf(value) === index);

  function firstOutside(allValues, allowed) {
    return allValues.find((value) => !allowed.includes(value));
  }

  for (const code of codes) {
    const rule = PROFILE_REVIEW_FINDING_RULES[code];
    const base = validFindingFor(code);

    const badIssueKind = firstOutside(ALL_ISSUE_KINDS, rule.issueKinds);
    if (badIssueKind) {
      assert.equal(
        validateFinding({ ...base, issue_kind: badIssueKind }),
        false,
        `${code} issue_kind`
      );
    }

    const badCategory = firstOutside(ALL_CATEGORIES, rule.categories);
    if (badCategory) {
      assert.equal(
        validateFinding({ ...base, category: badCategory }),
        false,
        `${code} category`
      );
    }

    const badSeverity = firstOutside(ALL_SEVERITIES, rule.severities);
    if (badSeverity) {
      assert.equal(
        validateFinding({ ...base, severity: badSeverity }),
        false,
        `${code} severity`
      );
    }

    const badVertical = firstOutside(ALL_VERTICALS, rule.verticals);
    if (badVertical) {
      assert.equal(
        validateFinding({ ...base, vertical: badVertical }),
        false,
        `${code} vertical`
      );
    }
  }
});

test("the schema rejects a valid code paired with a different code's full taxonomy", () => {
  function isFullyValidFor(code, taxonomy) {
    const rule = PROFILE_REVIEW_FINDING_RULES[code];
    return (
      rule.issueKinds.includes(taxonomy.issue_kind) &&
      rule.categories.includes(taxonomy.category) &&
      rule.severities.includes(taxonomy.severity) &&
      rule.verticals.includes(taxonomy.vertical)
    );
  }

  let checkedPairs = 0;
  for (const codeA of codes) {
    const otherCode = codes.find((candidateCode) => {
      if (candidateCode === codeA) return false;
      const candidateTaxonomy = validFindingFor(candidateCode);
      return !isFullyValidFor(codeA, candidateTaxonomy);
    });
    assert.ok(otherCode, `no incompatible other code found for ${codeA}`);

    const borrowedTaxonomy = validFindingFor(otherCode);
    const swapped = {
      ...borrowedTaxonomy,
      code: codeA,
      ...baseFindingFields()
    };
    assert.equal(
      validateFinding(swapped),
      false,
      `${codeA} with ${otherCode}'s taxonomy should be rejected`
    );
    checkedPairs += 1;
  }
  assert.equal(checkedPairs, codes.length);
});
