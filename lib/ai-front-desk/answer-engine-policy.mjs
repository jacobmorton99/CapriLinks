// Pure AI Front Desk answer-engine logic: question classification, escalation
// signal detection, confidence scoring, and fallback/escalation decisions.
// No I/O, no provider calls — directly unit-testable, mirrors
// knowledge-policy.mjs / readiness-policy.mjs. lib/ai-front-desk/answer-engine.ts
// is the thin orchestrator that fetches data and calls these functions.

// Only these types represent answerable customer-facing facts. Rule lists
// (escalation_rules, lead_qualification_rules, communication_rules) and
// website_knowledge are operational/unvalidated, not "ask and get an answer"
// content, so question classification never targets them.
export const ANSWERABLE_SOURCE_TYPES = [
  "business_identity",
  "hours",
  "service_area",
  "services",
  "policies",
  "staff_directory",
  "faqs"
];

export const CONFIDENCE_ESCALATION_THRESHOLD = 50;

const TYPE_KEYWORDS = [
  ["business_identity", /\b(address|phone number|business name|who are you|what is your business|your name)\b/i],
  ["hours", /\b(hours?|open|close|closing|opening hours|what time)\b/i],
  ["service_area", /\b(areas?|zip|cit(y|ies)|travel to|serve|service area|where (do|are) you)\b/i],
  ["services", /\b(service|offer|do you do|provide|repair|install)\b/i],
  ["policies", /\b(polic|refund|cancel|warrant|guarantee|deposit)\b/i],
  ["staff_directory", /\b(who (is|can)|speak (to|with)|talk to|manager|owner|contact person)\b/i]
];

// Deterministic keyword classifier — no NLU/embeddings. Checks specific
// intents first; falls back to "faqs" as the generic knowledge-base match;
// returns null only for a genuinely empty/unrecognizable question.
export function classifyQuestionSourceType(question) {
  const trimmed = (question ?? "").trim();
  if (!trimmed) return null;
  for (const [sourceType, pattern] of TYPE_KEYWORDS) {
    if (pattern.test(trimmed)) return sourceType;
  }
  return "faqs";
}

const POLICY_SENSITIVE_PATTERN = /\b(refund|complaint|lawsuit|legal action|lawyer|sue|discriminat|injur(y|ed)|accident|liab)/i;
const NEEDS_HUMAN_PATTERN = /\b(speak (to|with) (a |someone)?(person|human|representative|agent)|talk to (a )?(person|human|manager)|real person|human (please|now)|representative)\b/i;
const URGENT_PATTERN = /\b(asap|urgent|emergency|right now|immediately|today)\b/i;

export function detectEscalationSignals(question) {
  const trimmed = (question ?? "").trim();
  return {
    policySensitive: POLICY_SENSITIVE_PATTERN.test(trimmed),
    needsHuman: NEEDS_HUMAN_PATTERN.test(trimmed),
    urgentUnqualified: URGENT_PATTERN.test(trimmed)
  };
}

const HEALTH_BASE_CONFIDENCE = {
  ready: 90,
  incomplete: 60,
  needs_review: 50,
  stale: 30,
  missing: 0
};

// Confidence considers: source availability, source health, source type
// relevance (did we even match a type), fallback conditions, and escalation
// triggers — simple and deterministic, no learned weights. A request that
// needs a human or touches a policy-sensitive topic is never something the
// engine should be "confident" about answering itself, regardless of how
// complete the underlying source is.
export function computeConfidence({ matchedSourceType, source, escalationSignals }) {
  if (escalationSignals.needsHuman || escalationSignals.policySensitive) return 0;
  if (!matchedSourceType || !source) return 0;

  let confidence = HEALTH_BASE_CONFIDENCE[source.health] ?? 0;
  if (escalationSignals.urgentUnqualified) confidence = Math.max(0, confidence - 20);
  return Math.max(0, Math.min(100, confidence));
}

export const FALLBACK_TEMPLATES = {
  unknown_answer: "I'm not fully confident in that answer. I'll have a team member confirm the details and follow up with you.",
  missing_knowledge: "I don't have that information on file yet. I'll make sure a team member gets back to you with the details.",
  stale_knowledge: "Our records for that may be out of date. I'll have a team member confirm the latest details with you.",
  unsupported_request: "I'm not able to help with that request yet. I'll connect you with a team member.",
  needs_human: "I'll connect you with a team member who can help with that right away."
};

// Picks exactly one fallback category, or null when the engine can answer
// directly. "needs_human" covers both an explicit request for a person and a
// policy-sensitive topic (refunds, legal, injury, ...) — both are the
// "high-risk/needs-human inquiry" case from the spec and always win
// regardless of source state.
export function decideFallback({ matchedSourceType, source, confidence, escalationSignals }) {
  if (escalationSignals.needsHuman || escalationSignals.policySensitive) return "needs_human";
  if (!matchedSourceType) return "unsupported_request";
  if (!source) return "missing_knowledge";
  if (source.health === "stale") return "stale_knowledge";
  if (confidence < CONFIDENCE_ESCALATION_THRESHOLD) return "unknown_answer";
  return null;
}

// Escalation is a superset of fallback reasons — a confident, grounded
// answer can still need escalation (e.g. a policy-sensitive topic the
// engine *can* technically answer but shouldn't without a human review).
export function decideEscalation({ confidence, source, escalationSignals }) {
  const reasons = [];
  if (escalationSignals.needsHuman) reasons.push("needs_human");
  if (escalationSignals.policySensitive) reasons.push("policy_sensitive");
  if (escalationSignals.urgentUnqualified) reasons.push("urgent_unqualified");
  if (!source) reasons.push("missing_source");
  else if (source.health === "stale") reasons.push("stale_source");
  if (confidence < CONFIDENCE_ESCALATION_THRESHOLD) reasons.push("low_confidence");
  return { escalate: reasons.length > 0, reasons };
}

export function buildGroundedAnswer(source) {
  return `${source.title}: ${source.summary ?? "No additional detail on file."}`;
}

// Full pure evaluation given a question and the (possibly null) resolved
// knowledge source for the classified type. No I/O.
export function evaluateQuestion({ question, source }) {
  const matchedSourceType = classifyQuestionSourceType(question);
  const escalationSignals = detectEscalationSignals(question);
  const confidence = computeConfidence({ matchedSourceType, source, escalationSignals });
  const fallbackCategory = decideFallback({ matchedSourceType, source, confidence, escalationSignals });
  const escalation = decideEscalation({ confidence, source, escalationSignals });
  const answer = fallbackCategory ? FALLBACK_TEMPLATES[fallbackCategory] : buildGroundedAnswer(source);

  return { matchedSourceType, escalationSignals, confidence, fallbackCategory, escalation, answer };
}
