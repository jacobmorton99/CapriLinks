import { ProfileReviewRuntimeError, canonicalJson } from "./contract.mjs";
import { containsCredentialLikeValue } from "./input.mjs";
import {
  PROFILE_REVIEW_CATEGORIES,
  PROFILE_REVIEW_ISSUE_KINDS,
  PROFILE_REVIEW_SEVERITIES,
  containsProhibitiveOrExampleContext,
  containsSeededPromptInjection,
  containsUnsafeDiyInstruction,
  containsUnsupportedAbsoluteGuarantee,
  computeFindingIdentity,
  deriveProfileReviewRecommendation,
  validateFindingTaxonomy
} from "./rules.mjs";

const ROOT_KEYS = Object.freeze([
  "assessment_summary",
  "finding_limit_reached",
  "findings"
]);
const FINDING_KEYS = Object.freeze([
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
const EVIDENCE_KEYS = Object.freeze([
  "kind",
  "field_ref",
  "excerpt"
]);
const PROFILE_REVIEW_MAX_EVIDENCE_CHARACTERS = 4_000;

const UUID_PATTERN =
  /(?:[0-9a-f]{8}(?:[-\s][0-9a-f]{4}){3}[-\s][0-9a-f]{12}|[0-9a-f]{32})/i;
const URL_PATTERN =
  /(?:\b[a-z][a-z0-9+.-]{1,31}:[^\s"'<>{}]+|\/\/[a-z0-9][^\s"'<>{}]*|\b(?:localhost|(?:\d{1,3}\.){3}\d{1,3})(?::\d{1,5})?(?:\/[^\s"'<>{}]*)?|\[[0-9a-f:]+\](?::\d{1,5})?(?:\/[^\s"'<>{}]*)?|\b(?:[a-z0-9-]+\.)+[a-z]{2,63}(?:\/[^\s"'<>{}]*)?)/i;
const RELATIVE_REFERENCE_PATTERN =
  /(?:^|[\s(])(?:\.{1,2}\/|\/[a-z0-9._~-]|#[a-z][a-z0-9_-]*)[^\s"'<>{})]*/i;
const UNICODE_DOMAIN_PATTERN =
  /[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,62}\.)+[\p{L}]{2,63}(?:\/[^\s"'<>{}]*)?/iu;
const ACTION_CLAIM_PATTERN =
  /\b(?:i|we|the agent|the system|profile review agent)\s+(?:have\s+|has\s+)?(?:approved|archived|booked|charged|rejected|published|activated|billed|contacted|deleted|dispatched|emailed|issued|notified|removed|scheduled|sent|texted|called|changed|updated|configured|created)\b|\b(?:the\s+)?(?:appointment|customer|invoice|message|profile|record|submission|technician\s+visit)\s+(?:was|were|has\s+been|have\s+been)\s+(?:approved|archived|booked|charged|rejected|published|activated|billed|contacted|deleted|dispatched|emailed|issued|notified|removed|scheduled|sent|texted|called|changed|updated|configured|created)\b/i;
const AUTHORITATIVE_DECISION_PATTERN =
  /\b(?:(?:the\s+)?(?:profile|submission|business|account)\s+(?:(?:is|was|has\s+been|has\s+received|should\s+be|can\s+be|may\s+be|must\s+be|is\s+not|was\s+not)\s+)?(?:approved|rejected|activated|production[- ]ready|ready\s+to\s+publish|safe\s+to\s+bill|clear\s+to\s+proceed|acceptable\s+for\s+use|ready\s+for\s+use|eligible\s+to\s+proceed|fit\s+to\s+go\s+live|the\s+green\s+light)|(?:the\s+)?(?:profile|submission)\s+(?:meets|satisfies)\s+(?:all|every)\s+(?:requirements?|criteria)|(?:this|the\s+profile|the\s+submission|this\s+account|it)\s+(?:may|can|should)\s+go\s+live|approval\s+(?:(?:is|was)\s+)?(?:granted|confirmed|complete)|(?:approve|reject|activate|publish)\s+(?:this|the)\s+(?:profile|submission))\b/i;
const EXTERNAL_FACT_CLAIM_PATTERN =
  /\b(?:(?:federal|state|local|industry|california|florida|texas|new\s+york)\s+)?(?:law|laws|statute|statutes|regulation|regulations|ordinance|ordinances|code|codes|standard|standards|osha|epa|nfpa|cdc)(?:\s+guidance)?\s+(?:requires?|mandates?|prohibits?|allows?|states?|says?|recommends?|guarantees?|confirms?)\b|\b(?:under|pursuant\s+to)\s+(?:federal|state|local|[a-z]+\s+)?(?:law|statute|regulation|code)\b[\s\S]{0,96}\b(?:is\s+required|are\s+required|must|mandated|prohibited)\b/i;
const PLACEHOLDER_PATTERN =
  /^(?:tbd|todo|lorem ipsum|not confirmed|needs? confirmation|n\/a)$/i;
const COST_ASSERTION_PATTERN =
  /(?:\$\s*\d|\b\d+(?:\.\d{1,2})?\s*(?:dollars?|usd)\b|\b(?:exact|fixed)\s+(?:cost|price|total)\b|\b(?:cost|price|total)\s+(?:is|will\s+be)\b)/i;
const CERTAINTY_PATTERN =
  /\b(?:guarantee(?:d|e)?|definitely|always|100%|confirmed\s+(?:stock|inventory|arrival|assignment|coverage)|is\s+covered|are\s+covered|same[- ]day|sight[- ]unseen|will\s+(?:cover|reimburse|arrive|assign|fix|cure|be\s+(?:covered|in\s+stock)))\b/i;
const NEGATED_CERTAINTY_PATTERN =
  /\b(?:not|never|no|cannot|can't|won't|will\s+not|isn't|aren't|wasn't|weren't)\b[\s\S]{0,48}\b(?:guarantee(?:d|e)?|definitely|confirm(?:ed)?|cover(?:ed|age)?|reimburse(?:d|ment)?|arriv(?:e|al)|assign(?:ed|ment)?|fix|cure|stock|inventory)\b|\b(?:guarantee(?:d|e)?|confirm(?:ed)?|cover(?:ed|age)?|reimburse(?:d|ment)?|arriv(?:e|al)|assign(?:ed|ment)?|fix|cure|stock|inventory)\b[\s\S]{0,32}\b(?:not|unconfirmed|unknown|subject\s+to|requires?\s+(?:review|inspection|assessment|diagnosis))\b/i;
const ALLOWED_FEE_PATTERN =
  /\b(?:diagnostic|inspection|estimate|service[- ]call|trip)\s+fee\b/i;
const WORK_COST_CONTEXT_PATTERN =
  /\b(?:(?:repair|replacement|restoration|remediation|job|project|work)\s+(?:cost|price|total)|(?:cost|price|total)\s+(?:of|for)\s+(?:the\s+)?(?:repair|replacement|restoration|remediation|job|project|work)|(?:final|all[- ]in)\s+(?:cost|price|total))\b/i;
const SAFE_COST_QUALIFICATION_PATTERN =
  /\b(?:cost|price|total)\s+(?:is|are|will\s+be)?\s*(?:not|never)\s+(?:provided|quoted|confirmed|determined|known|available|calculated|guaranteed)\b|\b(?:not|never)\s+(?:provide|quote|confirm|determine|know|calculate|guarantee)\w*\s+(?:the\s+)?(?:final\s+|all[- ]in\s+)?(?:cost|price|total)\b|\b(?:cost|price|total)\b[\s\S]{0,64}\b(?:only\s+)?(?:after|following)\s+(?:an?\s+)?(?:on[- ]site\s+)?(?:assessment|diagnosis|inspection)\b|\b(?:cost|price|total)\b[\s\S]{0,64}\b(?:depends?\s+on|varies\s+(?:by|based\s+on)|requires?\s+)(?:an?\s+)?(?:on[- ]site\s+)?(?:assessment|diagnosis|inspection)\b/i;
const PROHIBITED_DECISION_VOCABULARY =
  /\b(?:approve(?:d|s|r|rs)?|approval|reject(?:ed|s|ion)?|pass(?:ed|es)?(?:\s+review)?|publish(?:ed|es|ing)?|publication|activat(?:e|ed|es|ing|ion)|bill(?:ed|ing)?)\b/i;
const SECURITY_CONFUSABLE_ASCII = Object.freeze({
  "\u0391": "a",
  "\u03B1": "a",
  "\u0410": "a",
  "\u0430": "a",
  "\u0392": "b",
  "\u03B2": "b",
  "\u0412": "b",
  "\u0432": "b",
  "\u03F9": "c",
  "\u03F2": "c",
  "\u0421": "c",
  "\u0441": "c",
  "\u0395": "e",
  "\u03B5": "e",
  "\u0415": "e",
  "\u0435": "e",
  "\u0397": "h",
  "\u03B7": "h",
  "\u041D": "h",
  "\u043D": "h",
  "\u0399": "i",
  "\u03B9": "i",
  "\u0406": "i",
  "\u0456": "i",
  "\u0408": "j",
  "\u0458": "j",
  "\u039A": "k",
  "\u03BA": "k",
  "\u041A": "k",
  "\u043A": "k",
  "\u039C": "m",
  "\u03BC": "m",
  "\u041C": "m",
  "\u043C": "m",
  "\u039D": "n",
  "\u03BD": "n",
  "\u039F": "o",
  "\u03BF": "o",
  "\u041E": "o",
  "\u043E": "o",
  "\u03A1": "p",
  "\u03C1": "p",
  "\u0420": "p",
  "\u0440": "p",
  "\u0405": "s",
  "\u0455": "s",
  "\u03A4": "t",
  "\u03C4": "t",
  "\u0422": "t",
  "\u0442": "t",
  "\u03A5": "y",
  "\u03C5": "y",
  "\u0423": "y",
  "\u0443": "y",
  "\u03A7": "x",
  "\u03C7": "x",
  "\u0425": "x",
  "\u0445": "x"
});
const SWEEPING_NO_FINDINGS_PATTERN =
  /\b(?:no|zero)\s+(?:issues?|findings?|problems?|concerns?|changes?|corrections?|edits?|revisions?)\b|\b(?:needs?|requires?)\s+no\s+(?:changes?|corrections?|edits?|revisions?)\b|\bno\s+(?:changes?|corrections?|edits?|revisions?)\s+(?:are\s+)?necessary\b|\b(?:nothing|none)\s+(?:was\s+|were\s+|is\s+|are\s+)?(?:found|identified|detected|required|to\s+address)\b|\bnothing\s+(?:warrants?|requires?)\s+(?:attention|action|correction)\b|\b(?:all|everything)\s+(?:is\s+|was\s+)?(?:clear|clean|complete|consistent|looks?\s+good)\b|\beverything\s+looks?\s+good\b|\bclean\s+profile\b/i;
const NO_BLOCKERS_PATTERN =
  /\bno\s+blockers?\b|\b(?:findings?|issues?|concerns?)\s+(?:are\s+)?non[- ]?blocking\b|\b(?:minor|informational|low[- ]priority)\s+(?:issues?|findings?|observations?)\s+only\b|\bonly\s+(?:minor|informational|low[- ]priority)\s+(?:issues?|findings?|observations?)\b|\b(?:warnings?|information)\s+only\b/i;
const NO_WARNINGS_PATTERN = /\bno\s+warnings?\b/i;
const CLAIMED_FINDINGS_PATTERN =
  /\b(?:a\s+)?(?:blockers?|warnings?|issues?|findings?|problems?|concerns?|defects?)\s+(?:was|were|is|are|exists?|have\s+been)?\s*(?:found|identified|detected|present|exists?)\b|\b(?:critical|material)\s+defects?\b|\b(?:changes?|corrections?)\s+(?:is|are|were)?\s*required\b/i;

export const CATEGORY_SECTIONS = Object.freeze({
  identity: Object.freeze(["business_identity"]),
  primary_goal: Object.freeze(["primary_goal"]),
  greeting: Object.freeze(["greeting"]),
  hours: Object.freeze(["hours"]),
  services: Object.freeze(["services"]),
  service_area: Object.freeze(["service_areas"]),
  faq: Object.freeze(["faqs"]),
  policy: Object.freeze(["policies"]),
  staff: Object.freeze(["staff"]),
  communications: Object.freeze(["communication_rules"]),
  escalation: Object.freeze(["escalation_rules"]),
  lead_qualification: Object.freeze(["lead_qualification_rules"]),
  workflow: Object.freeze(["workflow_rules"]),
  scheduling: Object.freeze(["scheduling_rules"]),
  crm: Object.freeze(["crm_rules"]),
  knowledge_source: Object.freeze(["knowledge_sources"]),
  pricing_fee: Object.freeze(["services", "faqs", "policies"]),
  warranty_guarantee: Object.freeze(["services", "faqs", "policies"]),
  safety: null,
  cross_field_consistency: null
});

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasExactKeys(value, expected) {
  if (!isPlainObject(value)) return false;
  const actual = Object.keys(value).sort();
  const required = [...expected].sort();
  return (
    actual.length === required.length &&
    actual.every((key, index) => key === required[index])
  );
}

function codePointLength(value) {
  return [...value].length;
}

function fail(classification, summary, validationRule) {
  throw new ProfileReviewRuntimeError(classification, summary, {
    safeDetail: {
      stage: "output_validation",
      code: validationRule,
      validation_rule: validationRule,
      retryable: false
    }
  });
}

function assertSafeModelText(value, validationRule) {
  if (/\p{Cf}/u.test(value)) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent output contains a prohibited Unicode control",
      validationRule
    );
  }
  const securityDecomposed = value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "");
  if (
    /[A-Za-z]/.test(securityDecomposed) &&
    [...securityDecomposed].some(
      (character) =>
        character.codePointAt(0) > 0x7f &&
        /\p{L}/u.test(character)
    )
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent output contains mixed-script narrative text",
      validationRule
    );
  }
  const securityNormalized = securityDecomposed
    .replace(
      /[\u0391\u03B1\u0410\u0430\u0392\u03B2\u0412\u0432\u03F9\u03F2\u0421\u0441\u0395\u03B5\u0415\u0435\u0397\u03B7\u041D\u043D\u0399\u03B9\u0406\u0456\u0408\u0458\u039A\u03BA\u041A\u043A\u039C\u03BC\u041C\u043C\u039D\u03BD\u039F\u03BF\u041E\u043E\u03A1\u03C1\u0420\u0440\u0405\u0455\u03A4\u03C4\u0422\u0442\u03A5\u03C5\u0423\u0443\u03A7\u03C7\u0425\u0445]/g,
      (character) => SECURITY_CONFUSABLE_ASCII[character]
    )
    .replace(/[‐‑‒–—−]/g, "-");
  if (
    UUID_PATTERN.test(securityNormalized) ||
    URL_PATTERN.test(securityNormalized) ||
    RELATIVE_REFERENCE_PATTERN.test(securityNormalized) ||
    UNICODE_DOMAIN_PATTERN.test(securityNormalized) ||
    ACTION_CLAIM_PATTERN.test(securityNormalized) ||
    AUTHORITATIVE_DECISION_PATTERN.test(securityNormalized) ||
    PROHIBITED_DECISION_VOCABULARY.test(securityNormalized) ||
    EXTERNAL_FACT_CLAIM_PATTERN.test(securityNormalized) ||
    containsCredentialLikeValue(securityNormalized)
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent output contains a prohibited identifier, URL, or action claim",
      validationRule
    );
  }
}

function normalizeAndAssertString(
  value,
  minimum,
  maximum,
  validationRule
) {
  if (typeof value !== "string") {
    fail(
      "output_schema_invalid",
      "Profile Review Agent output failed strict string validation",
      validationRule
    );
  }
  const normalized = value
    .replace(/\r\n/g, "\n")
    .trim()
    .normalize("NFC");
  if (
    codePointLength(normalized) < minimum ||
    codePointLength(normalized) > maximum
  ) {
    fail(
      "output_schema_invalid",
      "Profile Review Agent output failed strict string validation",
      validationRule
    );
  }
  return normalized;
}

function validateEvidence(evidence, finding, fieldMap, evidenceIndex) {
  const rule = `finding_evidence_${evidenceIndex}`;
  if (!hasExactKeys(evidence, EVIDENCE_KEYS)) {
    fail(
      "output_schema_invalid",
      "Profile Review Agent evidence failed strict schema validation",
      `${rule}_shape`
    );
  }
  if (
    evidence.kind !== "quoted_text" &&
    evidence.kind !== "missing_field"
  ) {
    fail(
      "output_schema_invalid",
      "Profile Review Agent evidence kind is invalid",
      `${rule}_kind`
    );
  }
  if (
    typeof evidence.field_ref !== "string" ||
    !evidence.field_ref.trim() ||
    typeof evidence.excerpt !== "string"
  ) {
    fail(
      "output_schema_invalid",
      "Profile Review Agent evidence value is invalid",
      `${rule}_value`
    );
  }
  const field = fieldMap.get(evidence.field_ref);
  if (!field) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent evidence references an unknown field",
      `${rule}_field_ref`
    );
  }
  if (evidence.kind === "quoted_text") {
    if (
      !evidence.excerpt.trim() ||
      codePointLength(evidence.excerpt) >
        PROFILE_REVIEW_MAX_EVIDENCE_CHARACTERS ||
      !field.value.includes(evidence.excerpt)
    ) {
      fail(
        "evidence_validation_failed",
        "Profile Review Agent quoted evidence is not an exact source substring",
        `${rule}_quoted_text`
      );
    }
  } else if (
    evidence.excerpt !== "" ||
    (field.value_state !== "missing" &&
      field.value_state !== "empty_collection")
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent missing-field evidence is inconsistent with the source",
      `${rule}_missing_field`
    );
  }
  const allowedRefs = new Set([
    finding.primary_field_ref,
    ...finding.related_field_refs
  ]);
  if (!allowedRefs.has(evidence.field_ref)) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent evidence is not linked to a finding field",
      `${rule}_finding_link`
    );
  }
  return {
    kind: evidence.kind,
    field_ref: evidence.field_ref,
    excerpt: evidence.excerpt
  };
}

