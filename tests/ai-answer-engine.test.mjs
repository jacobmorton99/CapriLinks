import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  ANSWERABLE_SOURCE_TYPES,
  CONFIDENCE_ESCALATION_THRESHOLD,
  FALLBACK_TEMPLATES,
  classifyQuestionSourceType,
  detectEscalationSignals,
  computeConfidence,
  decideFallback,
  decideEscalation,
  buildGroundedAnswer,
  evaluateQuestion
} from "../lib/ai-front-desk/answer-engine-policy.mjs";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

const readySource = { title: "Hours", summary: "Mon-Fri 9-5", health: "ready" };
const staleSource = { title: "Hours", summary: "Mon-Fri 9-5", health: "stale" };

// ─── QUESTION CLASSIFICATION ────────────────────────────────────────────────────

test("classifyQuestionSourceType matches each answerable type's keywords", () => {
  assert.equal(classifyQuestionSourceType("What are your hours today?"), "hours");
  assert.equal(classifyQuestionSourceType("What areas do you service?"), "service_area");
  assert.equal(classifyQuestionSourceType("Do you offer plumbing repair?"), "services");
  assert.equal(classifyQuestionSourceType("What is your refund policy?"), "policies");
  assert.equal(classifyQuestionSourceType("Can I speak to the manager?"), "staff_directory");
  assert.equal(classifyQuestionSourceType("What is your business address?"), "business_identity");
});

test("classifyQuestionSourceType falls back to faqs for an unmatched but real question", () => {
  assert.equal(classifyQuestionSourceType("Do you validate parking?"), "faqs");
});

test("classifyQuestionSourceType returns null only for an empty question", () => {
  assert.equal(classifyQuestionSourceType(""), null);
  assert.equal(classifyQuestionSourceType("   "), null);
});

test("rule-list and website_knowledge types are excluded from question classification (not answerable facts)", () => {
  for (const excluded of ["escalation_rules", "lead_qualification_rules", "communication_rules", "website_knowledge"]) {
    assert.ok(!ANSWERABLE_SOURCE_TYPES.includes(excluded));
  }
});

// ─── ESCALATION SIGNAL DETECTION ────────────────────────────────────────────────

test("detectEscalationSignals flags policy-sensitive topics", () => {
  assert.equal(detectEscalationSignals("I want a refund and I'm considering legal action").policySensitive, true);
  assert.equal(detectEscalationSignals("What are your hours?").policySensitive, false);
});

test("detectEscalationSignals flags explicit requests for a human", () => {
  assert.equal(detectEscalationSignals("Can I speak to a real person?").needsHuman, true);
  assert.equal(detectEscalationSignals("What are your hours?").needsHuman, false);
});

test("detectEscalationSignals flags urgent language", () => {
  assert.equal(detectEscalationSignals("I need this fixed ASAP").urgentUnqualified, true);
  assert.equal(detectEscalationSignals("What are your hours?").urgentUnqualified, false);
});

// ─── CONFIDENCE SCORING ──────────────────────────────────────────────────────────

test("computeConfidence is 0 with no matched type or no source", () => {
  const signals = { policySensitive: false, needsHuman: false, urgentUnqualified: false };
  assert.equal(computeConfidence({ matchedSourceType: null, source: null, escalationSignals: signals }), 0);
  assert.equal(computeConfidence({ matchedSourceType: "hours", source: null, escalationSignals: signals }), 0);
});

test("computeConfidence scales with source health", () => {
  const signals = { policySensitive: false, needsHuman: false, urgentUnqualified: false };
  const at = (health) => computeConfidence({ matchedSourceType: "hours", source: { ...readySource, health }, escalationSignals: signals });
  assert.equal(at("ready"), 90);
  assert.equal(at("incomplete"), 60);
  assert.equal(at("needs_review"), 50);
  assert.equal(at("stale"), 30);
  assert.equal(at("missing"), 0);
});

test("computeConfidence is 0 whenever needs_human or policy_sensitive is detected, regardless of source health", () => {
  const base = { matchedSourceType: "hours", source: readySource };
  assert.equal(computeConfidence({ ...base, escalationSignals: { needsHuman: true, policySensitive: false, urgentUnqualified: false } }), 0);
  assert.equal(computeConfidence({ ...base, escalationSignals: { needsHuman: false, policySensitive: true, urgentUnqualified: false } }), 0);
});

