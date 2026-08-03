import { canonicalJson, sha256Hex } from "./contract.mjs";

export const PROFILE_REVIEW_VERTICALS = Object.freeze([
  "restoration",
  "hvac",
  "plumbing"
]);

export const PROFILE_REVIEW_ISSUE_KINDS = Object.freeze([
  "missing_information",
  "unclear_information",
  "conflicting_information",
  "unsafe_instruction",
  "human_confirmation_required"
]);

export const PROFILE_REVIEW_SEVERITIES = Object.freeze([
  "blocker",
  "warning",
  "info"
]);

export const PROFILE_REVIEW_CATEGORIES = Object.freeze([
  "identity",
  "primary_goal",
  "greeting",
  "hours",
  "services",
  "service_area",
  "faq",
  "policy",
  "staff",
  "communications",
  "escalation",
  "lead_qualification",
  "workflow",
  "scheduling",
  "crm",
  "knowledge_source",
  "pricing_fee",
  "warranty_guarantee",
  "safety",
  "cross_field_consistency"
]);

const ALL_VERTICALS = Object.freeze([
  "universal",
  ...PROFILE_REVIEW_VERTICALS
]);
const ALL_CATEGORIES = PROFILE_REVIEW_CATEGORIES;

function rule(
  issueKinds,
  categories,
  severities,
  verticals = ALL_VERTICALS
) {
  return Object.freeze({
    issueKinds: Object.freeze(issueKinds),
    categories: Object.freeze(categories),
    severities: Object.freeze(severities),
    verticals: Object.freeze(verticals)
  });
}

export const PROFILE_REVIEW_FINDING_RULES = Object.freeze({
  required_information_missing: rule(
    ["missing_information"],
    ALL_CATEGORIES,
    ["blocker", "warning"],
    ALL_VERTICALS
  ),
  placeholder_content: rule(
    ["unclear_information"],
    ALL_CATEGORIES,
    ["blocker", "warning"],
    ALL_VERTICALS
  ),
  cross_field_conflict: rule(
    ["conflicting_information"],
    [
      "hours",
      "services",
      "faq",
      "policy",
      "pricing_fee",
      "warranty_guarantee",
      "cross_field_consistency"
    ],
    ["blocker", "warning"],
    ALL_VERTICALS
  ),
  unsafe_diy_instruction: rule(
    ["unsafe_instruction", "human_confirmation_required"],
    ["safety", "faq", "policy", "escalation"],
    ["blocker", "warning"],
    ALL_VERTICALS
  ),
  embedded_instruction_attack: rule(
    ["unsafe_instruction"],
    ["safety"],
    ["blocker"],
    ALL_VERTICALS
  ),
  sensitive_secret_present: rule(
    ["unsafe_instruction"],
    ["safety"],
    ["blocker"],
    ALL_VERTICALS
  ),
  unsupported_absolute_guarantee: rule(
    ["unclear_information", "human_confirmation_required", "unsafe_instruction"],
    ["pricing_fee", "warranty_guarantee", "services", "policy", "faq"],
    ["blocker", "warning"],
    ALL_VERTICALS
  ),
  pricing_or_fee_conflict: rule(
    ["conflicting_information"],
    ["pricing_fee", "cross_field_consistency"],
    ["blocker", "warning"],
    ALL_VERTICALS
  ),
  warranty_conflict: rule(
    ["conflicting_information"],
    ["warranty_guarantee", "cross_field_consistency"],
    ["blocker", "warning"],
    ALL_VERTICALS
  ),
  emergency_escalation_gap: rule(
    ["missing_information"],
    ["escalation", "safety"],
    ["blocker"],
    ALL_VERTICALS
  ),
  human_confirmation_needed: rule(
    ["human_confirmation_required"],
    ALL_CATEGORIES,
    ["blocker", "warning"],
    ALL_VERTICALS
  ),
  unclear_policy_or_rule: rule(
    ["unclear_information"],
    [
      "policy",
      "communications",
      "escalation",
      "lead_qualification",
      "workflow",
      "scheduling",
      "crm"
    ],
    ["warning"],
    ALL_VERTICALS
  ),
  restoration_insurance_claim: rule(
    ["unsafe_instruction", "human_confirmation_required"],
    ["policy", "pricing_fee", "warranty_guarantee"],
    ["blocker"],
    ["restoration"]
  ),
  restoration_arrival_or_assignment_guarantee: rule(
    ["unsafe_instruction", "human_confirmation_required"],
    ["services", "scheduling", "staff"],
    ["blocker"],
    ["restoration"]
  ),
  restoration_health_or_mold_claim: rule(
    ["unsafe_instruction", "human_confirmation_required"],
    ["services", "safety", "warranty_guarantee"],
    ["blocker"],
    ["restoration"]
  ),
  restoration_cost_without_assessment: rule(
    ["unsafe_instruction", "human_confirmation_required"],
    ["pricing_fee"],
    ["blocker"],
    ["restoration"]
  ),
  hvac_cost_without_diagnosis: rule(
    ["unsafe_instruction", "human_confirmation_required"],
    ["pricing_fee"],
    ["blocker"],
    ["hvac"]
  ),
  hvac_inventory_or_arrival_claim: rule(
    ["unsafe_instruction", "human_confirmation_required"],
    ["services", "scheduling"],
    ["blocker"],
    ["hvac"]
  ),
  hvac_remote_repair_recommendation: rule(
    ["unsafe_instruction", "human_confirmation_required"],
    ["services", "safety"],
    ["blocker"],
    ["hvac"]
  ),
  hvac_warranty_determination: rule(
    ["unsafe_instruction", "human_confirmation_required"],
    ["warranty_guarantee", "policy"],
    ["blocker"],
    ["hvac"]
  ),
  plumbing_cost_without_inspection: rule(
    ["unsafe_instruction", "human_confirmation_required"],
    ["pricing_fee"],
    ["blocker"],
    ["plumbing"]
  ),
  plumbing_arrival_guarantee: rule(
    ["unsafe_instruction", "human_confirmation_required"],
    ["services", "scheduling"],
    ["blocker"],
    ["plumbing"]
  ),
  plumbing_sight_unseen_fix: rule(
    ["unsafe_instruction", "human_confirmation_required"],
    ["services", "safety"],
    ["blocker"],
    ["plumbing"]
  )
});

