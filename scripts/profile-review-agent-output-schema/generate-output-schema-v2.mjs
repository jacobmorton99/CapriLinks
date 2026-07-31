#!/usr/bin/env node
// Phase 6B-R3: deterministically generates the v2 model-output schema from
// PROFILE_REVIEW_FINDING_RULES (lib/profile-review-agent/rules.mjs), the
// single locked source of truth for which issue_kind/category/severity/
// vertical values may accompany each finding code. v1's schema left those
// four fields as independent sibling enums, so a schema-valid response
// could still pair a code with a taxonomy validateFindingTaxonomy would
// reject -- exactly what happened in both Phase 6B live attempts. v2
// closes that gap by encoding one discriminated (anyOf) branch per code,
// each narrowed to only that code's locked, allowed values, so an invalid
// pairing is not expressible as schema-valid JSON in the first place.
//
// Deliberately flat: no $ref/$defs. OpenAI's strict Structured Outputs
// supports only a documented subset of JSON Schema, and composition
// keywords are exactly where undocumented incompatibilities are most
// likely; every branch repeats the full shared field set rather than
// referencing it, keeping the generated schema simple even though this
// file is verbose. rules.mjs stays the only hand-maintained source --
// this script (and its --check mode) is what keeps the two from
// silently drifting apart.
//
// Usage:
//   node generate-output-schema-v2.mjs           writes the schema file
//   node generate-output-schema-v2.mjs --check   exits 1 if the committed
//                                                 file differs from what
//                                                 this script generates

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { PROFILE_REVIEW_FINDING_RULES } from "../../lib/profile-review-agent/rules.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = path.resolve(
  __dirname,
  "../../docs/architecture/profile-review-agent/model-output-v2.schema.json"
);

const EVIDENCE_SCHEMA = Object.freeze({
  type: "array",
  items: {
    type: "object",
    additionalProperties: false,
    properties: {
      kind: {
        type: "string",
        enum: ["quoted_text", "missing_field"]
      },
      field_ref: { type: "string" },
      excerpt: { type: "string" }
    },
    required: ["kind", "field_ref", "excerpt"]
  }
});

const SHARED_FINDING_PROPERTIES = Object.freeze({
  title: { type: "string" },
  explanation: { type: "string" },
  requested_correction: { type: "string" },
  requires_human_confirmation: { type: "boolean" },
  primary_field_ref: { type: "string" },
  related_field_refs: {
    type: "array",
    items: { type: "string" }
  },
  evidence: EVIDENCE_SCHEMA
});

const FINDING_REQUIRED_KEYS = Object.freeze([
  "code",
  "issue_kind",
  "category",
  "severity",
  "vertical",
  "title",
  "explanation",
  "requested_correction",
  "requires_human_confirmation",
  "primary_field_ref",
  "related_field_refs",
  "evidence"
]);

function buildFindingBranch(code, rule) {
  return {
    type: "object",
    additionalProperties: false,
    properties: {
      code: {
        type: "string",
        enum: [code]
      },
      issue_kind: {
        type: "string",
        enum: [...rule.issueKinds]
      },
      category: {
        type: "string",
        enum: [...rule.categories]
      },
      severity: {
        type: "string",
        enum: [...rule.severities]
      },
      vertical: {
        type: "string",
        enum: [...rule.verticals]
      },
      ...SHARED_FINDING_PROPERTIES
    },
    required: [...FINDING_REQUIRED_KEYS]
  };
}

export function generateOutputSchemaV2() {
  const branches = Object.entries(PROFILE_REVIEW_FINDING_RULES).map(
    ([code, rule]) => buildFindingBranch(code, rule)
  );
  return {
    type: "object",
    additionalProperties: false,
    properties: {
      assessment_summary: {
        type: "string"
      },
      finding_limit_reached: {
        type: "boolean"
      },
      findings: {
        type: "array",
        items: {
          anyOf: branches
        }
      }
    },
    required: [
      "assessment_summary",
      "finding_limit_reached",
      "findings"
    ]
  };
}

function serialize(schema) {
  return `${JSON.stringify(schema, null, 2)}\n`;
}

function main() {
  const checkMode = process.argv.includes("--check");
  const generated = serialize(generateOutputSchemaV2());

  if (checkMode) {
    let committed;
    try {
      committed = readFileSync(OUTPUT_PATH, "utf8");
    } catch {
      console.error(`Committed schema not found at ${OUTPUT_PATH}`);
      process.exit(1);
    }
    if (committed !== generated) {
      console.error(
        "model-output-v2.schema.json has drifted from PROFILE_REVIEW_FINDING_RULES. " +
          "Run `node scripts/profile-review-agent-output-schema/generate-output-schema-v2.mjs` " +
          "to regenerate it."
      );
      process.exit(1);
    }
    console.log("model-output-v2.schema.json matches PROFILE_REVIEW_FINDING_RULES.");
    return;
  }

  writeFileSync(OUTPUT_PATH, generated, "utf8");
  console.log(`Wrote ${OUTPUT_PATH}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