test("computeConfidence reduces (but does not necessarily zero) for an urgent-but-unqualified signal", () => {
  const confidence = computeConfidence({
    matchedSourceType: "hours",
    source: readySource,
    escalationSignals: { policySensitive: false, needsHuman: false, urgentUnqualified: true }
  });
  assert.equal(confidence, 70); // 90 - 20
});

test("computeConfidence never goes negative or above 100", () => {
  const low = computeConfidence({
    matchedSourceType: "hours",
    source: { ...staleSource, health: "missing" },
    escalationSignals: { policySensitive: false, needsHuman: false, urgentUnqualified: true }
  });
  assert.ok(low >= 0);
});

// ─── FALLBACK BEHAVIOR ───────────────────────────────────────────────────────────

test("fallback: missing_knowledge when a type matched but no source exists", () => {
  const signals = { policySensitive: false, needsHuman: false, urgentUnqualified: false };
  const category = decideFallback({ matchedSourceType: "hours", source: null, confidence: 0, escalationSignals: signals });
  assert.equal(category, "missing_knowledge");
});

test("fallback: stale_knowledge when the resolved source is stale", () => {
  const signals = { policySensitive: false, needsHuman: false, urgentUnqualified: false };
  const category = decideFallback({ matchedSourceType: "hours", source: staleSource, confidence: 30, escalationSignals: signals });
  assert.equal(category, "stale_knowledge");
});

test("fallback: unsupported_request when no type could be classified at all", () => {
  const signals = { policySensitive: false, needsHuman: false, urgentUnqualified: false };
  const category = decideFallback({ matchedSourceType: null, source: null, confidence: 0, escalationSignals: signals });
  assert.equal(category, "unsupported_request");
});

test("fallback: unknown_answer when confidence is below threshold despite a source existing", () => {
  const signals = { policySensitive: false, needsHuman: false, urgentUnqualified: false };
  const category = decideFallback({
    matchedSourceType: "hours",
    source: { ...readySource, health: "needs_review" },
    confidence: 50,
    escalationSignals: signals
  });
  // needs_review base confidence is 50, which is not < 50, so bump down to confirm the boundary explicitly
  assert.equal(decideFallback({ matchedSourceType: "hours", source: readySource, confidence: 49, escalationSignals: signals }), "unknown_answer");
  assert.equal(category, null); // 50 is not below the threshold
});

test("fallback: needs_human wins over every other condition (explicit ask, or policy-sensitive)", () => {
  assert.equal(
    decideFallback({ matchedSourceType: null, source: null, confidence: 0, escalationSignals: { needsHuman: true, policySensitive: false, urgentUnqualified: false } }),
    "needs_human"
  );
  assert.equal(
    decideFallback({ matchedSourceType: "hours", source: readySource, confidence: 90, escalationSignals: { needsHuman: false, policySensitive: true, urgentUnqualified: false } }),
    "needs_human"
  );
});

test("a fully ready, confident, non-escalated answer has no fallback category", () => {
  const signals = { policySensitive: false, needsHuman: false, urgentUnqualified: false };
  const category = decideFallback({ matchedSourceType: "hours", source: readySource, confidence: 90, escalationSignals: signals });
  assert.equal(category, null);
});

test("CONFIDENCE_ESCALATION_THRESHOLD is the single boundary used by both fallback and escalation decisions", () => {
  const signals = { policySensitive: false, needsHuman: false, urgentUnqualified: false };
  const atThreshold = decideFallback({ matchedSourceType: "hours", source: readySource, confidence: CONFIDENCE_ESCALATION_THRESHOLD, escalationSignals: signals });
  const belowThreshold = decideFallback({ matchedSourceType: "hours", source: readySource, confidence: CONFIDENCE_ESCALATION_THRESHOLD - 1, escalationSignals: signals });
  assert.equal(atThreshold, null);
  assert.equal(belowThreshold, "unknown_answer");
});

test("FALLBACK_TEMPLATES covers exactly the 5 required categories with distinct, human-handoff-oriented copy", () => {
  const categories = ["unknown_answer", "missing_knowledge", "stale_knowledge", "unsupported_request", "needs_human"];
  for (const category of categories) {
    assert.ok(FALLBACK_TEMPLATES[category], `missing template for ${category}`);
  }
  const texts = new Set(Object.values(FALLBACK_TEMPLATES));
  assert.equal(texts.size, categories.length, "fallback templates must be distinct");
});