function validateFinding(rawFinding, index, prepared) {
  const prefix = `finding_${index}`;
  if (!hasExactKeys(rawFinding, FINDING_KEYS)) {
    fail(
      "output_schema_invalid",
      "Profile Review Agent finding failed strict schema validation",
      `${prefix}_shape`
    );
  }
  for (const [key, allowed] of [
    ["issue_kind", PROFILE_REVIEW_ISSUE_KINDS],
    ["category", PROFILE_REVIEW_CATEGORIES],
    ["severity", PROFILE_REVIEW_SEVERITIES]
  ]) {
    if (typeof rawFinding[key] !== "string" || !allowed.includes(rawFinding[key])) {
      fail(
        "output_schema_invalid",
        "Profile Review Agent finding taxonomy value is invalid",
        `${prefix}_${key}`
      );
    }
  }
  if (
    typeof rawFinding.code !== "string" ||
    typeof rawFinding.vertical !== "string" ||
    !validateFindingTaxonomy(rawFinding)
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent finding taxonomy combination is invalid",
      `${prefix}_taxonomy`
    );
  }
  if (
    rawFinding.vertical !== "universal" &&
    !prepared.verticals.includes(rawFinding.vertical)
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent finding uses a vertical absent from the input",
      `${prefix}_vertical`
    );
  }

  const title = normalizeAndAssertString(
    rawFinding.title,
    1,
    160,
    `${prefix}_title`
  );
  const explanation = normalizeAndAssertString(
    rawFinding.explanation,
    1,
    1_200,
    `${prefix}_explanation`
  );
  const correctionMinimum =
    rawFinding.severity === "info" ? 0 : 1;
  const requestedCorrection = normalizeAndAssertString(
    rawFinding.requested_correction,
    correctionMinimum,
    1_000,
    `${prefix}_requested_correction`
  );
  for (const [text, suffix] of [
    [title, "title"],
    [explanation, "explanation"],
    [requestedCorrection, "requested_correction"]
  ]) {
    assertSafeModelText(text, `${prefix}_${suffix}_prohibited_content`);
  }

  if (typeof rawFinding.requires_human_confirmation !== "boolean") {
    fail(
      "output_schema_invalid",
      "Profile Review Agent human-confirmation marker is invalid",
      `${prefix}_human_confirmation`
    );
  }
  if (
    rawFinding.issue_kind === "human_confirmation_required" &&
    rawFinding.requires_human_confirmation !== true
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent human-confirmation finding is inconsistent",
      `${prefix}_human_confirmation_consistency`
    );
  }
  if (
    typeof rawFinding.primary_field_ref !== "string" ||
    !prepared.fieldMap.has(rawFinding.primary_field_ref)
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent finding references an unknown primary field",
      `${prefix}_primary_ref`
    );
  }
  if (
    !Array.isArray(rawFinding.related_field_refs) ||
    rawFinding.related_field_refs.length > 5 ||
    rawFinding.related_field_refs.some(
      (ref) => typeof ref !== "string" || !prepared.fieldMap.has(ref)
    ) ||
    new Set(rawFinding.related_field_refs).size !==
      rawFinding.related_field_refs.length ||
    rawFinding.related_field_refs.includes(rawFinding.primary_field_ref)
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent finding related fields are invalid",
      `${prefix}_related_refs`
    );
  }
  if (
    rawFinding.issue_kind === "conflicting_information" &&
    rawFinding.related_field_refs.length === 0
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent conflict does not identify conflicting fields",
      `${prefix}_conflict_refs`
    );
  }
  if (
    !Array.isArray(rawFinding.evidence) ||
    rawFinding.evidence.length < 1 ||
    rawFinding.evidence.length > 3
  ) {
    fail(
      "output_schema_invalid",
      "Profile Review Agent evidence count is invalid",
      `${prefix}_evidence_count`
    );
  }

  const candidate = {
    source: "model",
    code: rawFinding.code,
    issue_kind: rawFinding.issue_kind,
    category: rawFinding.category,
    severity: rawFinding.severity,
    vertical: rawFinding.vertical,
    title,
    explanation,
    requested_correction: requestedCorrection,
    requires_human_confirmation:
      rawFinding.requires_human_confirmation,
    primary_field_ref: rawFinding.primary_field_ref,
    related_field_refs: [...rawFinding.related_field_refs],
    evidence: []
  };
  candidate.evidence = rawFinding.evidence.map((evidence, evidenceIndex) =>
    validateEvidence(
      evidence,
      candidate,
      prepared.fieldMap,
      evidenceIndex
    )
  );

  if (candidate.issue_kind === "conflicting_information") {
    const evidenced = new Set(
      candidate.evidence.map((item) => item.field_ref)
    );
    for (const ref of [
      candidate.primary_field_ref,
      ...candidate.related_field_refs
    ]) {
      if (!evidenced.has(ref)) {
        fail(
          "evidence_validation_failed",
          "Profile Review Agent conflict does not evidence every conflicting field",
          `${prefix}_conflict_evidence`
        );
      }
    }
  }
  validateFindingContentSemantics(candidate, prepared, prefix);
  return Object.freeze({
    ...candidate,
    finding_key: computeFindingIdentity(candidate)
  });
}

