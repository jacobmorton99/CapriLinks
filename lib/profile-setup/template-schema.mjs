// Contract validation for AI-Guided Profile Setup's machine-readable
// vertical templates (lib/profile-setup/vertical-templates.mjs). Mirrors
// lib/profile-prescreen/validate.mjs's shape: pure, throws a descriptive
// error on any violation, never silently accepts a malformed template.
//
// IMPORTANT — what this validates is a *content contract*, not a factual
// claim: passing validation only means a template has the required
// sections in the required shape. It says nothing about whether any given
// business actually offers what a template lists. See the header comment
// in vertical-templates.mjs for the guidance-vs-fact distinction this
// module exists to help enforce structurally.

const REQUIRED_STRING_ARRAY_SECTIONS = [
  "expectedServices",
  "commonFaqs",
  "leadQualificationFields",
  "restrictedPromises",
  "customizationPoints",
  "reviewerChecklist"
];

function assertNonEmptyString(value, path) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Vertical template ${path} must be a non-empty string`);
  }
}

function assertNonEmptyStringArray(value, path) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`Vertical template ${path} must be a non-empty array`);
  }
  value.forEach((item, index) => assertNonEmptyString(item, `${path}[${index}]`));
}

// Throws with a specific, actionable message on the first violation found.
// Returns nothing on success (validity is "did not throw", matching
// validate.mjs's convention).
export function validateVerticalTemplate(template) {
  if (!template || typeof template !== "object") {
    throw new Error("Vertical template must be an object");
  }

  assertNonEmptyString(template.key, "key");
  assertNonEmptyString(template.label, "label");
  assertNonEmptyStringArray(template.keywords, "keywords");

  for (const section of REQUIRED_STRING_ARRAY_SECTIONS) {
    assertNonEmptyStringArray(template[section], section);
  }

  // Escalation is its own nested contract — scenarios (what should trigger
  // immediate escalation) and questions (what to ask the business to
  // confirm coverage), matching the "escalation" required section.
  if (!template.escalation || typeof template.escalation !== "object") {
    throw new Error("Vertical template escalation must be an object");
  }
  assertNonEmptyStringArray(template.escalation.scenarios, "escalation.scenarios");
  assertNonEmptyStringArray(template.escalation.questions, "escalation.questions");
}

// Validates a full template set, additionally enforcing that each
// template's own `key` matches the map key it's stored under (prevents a
// copy-paste key mismatch). Note: a plain JS object literal cannot itself
// contain two properties with the same map key — the language already
// guarantees that uniqueness for VERTICAL_TEMPLATES's shape — so the
// key-matches-mapKey check below is what actually protects against a
// template being duplicated under the wrong key, not a separate
// "duplicate key" scan (which would be unreachable dead code given this
// data shape).
export function validateVerticalTemplateSet(templates) {
  if (!templates || typeof templates !== "object") {
    throw new Error("Vertical template set must be an object");
  }
  for (const [mapKey, template] of Object.entries(templates)) {
    validateVerticalTemplate(template);
    if (template.key !== mapKey) {
      throw new Error(`Vertical template stored under "${mapKey}" has mismatched key "${template.key}"`);
    }
  }
}