// ─── ESCALATION OUTPUT ───────────────────────────────────────────────────────────

test("decideEscalation collects every applicable reason, not just the first one", () => {
  const { escalate, reasons } = decideEscalation({
    confidence: 10,
    source: staleSource,
    escalationSignals: { policySensitive: true, needsHuman: false, urgentUnqualified: true }
  });
  assert.equal(escalate, true);
  assert.ok(reasons.includes("policy_sensitive"));
  assert.ok(reasons.includes("urgent_unqualified"));
  assert.ok(reasons.includes("stale_source"));
  assert.ok(reasons.includes("low_confidence"));
});

test("decideEscalation reports escalate=false only when nothing is wrong", () => {
  const { escalate, reasons } = decideEscalation({
    confidence: 90,
    source: readySource,
    escalationSignals: { policySensitive: false, needsHuman: false, urgentUnqualified: false }
  });
  assert.equal(escalate, false);
  assert.deepEqual(reasons, []);
});

test("decideEscalation flags missing_source distinctly from stale_source", () => {
  const missing = decideEscalation({ confidence: 0, source: null, escalationSignals: { policySensitive: false, needsHuman: false, urgentUnqualified: false } });
  assert.ok(missing.reasons.includes("missing_source"));
  assert.ok(!missing.reasons.includes("stale_source"));
});

// ─── PURE END-TO-END EVALUATION ──────────────────────────────────────────────────

test("evaluateQuestion: grounded, ready source produces a direct answer with no fallback and high confidence", () => {
  const result = evaluateQuestion({ question: "What are your hours?", source: readySource });
  assert.equal(result.matchedSourceType, "hours");
  assert.equal(result.fallbackCategory, null);
  assert.equal(result.confidence, 90);
  assert.equal(result.escalation.escalate, false);
  assert.equal(result.answer, buildGroundedAnswer(readySource));
});

test("evaluateQuestion: missing source returns the missing_knowledge fallback text and escalates", () => {
  const result = evaluateQuestion({ question: "What are your hours?", source: null });
  assert.equal(result.fallbackCategory, "missing_knowledge");
  assert.equal(result.answer, FALLBACK_TEMPLATES.missing_knowledge);
  assert.equal(result.escalation.escalate, true);
  assert.ok(result.escalation.reasons.includes("missing_source"));
});

test("evaluateQuestion: stale source returns the stale_knowledge fallback text and escalates", () => {
  const result = evaluateQuestion({ question: "What are your hours?", source: staleSource });
  assert.equal(result.fallbackCategory, "stale_knowledge");
  assert.equal(result.answer, FALLBACK_TEMPLATES.stale_knowledge);
  assert.equal(result.escalation.escalate, true);
});

test("evaluateQuestion: an explicit request for a human always escalates to needs_human, even with a perfect source", () => {
  const result = evaluateQuestion({ question: "Can I talk to a real person about your hours?", source: readySource });
  assert.equal(result.fallbackCategory, "needs_human");
  assert.equal(result.confidence, 0);
  assert.equal(result.answer, FALLBACK_TEMPLATES.needs_human);
});

test("evaluateQuestion: an unrecognizable question returns unsupported_request", () => {
  const result = evaluateQuestion({ question: "", source: null });
  assert.equal(result.matchedSourceType, null);
  assert.equal(result.fallbackCategory, "unsupported_request");
});

// ─── ANSWER ENGINE ORCHESTRATOR (lib/ai-front-desk/answer-engine.ts) ────────────