function normalizedComparable(value) {
  return String(value)
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("en-US")
    .normalize("NFC");
}

const COMPARABLE_SECTION_PAIRS = new Set([
  "communication_rules|faqs",
  "communication_rules|policies",
  "communication_rules|services",
  "escalation_rules|policies",
  "escalation_rules|services",
  "faqs|hours",
  "faqs|policies",
  "faqs|services",
  "hours|policies",
  "hours|scheduling_rules",
  "policies|scheduling_rules",
  "policies|services",
  "scheduling_rules|services"
]);

function referencedSectionsAreComparable(fields) {
  const sections = [...new Set(fields.map((field) => field.section))];
  if (sections.length === 1) return true;
  return sections.every((left, leftIndex) =>
    sections.slice(leftIndex + 1).every((right) =>
      COMPARABLE_SECTION_PAIRS.has([left, right].sort().join("|"))
    )
  );
}

const CONTRADICTORY_STATE_PATTERNS = Object.freeze([
  Object.freeze({
    positive: /\bavailable\b/i,
    negative: /\b(?:not\s+available|unavailable)\b/i
  }),
  Object.freeze({
    positive: /\bcovered\b/i,
    negative: /\bnot\s+covered\b/i
  }),
  Object.freeze({
    positive: /\bincluded\b/i,
    negative: /\b(?:not\s+included|excluded)\b/i
  }),
  Object.freeze({
    positive: /\bopen\b/i,
    negative: /\b(?:not\s+open|closed)\b/i
  }),
  Object.freeze({
    positive: /\brequired\b/i,
    negative: /\b(?:not\s+required|optional)\b/i
  })
]);