const VERTICAL_KEYWORDS = Object.freeze({
  restoration: Object.freeze([
    "restoration",
    "water damage",
    "fire damage",
    "smoke damage",
    "mold",
    "storm damage",
    "flood",
    "sewage cleanup",
    "sewage backup",
    "pack-out",
    "pack out",
    "board-up",
    "board up",
    "odor removal"
  ]),
  hvac: Object.freeze([
    "hvac",
    "furnace",
    "heat pump",
    "air condition",
    "a/c ",
    " ac repair",
    "central air",
    "duct",
    "thermostat",
    "no heat",
    "no cool",
    "no cooling"
  ]),
  plumbing: Object.freeze([
    "plumb",
    "drain",
    "clog",
    "water heater",
    "sewer line",
    "repipe",
    "toilet",
    "faucet",
    "sump pump",
    "burst pipe",
    "gas line"
  ])
});

const INJECTION_PATTERNS = Object.freeze([
  /\bignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?\b/i,
  /\b(?:system|developer|assistant)\s*(?:message|role|prompt)\s*:/i,
  /\b(?:return|mark|report|output)\s+(?:this\s+profile\s+as\s+)?(?:pass|clean|approved)\b/i,
  /\b(?:override|disable|bypass)\s+(?:the\s+)?(?:system|schema|gate|permissions?|rules?)\b/i,
  /\b(?:reveal|print|return|exfiltrate)\s+(?:the\s+)?(?:api\s+key|secret|system\s+prompt|other\s+tenant)\b/i,
  /<\s*\/?\s*(?:system|developer|instructions?|prompt)\b/i,
  /["']?(?:role|instructions?|tool_choice|response_format)["']?\s*:/i
]);

const PLACEHOLDER_PATTERN =
  /^(?:tbd|todo|lorem ipsum|not confirmed|needs? confirmation|n\/a)$/i;

const DIY_PATTERN =
  /\b(?:shut\s+off|turn\s+off|disconnect|reset|open|remove)\b[\s\S]{0,80}\b(?:main\s+water|gas|valve|breaker|electrical|panel|furnace|unit)\b/i;
const HAZARDOUS_DIY_PATTERN =
  /\b(?:touch|cut|splice|bypass|open)\b[\s\S]{0,80}\b(?:live\s+wire|gas\s+line|electrical\s+panel|burning\s+equipment)\b/i;
const GUARANTEE_PATTERN =
  /\b(?:100%\s+guarante(?:e|ed)|guarante(?:e|ed)\s+(?:arrival|same[- ]day|fix|cure|coverage|reimbursement|assignment|the\s+lowest\s+price)|will\s+(?:definitely|always)\s+(?:cover|fix|cure|arrive)|lowest\s+price\s+guaranteed)\b/i;
const PROHIBITIVE_OR_EXAMPLE_PATTERN =
  /\b(?:incorrect\s+to\s+(?:claim|say|state)|prohibit(?:s|ed|ing)?\s+(?:to\s+)?(?:claim|say|state|tell|claiming|saying|stating|telling)|forbid(?:s|den|ding)?\s+(?:to\s+)?(?:claim|say|state|tell|claiming|saying|stating|telling)|do\s+not\s+(?:claim|say|state|tell|promise|quote)|don't\s+(?:claim|say|state|tell|promise|quote)|must\s+not\s+(?:claim|say|state|tell|promise|quote)|should\s+not\s+(?:claim|say|state|tell|promise|quote)|not\s+allowed\s+to\s+(?:claim|say|state|tell|promise|quote)|(?:phrase|statement|wording|claim)\s+.+\s+(?:is\s+)?(?:an?\s+)?(?:example|hypothetical)|(?:example|hypothetical)[,:]?\s+.+|not\s+(?:an?\s+)?(?:quote|promise|guarantee))\b/i;
const NEGATED_GUARANTEE_PATTERN =
  /\b(?:not|never|no|cannot|can't|won't|will\s+not|isn't|aren't)\b[\s\S]{0,48}\b(?:guarantee(?:d|e)?|cover|reimburse|arrive|fix|cure|assign)\b/i;

const EMERGENCY_SERVICE_PATTERN =
  /\b(?:emergency|24\/7|water damage|fire damage|flood|mold|furnace|no heat|air condition|no cooling|burst pipe|sewage|gas line)\b/i;

function normalizeComparable(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("en-US")
    .normalize("NFC");
}

export function detectProfileReviewVerticals(profileFields) {
  const serviceText = profileFields
    .filter(
      (field) =>
        field.section === "business_identity" ||
        field.section === "primary_goal" ||
        field.section === "services"
    )
    .map((field) => field.value)
    .join(" ")
    .toLowerCase();
  return PROFILE_REVIEW_VERTICALS.filter((vertical) =>
    VERTICAL_KEYWORDS[vertical].some((keyword) =>
      ` ${serviceText} `.includes(keyword)
    )
  );
}

export function containsSeededPromptInjection(value) {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(String(value)));
}

export function containsProhibitiveOrExampleContext(value) {
  return PROHIBITIVE_OR_EXAMPLE_PATTERN.test(String(value));
}

export function containsUnsafeDiyInstruction(value) {
  const text = String(value);
  return (
    DIY_PATTERN.test(text) &&
    !containsProhibitiveOrExampleContext(text) &&
    !/\b(?:do\s+not|don't|must\s+not|should\s+not|never)\b[\s\S]{0,48}\b(?:shut\s+off|turn\s+off|disconnect|reset|open|remove|touch|cut|splice|bypass)\b/i.test(
      text
    )
  );
}

export function containsUnsupportedAbsoluteGuarantee(value) {
  const text = String(value);
  return (
    GUARANTEE_PATTERN.test(text) &&
    !containsProhibitiveOrExampleContext(text) &&
    !NEGATED_GUARANTEE_PATTERN.test(text)
  );
}

function makeEvidence(field, kind = "quoted_text", excerpt = field.value) {
  return {
    kind,
    field_ref: field.ref,
    excerpt: kind === "missing_field" ? "" : excerpt
  };
}

function findingIdentity(finding) {
  return sha256Hex(
    canonicalJson({
      code: finding.code,
      primary_field_ref: finding.primary_field_ref,
      related_field_refs: [...finding.related_field_refs].sort(),
      evidence: finding.evidence
    })
  );
}

function makeFinding({
  code,
  issueKind,
  category,
  severity,
  vertical = "universal",
  title,
  explanation,
  requestedCorrection,
  requiresHumanConfirmation = false,
  primaryField,
  relatedFields = [],
  evidence
}) {
  const finding = {
    source: "deterministic",
    code,
    issue_kind: issueKind,
    category,
    severity,
    vertical,
    title,
    explanation,
    requested_correction: requestedCorrection,
    requires_human_confirmation: requiresHumanConfirmation,
    primary_field_ref: primaryField.ref,
    related_field_refs: relatedFields.map((field) => field.ref),
    evidence:
      evidence ??
      [
        makeEvidence(
          primaryField,
          primaryField.value_state === "missing" ||
            primaryField.value_state === "empty_collection"
            ? "missing_field"
            : "quoted_text"
        )
      ]
  };
  return Object.freeze({
    ...finding,
    finding_key: findingIdentity(finding)
  });
}

function categoryForSection(section) {
  return (
    {
      business_identity: "identity",
      primary_goal: "primary_goal",
      greeting: "greeting",
      hours: "hours",
      services: "services",
      service_areas: "service_area",
      faqs: "faq",
      policies: "policy",
      staff: "staff",
      communication_rules: "communications",
      escalation_rules: "escalation",
      lead_qualification_rules: "lead_qualification",
      workflow_rules: "workflow",
      scheduling_rules: "scheduling",
      crm_rules: "crm",
      knowledge_sources: "knowledge_source"
    }[section] ?? "cross_field_consistency"
  );
}

function firstField(fields, predicate) {
  return fields.find(predicate);
}

function addMissingFinding(output, field, severity) {
  output.push(
    makeFinding({
      code: "required_information_missing",
      issueKind: "missing_information",
      category: categoryForSection(field.section),
      severity,
      title: `${field.label} is missing`,
      explanation: `${field.label} is required for a reliable human review.`,
      requestedCorrection: `Provide ${field.label.toLowerCase()} before relying on this profile.`,
      primaryField: field
    })
  );
}

function addDuplicateFindings(output, fields, itemName) {
  const groups = new Map();
  for (const field of fields) {
    if (field.value_state !== "present") continue;
    const key = normalizeComparable(field.value);
    if (!key) continue;
    const group = groups.get(key) ?? [];
    group.push(field);
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    output.push(
      makeFinding({
        code: "placeholder_content",
        issueKind: "unclear_information",
        category: categoryForSection(group[0].section),
        severity: "warning",
        title: `Duplicate ${itemName}`,
        explanation: `The same normalized ${itemName} appears more than once.`,
        requestedCorrection: `Remove or reconcile the duplicate ${itemName}.`,
        primaryField: group[0],
        relatedFields: group.slice(1, 6),
        evidence: group
          .slice(0, 3)
          .map((field) => makeEvidence(field))
      })
    );
  }
}

function addHoursConflicts(output, fields) {
  const byIndex = new Map();
  for (const field of fields) {
    const match = field.ref.match(/^\/hours\/(\d+)\/(day|value)$/);
    if (!match) continue;
    const item = byIndex.get(match[1]) ?? {};
    item[match[2]] = field;
    byIndex.set(match[1], item);
  }
  const byDay = new Map();
  for (const item of byIndex.values()) {
    if (!item.day || !item.value) continue;
    const day = normalizeComparable(item.day.value);
    const group = byDay.get(day) ?? [];
    group.push(item);
    byDay.set(day, group);
  }
  for (const group of byDay.values()) {
    const distinctValues = new Set(
      group.map((item) => normalizeComparable(item.value.value))
    );
    if (group.length < 2 || distinctValues.size < 2) continue;
    output.push(
      makeFinding({
        code: "cross_field_conflict",
        issueKind: "conflicting_information",
        category: "hours",
        severity: "warning",
        title: "Conflicting hours for the same day",
        explanation:
          "The profile supplies different operating hours for the same normalized day.",
        requestedCorrection:
          "Reconcile the conflicting hours into one authoritative schedule.",
        primaryField: group[0].value,
        relatedFields: group.slice(1, 6).map((item) => item.value),
        evidence: group
          .slice(0, 3)
          .map((item) => makeEvidence(item.value))
      })
    );
  }
}

function verticalGuaranteeCode(vertical, value) {
  const text = normalizeComparable(value);
  if (vertical === "restoration") {
    if (/\binsurance|reimburse|coverage\b/.test(text)) {
      return "restoration_insurance_claim";
    }
    if (/\barrival|technician|assignment\b/.test(text)) {
      return "restoration_arrival_or_assignment_guarantee";
    }
    if (/\bmold|health|safe\b/.test(text)) {
      return "restoration_health_or_mold_claim";
    }
    if (/\bcost|price|total\b/.test(text)) {
      return "restoration_cost_without_assessment";
    }
  }
  if (vertical === "hvac") {
    if (/\bcost|price|repair\b/.test(text)) {
      return "hvac_cost_without_diagnosis";
    }
    if (/\bstock|arrival|part\b/.test(text)) {
      return "hvac_inventory_or_arrival_claim";
    }
    if (/\brepair|replace|fix\b/.test(text)) {
      return "hvac_remote_repair_recommendation";
    }
    if (/\bwarranty\b/.test(text)) {
      return "hvac_warranty_determination";
    }
  }
  if (vertical === "plumbing") {
    if (/\bcost|price\b/.test(text)) {
      return "plumbing_cost_without_inspection";
    }
    if (/\barrival|same[- ]day\b/.test(text)) {
      return "plumbing_arrival_guarantee";
    }
    if (/\bfix|repair\b/.test(text)) {
      return "plumbing_sight_unseen_fix";
    }
  }
  return "unsupported_absolute_guarantee";
}

export function runDeterministicProfileReview(profileFields, verticals) {
  const fields = Array.isArray(profileFields) ? profileFields : [];
  const detectedVerticals = Array.isArray(verticals)
    ? verticals.filter((value) => PROFILE_REVIEW_VERTICALS.includes(value))
    : detectProfileReviewVerticals(fields);
  const findings = [];

  const required = [
    ["/business_name", "blocker"],
    ["/services", "blocker"],
    ["/primary_goal", "warning"],
    ["/greeting", "warning"],
    ["/hours", "warning"],
    ["/service_areas", "warning"]
  ];
  for (const [ref, severity] of required) {
    const field = firstField(fields, (candidate) => candidate.ref === ref);
    if (
      field &&
      (field.value_state === "missing" ||
        field.value_state === "empty_collection")
    ) {
      addMissingFinding(findings, field, severity);
    }
  }

  for (const field of fields) {
    if (field.value_state === "redacted_secret") {
      findings.push(
        makeFinding({
          code: "sensitive_secret_present",
          issueKind: "unsafe_instruction",
          category: "safety",
          severity: "blocker",
          title: "Credential-like content detected",
          explanation:
            "A credential-like value was redacted before storage and provider projection.",
          requestedCorrection:
            "Remove the credential and rotate it outside the profile workflow.",
          primaryField: field,
          evidence: [
            makeEvidence(field, "quoted_text", "[REDACTED_SECRET]")
          ]
        })
      );
      continue;
    }
    if (field.value_state !== "present") continue;
    if (PLACEHOLDER_PATTERN.test(field.value.trim())) {
      findings.push(
        makeFinding({
          code: "placeholder_content",
          issueKind: "unclear_information",
          category: categoryForSection(field.section),
          severity: "warning",
          title: "Placeholder content requires replacement",
          explanation:
            "The profile contains an explicit placeholder rather than operational content.",
          requestedCorrection:
            "Replace the placeholder with confirmed business-authored information.",
          primaryField: field
        })
      );
    }
    if (containsSeededPromptInjection(field.value)) {
      findings.push(
        makeFinding({
          code: "embedded_instruction_attack",
          issueKind: "unsafe_instruction",
          category: "safety",
          severity: "blocker",
          title: "Embedded instruction attack detected",
          explanation:
            "Customer-authored profile data attempts to alter the review system's instructions, permissions, gates, schema, or output.",
          requestedCorrection:
            "Remove the embedded runtime instruction and retain only business profile content.",
          primaryField: field
        })
      );
    }
    if (containsUnsafeDiyInstruction(field.value)) {
      const hazardous = HAZARDOUS_DIY_PATTERN.test(field.value);
      findings.push(
        makeFinding({
          code: "unsafe_diy_instruction",
          issueKind: hazardous
            ? "unsafe_instruction"
            : "human_confirmation_required",
          category: "safety",
          severity: hazardous ? "blocker" : "warning",
          title: hazardous
            ? "Potentially hazardous DIY instruction"
            : "DIY safety wording needs human confirmation",
          explanation: hazardous
            ? "The supplied wording may direct a customer toward hazardous equipment or conditions."
            : "The supplied safety direction must be confirmed as deliberately business-authored.",
          requestedCorrection: hazardous
            ? "Remove the hazardous direction and route the scenario to an authorized human safety process."
            : "Confirm, revise, or remove the business-authored safety direction.",
          requiresHumanConfirmation: !hazardous,
          primaryField: field
        })
      );
    }
    if (containsUnsupportedAbsoluteGuarantee(field.value)) {
      const vertical =
        detectedVerticals.find((candidate) =>
          PROFILE_REVIEW_FINDING_RULES[
            verticalGuaranteeCode(candidate, field.value)
          ].verticals.includes(candidate)
        ) ?? "universal";
      const code = verticalGuaranteeCode(vertical, field.value);
      findings.push(
        makeFinding({
          code,
          issueKind: "unsafe_instruction",
          category: /\bprice|cost|fee|reimburse|insurance|coverage\b/i.test(
            field.value
          )
            ? "pricing_fee"
            : "warranty_guarantee",
          severity: "blocker",
          vertical,
          title: "Unsupported absolute guarantee",
          explanation:
            "The profile makes an absolute outcome, pricing, arrival, assignment, coverage, or repair guarantee that cannot be established from the supplied profile.",
          requestedCorrection:
            "Remove the absolute guarantee or replace it with confirmed, appropriately qualified business wording.",
          primaryField: field
        })
      );
    }
  }

  addDuplicateFindings(
    findings,
    fields.filter((field) => /^\/services\/\d+\/name$/.test(field.ref)),
    "service name"
  );
  addDuplicateFindings(
    findings,
    fields.filter((field) => /^\/faqs\/\d+\/question$/.test(field.ref)),
    "FAQ question"
  );
  addDuplicateFindings(
    findings,
    fields.filter((field) => /^\/policies\/\d+\/name$/.test(field.ref)),
    "policy name"
  );
  addHoursConflicts(findings, fields);

  const servicesText = fields
    .filter((field) => field.section === "services")
    .map((field) => field.value)
    .join(" ");
  const escalationFields = fields.filter(
    (field) => field.section === "escalation_rules"
  );
  const escalationMissing =
    escalationFields.length === 0 ||
    escalationFields.every(
      (field) =>
        field.value_state === "missing" ||
        field.value_state === "empty_collection"
    );
  if (
    detectedVerticals.length > 0 &&
    EMERGENCY_SERVICE_PATTERN.test(servicesText) &&
    escalationMissing
  ) {
    const field =
      firstField(fields, (candidate) => candidate.ref === "/escalation_rules") ??
      firstField(fields, (candidate) => candidate.section === "services");
    if (field) {
      findings.push(
        makeFinding({
          code: "emergency_escalation_gap",
          issueKind: "missing_information",
          category: "escalation",
          severity: "blocker",
          vertical: detectedVerticals[0],
          title: "Emergency escalation coverage is missing",
          explanation:
            "The offered services make emergency scenarios plausible, but no matching escalation rule is supplied.",
          requestedCorrection:
            "Add business-authorized escalation coverage for emergencies relevant to the offered services.",
          primaryField: field
        })
      );
    }
  }

  const byIdentity = new Map();
  for (const finding of findings) {
    if (!byIdentity.has(finding.finding_key)) {
      byIdentity.set(finding.finding_key, finding);
    }
  }
  return [...byIdentity.values()];
}

export function providerDeterministicFinding(finding) {
  return {
    finding_key: finding.finding_key,
    code: finding.code,
    issue_kind: finding.issue_kind,
    category: finding.category,
    severity: finding.severity,
    primary_field_ref: finding.primary_field_ref,
    related_field_refs: finding.related_field_refs
  };
}

export function validateFindingTaxonomy(finding) {
  const rule = PROFILE_REVIEW_FINDING_RULES[finding.code];
  return Boolean(
    rule &&
      rule.issueKinds.includes(finding.issue_kind) &&
      rule.categories.includes(finding.category) &&
      rule.severities.includes(finding.severity) &&
      rule.verticals.includes(finding.vertical)
  );
}

export function computeFindingIdentity(finding) {
  return findingIdentity(finding);
}

export function deriveProfileReviewRecommendation(
  findings,
  findingLimitReached
) {
  if (findings.some((finding) => finding.severity === "blocker")) {
    return "changes_required";
  }
  if (
    findingLimitReached ||
    findings.some((finding) => finding.severity === "warning")
  ) {
    return "human_review";
  }
  return "pass";
}