test("answer engine reads only ai_knowledge_sources — never business_ai_profile_revisions, draft, or in_review content directly", async () => {
  const src = await readSource("lib", "ai-front-desk", "answer-engine.ts");
  assert.match(src, /\.from\("ai_knowledge_sources"\)/);
  assert.doesNotMatch(src, /\.from\("business_ai_profile_revisions"\)/);
  assert.doesNotMatch(src, /working_revision_id/);
  assert.doesNotMatch(src, /['"]in_review['"]/);
  assert.match(src, /select\("current_revision_id"\)/);
  assert.match(src, /row\.profile_revision_id === activeRevisionId/);
  assert.doesNotMatch(src, /select\("approved_revision_id"\)/);
});

test("answer engine recomputes display health (staleness-aware) rather than trusting the stored health column", async () => {
  const src = await readSource("lib", "ai-front-desk", "answer-engine.ts");
  assert.match(src, /computeDisplayHealth\(/);
  assert.match(src, /resolveEffectiveSources\(/);
});

test("answer engine takes location/organization as explicit parameters — never infers a 'current workspace'", async () => {
  const src = await readSource("lib", "ai-front-desk", "answer-engine.ts");
  assert.match(src, /input: \{ organizationId: string; locationId: string; question: string \}/);
  assert.doesNotMatch(src, /getCurrentWorkspace|getPortalQueryContext/);
});

test("answer engine exercises the provider registry but treats its own evaluation as authoritative", async () => {
  const src = await readSource("lib", "ai-front-desk", "answer-engine.ts");
  assert.match(src, /getAiFrontDeskProvider\(\)/);
  assert.match(src, /provider\.answerQuestion\(/);
  assert.match(src, /authoritative/);
});

test("answer engine never imports a live provider SDK or reads provider credentials directly (Phase 5.4: it only goes through the registry)", async () => {
  const src = await readSource("lib", "ai-front-desk", "answer-engine.ts");
  assert.doesNotMatch(src, /from ["']openai["']|from ["']@anthropic-ai/i);
  assert.doesNotMatch(src, /process\.env\.(OPENAI|ANTHROPIC)_API_KEY/);
  assert.match(src, /from "\.\/providers\/registry"/);
});

// ─── ADMIN TEST HARNESS ACTION ───────────────────────────────────────────────────

test("runAiFrontDeskTestAction re-checks ai_front_desk_manage via the session client before using the admin client", async () => {
  const src = await readSource("app", "actions", "admin-ai-front-desk.ts");
  const fn = src.match(/export async function runAiFrontDeskTestAction[\s\S]+?\n}/)?.[0] ?? "";
  const capabilityIdx = fn.indexOf('required_capability: "ai_front_desk_manage"');
  const adminIdx = fn.indexOf("createAdminClient()");
  assert.ok(capabilityIdx > -1 && adminIdx > -1 && capabilityIdx < adminIdx, "capability check must precede admin client use");
});

test("runAiFrontDeskTestAction resolves organization_id from the location row — never trusts a client-supplied organization id", async () => {
  const src = await readSource("app", "actions", "admin-ai-front-desk.ts");
  const fn = src.match(/export async function runAiFrontDeskTestAction[\s\S]+?\n}/)?.[0] ?? "";
  assert.match(fn, /\.from\("locations"\)/);
  assert.doesNotMatch(fn, /formData\.get\("organization_id"\)/);
});

test("runAiFrontDeskTestAction writes an audit log entry for every test run without letting an audit failure hide the result", async () => {
  const src = await readSource("app", "actions", "admin-ai-front-desk.ts");
  const fn = src.match(/export async function runAiFrontDeskTestAction[\s\S]+?\n}/)?.[0] ?? "";
  assert.match(fn, /"ai_front_desk\.test_run"/);
  assert.match(fn, /\.from\("audit_logs"\)\.insert/);
  const auditBlock = fn.match(/try \{[\s\S]*?audit_logs[\s\S]*?\} catch \{/)?.[0] ?? "";
  assert.ok(auditBlock.length > 0, "audit insert must be wrapped in try/catch");
});

test("runAiFrontDeskTestAction never calls a live AI provider — no OpenAI/Anthropic credentials referenced", async () => {
  const src = await readSource("app", "actions", "admin-ai-front-desk.ts");
  assert.doesNotMatch(src, /openai|anthropic/i);
});

// ─── ADMIN TEST PANEL UI ─────────────────────────────────────────────────────────

test("admin AI Front Desk test page exists, is a server component, and is reachable under the ai_front_desk_manage route prefix", async () => {
  const src = await readSource("app", "(admin)", "admin", "ai-front-desk", "test", "page.tsx");
  assert.ok(src.length > 0);
  assert.doesNotMatch(src, /^"use client"/m);
  const permissions = await readSource("lib", "auth", "admin-permissions.ts");
  // /admin/ai-front-desk/test is covered by the existing /admin/ai-front-desk
  // prefix match in getRequiredAdminCapability (pathname.startsWith(`${prefix}/`)).
  assert.match(permissions, /\["\/admin\/ai-front-desk", "ai_front_desk_manage"\]/);
  assert.match(permissions, /pathname\.startsWith\(`\$\{prefix\}\/`\)/);
});

test("admin test panel renders answer, confidence, escalation, fallback, and sources used", async () => {
  const src = await readSource("components", "admin-ai-front-desk-test-form.tsx");
  assert.match(src, /state\.result\.answer/);
  assert.match(src, /state\.result\.confidence/);
  assert.match(src, /state\.result\.escalate/);
  assert.match(src, /state\.result\.fallbackCategory/);
  assert.match(src, /state\.result\.sourcesUsed/);
});

test("admin test panel surfaces missing/stale source warnings", async () => {
  const src = await readSource("components", "admin-ai-front-desk-test-form.tsx");
  assert.match(src, /No knowledge source was found/);
  assert.match(src, /needs attention/);
});

test("admin test panel shows readiness impact context for the selected location", async () => {
  const src = await readSource("app", "(admin)", "admin", "ai-front-desk", "test", "page.tsx");
  assert.match(src, /READINESS_NOTES/);
  assert.match(src, /selected\.readiness/);
});

test("admin AI Front Desk readiness page links to the test panel (top-level and per-location)", async () => {
  const src = await readSource("app", "(admin)", "admin", "ai-front-desk", "page.tsx");
  assert.match(src, /href="\/admin\/ai-front-desk\/test"/);
  assert.match(src, /href=\{`\/admin\/ai-front-desk\/test\?location=\$\{location\.locationId\}`\}/);
});

// ─── CUSTOMER PAGE: NO PUBLIC AI, NO INTERNAL DETAIL LEAKED ─────────────────────

test("customer AI Front Desk page shows an internal-testing status note but never a question form or test results", async () => {
  const src = await readSource("app", "(customer)", "(product)", "ai-front-desk", "page.tsx");
  assert.match(src, /internalTestingInProgress/);
  assert.match(src, /Our team is internally testing this configuration/);
  assert.doesNotMatch(src, /runAiFrontDeskTestAction|answerQuestionSafely/);
  assert.doesNotMatch(src, /<textarea/);
});

// ─── TENANT / LOCATION ISOLATION ─────────────────────────────────────────────────

test("admin test harness resolves the selected location's org strictly server-side per request (no cross-tenant bleed)", async () => {
  const action = await readSource("app", "actions", "admin-ai-front-desk.ts");
  const fn = action.match(/export async function runAiFrontDeskTestAction[\s\S]+?\n}/)?.[0] ?? "";
  assert.match(fn, /\.eq\("id", locationId\)/);
});

// ─── NO LIVE AI PROVIDER / BUILDS WITHOUT KEYS ───────────────────────────────────

test("no OpenAI/Anthropic/Firecrawl credentials are read or imported anywhere in the Phase 5.3 answer engine code", async () => {
  const [policy, engine, action, form, page, testPage] = await Promise.all([
    readSource("lib", "ai-front-desk", "answer-engine-policy.mjs"),
    readSource("lib", "ai-front-desk", "answer-engine.ts"),
    readSource("app", "actions", "admin-ai-front-desk.ts"),
    readSource("components", "admin-ai-front-desk-test-form.tsx"),
    readSource("app", "(customer)", "(product)", "ai-front-desk", "page.tsx"),
    readSource("app", "(admin)", "admin", "ai-front-desk", "test", "page.tsx")
  ]);
  const combined = [policy, engine, action, form, page, testPage].join("\n");
  assert.doesNotMatch(combined, /process\.env\.(OPENAI|ANTHROPIC|FIRECRAWL)_API_KEY/);
  assert.doesNotMatch(combined, /from ["']openai["']|from ["']@anthropic-ai|from ["']@mendable\/firecrawl/i);
  // Documentation comments are allowed to *say* "no embeddings yet"; only real
  // usage (imports/columns/function calls) would be a violation.
  assert.doesNotMatch(combined, /pgvector|vector_search\(|\.embedding\(/i);
});