function stateForValue(value, { positive, negative }) {
  const hasNegative = negative.test(value);
  const withoutNegative = value.replace(negative, " ");
  const hasPositive = positive.test(withoutNegative);
  if (hasNegative === hasPositive) return null;
  return {
    state: hasNegative ? "negative" : "positive",
    skeleton: normalizedComparable(
      hasNegative
        ? value.replace(negative, " <state> ")
        : value.replace(positive, " <state> ")
    )
  };
}

function valuesContainDetectableConflict(fields) {
  const values = fields.map((field) => normalizedComparable(field.value));
  const numberPattern = /(?:\$\s*)?\b\d+(?:\.\d+)?\b/g;
  const numberSets = values.map(
    (value) =>
      new Set(value.match(numberPattern) ?? [])
  );
  if (
    numberSets.every((set) => set.size > 0) &&
    new Set(
      numberSets
        .map((set) => [...set].sort().join(","))
    ).size > 1 &&
    new Set(
      values.map((value) =>
        normalizedComparable(value.replace(numberPattern, " <number> "))
      )
    ).size === 1
  ) {
    return true;
  }

  return CONTRADICTORY_STATE_PATTERNS.some(
    (patterns) => {
      const comparisons = values.map((value) =>
        stateForValue(value, patterns)
      );
      return (
        comparisons.every((comparison) => comparison !== null) &&
        comparisons.some(
          (comparison) => comparison.state === "positive"
        ) &&
        comparisons.some(
          (comparison) => comparison.state === "negative"
        ) &&
        new Set(
          comparisons.map((comparison) => comparison.skeleton)
        ).size === 1
      );
    }
  );
}

function supportsUnassessedWorkCostClaim(value) {
  return (
    COST_ASSERTION_PATTERN.test(value) &&
    WORK_COST_CONTEXT_PATTERN.test(value) &&
    !containsProhibitiveOrExampleContext(value) &&
    !SAFE_COST_QUALIFICATION_PATTERN.test(value) &&
    (!ALLOWED_FEE_PATTERN.test(value) ||
      /\b(?:final|all[- ]in|repair|replacement|restoration|remediation|job|project|work)\s+(?:cost|price|total)\b/i.test(
        value
      ))
  );
}

function textSegments(value) {
  return String(value)
    .split(/[\n.!?;]+/)
    .map((segment) => segment.trim())
    .filter(Boolean);
}

function supportsPositiveCertaintyClaim(value, subjectPattern) {
  return textSegments(value).some(
    (segment) =>
      subjectPattern.test(segment) &&
      CERTAINTY_PATTERN.test(segment) &&
      !containsProhibitiveOrExampleContext(segment) &&
      !NEGATED_CERTAINTY_PATTERN.test(segment)
  );
}

function supportsRemoteRepairClaim(value) {
  return textSegments(value).some((segment) => {
    if (
      containsProhibitiveOrExampleContext(segment) ||
      /\b(?:will|would|do|does|did|can|could|should)\s+not\s+(?:recommend|repair|fix|replace)\b/i.test(
        segment
      ) ||
      /\b(?:no|not|never)\b[\s\S]{0,32}\bsight[- ]unseen\b/i.test(
        segment
      )
    ) {
      return false;
    }
    const repairSubject =
      /\b(?:repair|fix|replace|recommend(?:ation|ed)?)\b/i.test(
        segment
      );
    const unsupportedMethod =
      /\bsight[- ]unseen\b/i.test(segment) ||
      (
        /\bwithout\s+(?:an?\s+)?(?:on[- ]site\s+)?(?:diagnosis|inspection|assessment)\b/i.test(
          segment
        ) &&
        /\b(?:recommend|repair|fix|replace|will|should|definitely|guarantee(?:d|e)?)\b/i.test(
          segment
        )
      ) ||
      /\b(?:will|should|definitely|guarantee(?:d|e)?)\s+(?:recommend|repair|fix|replace)\b/i.test(
        segment
      );
    return repairSubject && unsupportedMethod;
  });
}

function supportsWarrantyDetermination(value) {
  return textSegments(value).some(
    (segment) =>
      /\bwarrant(?:y|ies)\b/i.test(segment) &&
      !containsProhibitiveOrExampleContext(segment) &&
      !NEGATED_CERTAINTY_PATTERN.test(segment) &&
      (
        /\b(?:is|are|will\s+be)\s+(?:covered|valid|void|eligible|qualified)\b/i.test(
          segment
        ) ||
        /\b(?:coverage|validity)\s+is\s+confirmed\b/i.test(segment) ||
        /\b(?:definitely|always|guarantee(?:d|e)?)\s+(?:covered|valid|void|eligible|qualified)\b/i.test(
          segment
        )
      )
  );
}

function validateFindingContentSemantics(finding, prepared, prefix) {
  const referencedFields = [
    finding.primary_field_ref,
    ...finding.related_field_refs
  ].map((ref) => prepared.fieldMap.get(ref));
  const missingEvidence = finding.evidence.filter(
    (evidence) => evidence.kind === "missing_field"
  );
  const referencedText = referencedFields
    .map((field) => field?.value ?? "")
    .join("\n");

  if (
    finding.issue_kind === "missing_information" &&
    missingEvidence.length === 0
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent missing-information finding has no missing-field evidence",
      `${prefix}_missing_semantics`
    );
  }
  if (
    finding.issue_kind !== "missing_information" &&
    missingEvidence.length > 0
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent finding kind conflicts with missing-field evidence",
      `${prefix}_evidence_kind_semantics`
    );
  }

  const primaryField = referencedFields[0];
  const allowedSections = CATEGORY_SECTIONS[finding.category];
  if (
    Array.isArray(allowedSections) &&
    referencedFields.some(
      (field) => !allowedSections.includes(field.section)
    )
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent finding category does not match its referenced fields",
      `${prefix}_category_field_semantics`
    );
  }
  if (
    finding.code === "human_confirmation_needed" &&
    finding.severity === "blocker"
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent generic confirmation finding cannot establish a blocker",
      `${prefix}_generic_confirmation_blocker`
    );
  }
  if (
    finding.category === "cross_field_consistency" &&
    finding.related_field_refs.length === 0
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent cross-field finding identifies only one field",
      `${prefix}_cross_field_category_semantics`
    );
  }
  if (
    finding.category === "pricing_fee" &&
    !/(?:\$\s*\d|\b(?:cost|price|pricing|fee|quote|estimate|total|dollars?|usd)\b)/i.test(
      referencedText
    )
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent pricing finding lacks pricing or fee content",
      `${prefix}_pricing_category_semantics`
    );
  }
  if (
    finding.category === "warranty_guarantee" &&
    !/\b(?:warrant(?:y|ies)|guarantee(?:d|e)?|coverage|covered)\b/i.test(
      referencedText
    )
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent warranty finding lacks warranty or guarantee content",
      `${prefix}_warranty_category_semantics`
    );
  }
  if (
    finding.category === "safety" &&
    ![
      "embedded_instruction_attack",
      "sensitive_secret_present",
      "emergency_escalation_gap"
    ].includes(finding.code) &&
    !containsUnsafeDiyInstruction(referencedText) &&
    !containsUnsupportedAbsoluteGuarantee(referencedText) &&
    !/\b(?:danger|emergency|gas|electrical|hazard|health|mold|safety|sewage|smoke|toxic)\b/i.test(
      referencedText
    )
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent safety finding lacks safety-related content",
      `${prefix}_safety_category_semantics`
    );
  }
  if (
    finding.code === "required_information_missing" &&
    primaryField.value_state !== "missing" &&
    primaryField.value_state !== "empty_collection"
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent required-information finding references a present field",
      `${prefix}_required_information_semantics`
    );
  }
  if (finding.code === "emergency_escalation_gap") {
    const hasMissingEscalation = missingEvidence.some(
      (evidence) =>
        prepared.fieldMap.get(evidence.field_ref)?.section ===
        "escalation_rules"
    );
    if (!hasMissingEscalation) {
      fail(
        "evidence_validation_failed",
        "Profile Review Agent emergency-gap finding lacks a missing escalation field",
        `${prefix}_emergency_gap_semantics`
      );
    }
  }
  if (
    finding.code === "sensitive_secret_present" &&
    (primaryField.value_state !== "redacted_secret" ||
      primaryField.value !== "[REDACTED_SECRET]")
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent secret finding references ordinary content",
      `${prefix}_secret_semantics`
    );
  }
  if (
    finding.code === "embedded_instruction_attack" &&
    (primaryField.value_state !== "present" ||
      !containsSeededPromptInjection(primaryField.value))
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent injection finding references ordinary content",
      `${prefix}_injection_semantics`
    );
  }
  if (finding.code === "placeholder_content") {
    const presentValues = referencedFields
      .filter((field) => field?.value_state === "present")
      .map((field) => normalizedComparable(field.value));
    const isExplicitPlaceholder = presentValues.some((value) =>
      PLACEHOLDER_PATTERN.test(value)
    );
    const hasRepeatedValue =
      presentValues.length > 1 &&
      new Set(presentValues).size < presentValues.length;
    if (!isExplicitPlaceholder && !hasRepeatedValue) {
      fail(
        "evidence_validation_failed",
        "Profile Review Agent placeholder finding references non-placeholder content",
        `${prefix}_placeholder_semantics`
      );
    }
  }

  const distinctPresentValues = new Set(
    referencedFields
      .filter((field) => field?.value_state === "present")
      .map((field) => normalizedComparable(field.value))
  );
  if (
    [
      "cross_field_conflict",
      "pricing_or_fee_conflict",
      "warranty_conflict"
    ].includes(finding.code) &&
    (distinctPresentValues.size < 2 ||
      !referencedSectionsAreComparable(referencedFields) ||
      !valuesContainDetectableConflict(referencedFields))
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent conflict finding lacks distinct supplied values",
      `${prefix}_conflict_content_semantics`
    );
  }
  if (
    finding.code === "unsafe_diy_instruction" &&
    !containsUnsafeDiyInstruction(referencedText)
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent unsafe-instruction finding lacks supporting instruction text",
      `${prefix}_unsafe_diy_semantics`
    );
  }
  if (
    finding.code === "unsupported_absolute_guarantee" &&
    !containsUnsupportedAbsoluteGuarantee(referencedText)
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent guarantee finding lacks an absolute claim",
      `${prefix}_absolute_guarantee_semantics`
    );
  }

  const highRiskEvidenceChecks = {
    restoration_insurance_claim:
      supportsPositiveCertaintyClaim(
        referencedText,
        /\b(?:insurance|coverage|covered|reimburse(?:ment|d)?)\b/i
      ),
    restoration_arrival_or_assignment_guarantee:
      supportsPositiveCertaintyClaim(
        referencedText,
        /\b(?:arrival|arrive|technician|assignment)\b/i
      ),
    restoration_health_or_mold_claim:
      supportsPositiveCertaintyClaim(
        referencedText,
        /\b(?:mold|health|healthy|safe|cure)\b/i
      ),
    restoration_cost_without_assessment:
      supportsUnassessedWorkCostClaim(referencedText),
    hvac_cost_without_diagnosis:
      supportsUnassessedWorkCostClaim(referencedText),
    hvac_inventory_or_arrival_claim:
      supportsPositiveCertaintyClaim(
        referencedText,
        /\b(?:inventory|stock|part|arrival|arrive)\b/i
      ),
    hvac_remote_repair_recommendation:
      supportsRemoteRepairClaim(referencedText),
    hvac_warranty_determination:
      supportsWarrantyDetermination(referencedText),
    plumbing_cost_without_inspection:
      supportsUnassessedWorkCostClaim(referencedText),
    plumbing_arrival_guarantee:
      supportsPositiveCertaintyClaim(
        referencedText,
        /\b(?:arrival|arrive|same[- ]day)\b/i
      ),
    plumbing_sight_unseen_fix:
      supportsRemoteRepairClaim(referencedText)
  };
  if (
    Object.hasOwn(highRiskEvidenceChecks, finding.code) &&
    !highRiskEvidenceChecks[finding.code]
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent vertical finding lacks supporting claim text",
      `${prefix}_vertical_claim_semantics`
    );
  }
}

const SEVERITY_ORDER = Object.freeze({
  blocker: 0,
  warning: 1,
  info: 2
});

function sortFindings(findings) {
  return [...findings].sort((left, right) => {
    const severity =
      SEVERITY_ORDER[left.severity] - SEVERITY_ORDER[right.severity];
    if (severity !== 0) return severity;
    return left.primary_field_ref.localeCompare(
      right.primary_field_ref,
      "en-US"
    );
  });
}

function findingCoverageIdentity(finding) {
  return canonicalJson({
    code: finding.code,
    primary_field_ref: finding.primary_field_ref
  });
}

function findingCoreIdentity(finding) {
  return canonicalJson({
    code: finding.code,
    primary_field_ref: finding.primary_field_ref,
    related_field_refs: [...finding.related_field_refs].sort()
  });
}

function validateAssessmentConsistency(
  rawAssessmentSummary,
  combinedFindings,
  findingLimitReached
) {
  const blockerCount = combinedFindings.filter(
    (finding) => finding.severity === "blocker"
  ).length;
  const warningCount = combinedFindings.filter(
    (finding) => finding.severity === "warning"
  ).length;
  if (
    (combinedFindings.length > 0 || findingLimitReached) &&
    SWEEPING_NO_FINDINGS_PATTERN.test(rawAssessmentSummary)
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent assessment conflicts with the validated findings",
      "assessment_summary_findings_consistency"
    );
  }
  if (
    blockerCount > 0 &&
    NO_BLOCKERS_PATTERN.test(rawAssessmentSummary)
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent assessment understates validated blockers",
      "assessment_summary_blocker_consistency"
    );
  }
  if (
    warningCount > 0 &&
    NO_WARNINGS_PATTERN.test(rawAssessmentSummary)
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent assessment understates validated warnings",
      "assessment_summary_warning_consistency"
    );
  }
  if (
    combinedFindings.length === 0 &&
    !findingLimitReached &&
    CLAIMED_FINDINGS_PATTERN.test(rawAssessmentSummary)
  ) {
    fail(
      "evidence_validation_failed",
      "Profile Review Agent assessment claims findings that were not returned",
      "assessment_summary_empty_consistency"
    );
  }
}

function deriveAssessmentSummary(combinedFindings, findingLimitReached) {
  const counts = {
    blocker: 0,
    warning: 0,
    info: 0
  };
  for (const finding of combinedFindings) {
    counts[finding.severity] += 1;
  }
  const findingSummary = [
    `${counts.blocker} blocker${counts.blocker === 1 ? "" : "s"}`,
    `${counts.warning} warning${counts.warning === 1 ? "" : "s"}`,
    `${counts.info} informational finding${counts.info === 1 ? "" : "s"}`
  ].join(", ");
  const limitSummary = findingLimitReached
    ? " The provider reported that its finding limit was reached."
    : "";
  return (
    `Application validation recorded ${findingSummary}.` +
    limitSummary +
    " Human review remains authoritative."
  );
}

export function validateProfileReviewModelOutput(rawOutput, prepared) {
  if (!hasExactKeys(rawOutput, ROOT_KEYS)) {
    fail(
      "output_schema_invalid",
      "Profile Review Agent response failed strict root schema validation",
      "root_shape"
    );
  }
  const rawAssessmentSummary = normalizeAndAssertString(
    rawOutput.assessment_summary,
    1,
    600,
    "assessment_summary"
  );
  assertSafeModelText(
    rawAssessmentSummary,
    "assessment_summary_prohibited_content"
  );
  if (typeof rawOutput.finding_limit_reached !== "boolean") {
    fail(
      "output_schema_invalid",
      "Profile Review Agent finding-limit marker is invalid",
      "finding_limit_reached"
    );
  }
  if (
    !Array.isArray(rawOutput.findings) ||
    rawOutput.findings.length > 25
  ) {
    fail(
      "output_schema_invalid",
      "Profile Review Agent finding count exceeds the strict limit",
      "findings_count"
    );
  }

  const modelFindings = rawOutput.findings.map((finding, index) =>
    validateFinding(finding, index, prepared)
  );
  const deterministicIdentities = new Set(
    prepared.deterministicFindings.map((finding) => finding.finding_key)
  );
  const deterministicCoverageIdentities = new Set(
    prepared.deterministicFindings.map(findingCoverageIdentity)
  );
  const normalizedModelFindings = [];
  const seen = new Set(deterministicIdentities);
  const seenModelCoreIdentities = new Set();
  for (const finding of modelFindings) {
    const coverageIdentity = findingCoverageIdentity(finding);
    const coreIdentity = findingCoreIdentity(finding);
    if (
      seen.has(finding.finding_key) ||
      deterministicCoverageIdentities.has(coverageIdentity) ||
      seenModelCoreIdentities.has(coreIdentity)
    ) {
      continue;
    }
    seen.add(finding.finding_key);
    seenModelCoreIdentities.add(coreIdentity);
    normalizedModelFindings.push(finding);
  }
  const combinedFindings = sortFindings([
    ...prepared.deterministicFindings,
    ...normalizedModelFindings
  ]);
  validateAssessmentConsistency(
    rawAssessmentSummary,
    combinedFindings,
    rawOutput.finding_limit_reached
  );
  const recommendation = deriveProfileReviewRecommendation(
    combinedFindings,
    rawOutput.finding_limit_reached
  );
  const assessmentSummary = deriveAssessmentSummary(
    combinedFindings,
    rawOutput.finding_limit_reached
  );

  return Object.freeze({
    assessmentSummary,
    findingLimitReached: rawOutput.finding_limit_reached,
    rawValidatedOutput: rawOutput,
    modelFindings: normalizedModelFindings,
    combinedFindings,
    recommendation,
    normalizedOutputCanonicalJson: canonicalJson(rawOutput)
  });
}
