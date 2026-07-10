import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { runPrescreen, shouldRunPrescreen, DEFAULT_TIMEOUT_MS } from "../lib/profile-prescreen/orchestrator.mjs";
import { parsePrescreenJson } from "../lib/profile-prescreen/validate.mjs";
import { buildSystemPrompt, buildUserPrompt, OUTPUT_INSTRUCTIONS } from "../lib/profile-prescreen/prompt.mjs";
import { serializeRevisionForPrescreen, buildServiceSearchText } from "../lib/profile-prescreen/serialize.mjs";
import {
  RULES_VERSION,
  UNIVERSAL_RULES,
  VERTICAL_RULE_PACKS,
  detectRelevantVerticals,
  buildVerticalGuidance
} from "../lib/profile-prescreen/vertical-rules.mjs";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

function fakeProvider(name, impl) {
  return { name, screenProfile: impl };
}

// ─── ORCHESTRATOR: SUCCESSFUL SCREENING ──────────────────────────────────────────

test("runPrescreen returns a clean result with no flags, stamped with provider/model/rules metadata", async () => {
  const provider = fakeProvider("openai", async () => ({ status: "clean", flags: [], model: "fake-model-1" }));
  const result = await runPrescreen({ provider, request: {}, rulesVersion: "test-v1" });
  assert.equal(result.status, "clean");
  assert.deepEqual(result.flags, []);
  assert.equal(result.provider, "openai");
  assert.equal(result.model, "fake-model-1");
  assert.equal(result.rules_version, "test-v1");
  assert.equal(result.error, null);
  assert.equal(typeof result.checked_at, "string");
  assert.ok(!Number.isNaN(Date.parse(result.checked_at)), "checked_at must be a parseable timestamp");
});

test("runPrescreen returns needs_review with the provider's flags passed through unchanged", async () => {
  const flags = [{ code: "vague_answer", field: "faqs[0]", severity: "warning", note: "Answer is empty filler", evidence: "TBD" }];
  const provider = fakeProvider("anthropic", async () => ({ status: "needs_review", flags, model: "fake-model-2" }));
  const result = await runPrescreen({ provider, request: {}, rulesVersion: "test-v1" });
  assert.equal(result.status, "needs_review");
  assert.deepEqual(result.flags, flags);
  assert.equal(result.provider, "anthropic");
});

// ─── ORCHESTRATOR: PROVIDER FAILURE ───────────────────────────────────────────────

test("runPrescreen converts a provider throw into an unavailable result — never rethrows", async () => {
  const provider = fakeProvider("openai", async () => {
    throw new Error("upstream exploded");
  });
  const result = await runPrescreen({ provider, request: {}, rulesVersion: "test-v1" });
  assert.equal(result.status, "unavailable");
  assert.deepEqual(result.flags, []);
  assert.equal(result.provider, "openai");
  assert.equal(result.model, null);
  assert.equal(result.error.code, "provider_error");
  assert.equal(result.error.message, "upstream exploded");
});

test("runPrescreen reports unavailable with not_configured when no provider is resolved, without calling anything", async () => {
  const result = await runPrescreen({ provider: null, request: {}, rulesVersion: "test-v1" });
  assert.equal(result.status, "unavailable");
  assert.equal(result.provider, null);
  assert.equal(result.model, null);
  assert.equal(result.error.code, "not_configured");
});

// ─── ORCHESTRATOR: TIMEOUT BEHAVIOR ────────────────────────────────────────────────

test("runPrescreen bounds a slow provider to the configured timeout instead of waiting for it to resolve", async () => {
  const provider = fakeProvider("openai", () => new Promise((resolve) => {
    setTimeout(() => resolve({ status: "clean", flags: [], model: "slow-model" }), 200);
  }));
  const start = Date.now();
  const result = await runPrescreen({ provider, request: {}, rulesVersion: "test-v1", timeoutMs: 20 });
  const elapsed = Date.now() - start;
  assert.equal(result.status, "unavailable");
  assert.equal(result.error.code, "timeout");
  assert.ok(elapsed < 150, `expected the race to bound runtime near 20ms, took ${elapsed}ms`);
});

test("DEFAULT_TIMEOUT_MS is within the instructed 3-5 second best-effort inline window", () => {
  assert.ok(DEFAULT_TIMEOUT_MS >= 3000 && DEFAULT_TIMEOUT_MS <= 5000, `DEFAULT_TIMEOUT_MS was ${DEFAULT_TIMEOUT_MS}`);
});

// ─── ORCHESTRATOR: DUPLICATE / RETRIED SUBMISSIONS ────────────────────────────────

test("shouldRunPrescreen only allows a fresh run when no prior result exists on the revision", () => {
  assert.equal(shouldRunPrescreen(null), true);
  assert.equal(shouldRunPrescreen(undefined), true);
  assert.equal(shouldRunPrescreen({ status: "clean", flags: [] }), false);
  assert.equal(shouldRunPrescreen({ status: "unavailable", flags: [], error: { code: "timeout" } }), false);
});

test("lib/profile/prescreen.ts guards against duplicate/retried submissions before calling any provider", async () => {
  const src = await readSource("lib", "profile", "prescreen.ts");
  assert.match(src, /if \(!shouldRunPrescreen\(row\.ai_prescreen\)\) return;/);
  // The guard must run before the provider is resolved/called.
  const guardIdx = src.indexOf("shouldRunPrescreen(row.ai_prescreen)");
  const providerIdx = src.indexOf("getProfilePrescreenProvider()");
  assert.ok(guardIdx > -1 && providerIdx > -1 && guardIdx < providerIdx);
});

// ─── PERSISTED VERSION METADATA ────────────────────────────────────────────────────

test("RULES_VERSION is a stable non-empty string embedded in every persisted result", async () => {
  assert.equal(typeof RULES_VERSION, "string");
  assert.ok(RULES_VERSION.length > 0);
  const provider = fakeProvider("openai", async () => ({ status: "clean", flags: [], model: "m" }));
  const result = await runPrescreen({ provider, request: {}, rulesVersion: RULES_VERSION });
  assert.equal(result.rules_version, RULES_VERSION);
});

test("rules_version is still stamped on an unavailable result (failure doesn't lose version metadata)", async () => {
  const provider = fakeProvider("openai", async () => {
    throw new Error("boom");
  });
  const result = await runPrescreen({ provider, request: {}, rulesVersion: RULES_VERSION });
  assert.equal(result.rules_version, RULES_VERSION);
});

// ─── FLAG SHAPE VALIDATION (validate.mjs) ─────────────────────────────────────────

test("parsePrescreenJson accepts a well-formed clean payload", () => {
  const parsed = parsePrescreenJson(JSON.stringify({ status: "clean", flags: [] }));
  assert.deepEqual(parsed, { status: "clean", flags: [] });
});

test("parsePrescreenJson accepts a well-formed needs_review payload and trims fields", () => {
  const raw = JSON.stringify({
    status: "needs_review",
    flags: [{ code: " contradiction ", field: " hours ", severity: "warning", note: " Sunday hours conflict with an FAQ ", evidence: " closed Sunday vs open 7 days " }]
  });
  const parsed = parsePrescreenJson(raw);
  assert.equal(parsed.status, "needs_review");
  assert.equal(parsed.flags.length, 1);
  assert.deepEqual(parsed.flags[0], {
    code: "contradiction",
    field: "hours",
    severity: "warning",
    note: "Sunday hours conflict with an FAQ",
    evidence: "closed Sunday vs open 7 days"
  });
});

test("parsePrescreenJson strips a markdown code fence before parsing", () => {
  const raw = "```json\n" + JSON.stringify({ status: "clean", flags: [] }) + "\n```";
  const parsed = parsePrescreenJson(raw);
  assert.deepEqual(parsed, { status: "clean", flags: [] });
});

test("parsePrescreenJson rejects invalid JSON", () => {
  assert.throws(() => parsePrescreenJson("not json"));
});

test("parsePrescreenJson rejects an invalid status value", () => {
  assert.throws(() => parsePrescreenJson(JSON.stringify({ status: "approved", flags: [] })));
});

test("parsePrescreenJson rejects clean status with non-empty flags", () => {
  const raw = JSON.stringify({ status: "clean", flags: [{ code: "x", field: "y", severity: "info", note: "n", evidence: "e" }] });
  assert.throws(() => parsePrescreenJson(raw));
});

test("parsePrescreenJson rejects needs_review status with no flags", () => {
  assert.throws(() => parsePrescreenJson(JSON.stringify({ status: "needs_review", flags: [] })));
});

test("parsePrescreenJson rejects an invalid severity (only info/warning are allowed — no block/critical)", () => {
  const raw = JSON.stringify({ status: "needs_review", flags: [{ code: "x", field: "y", severity: "critical", note: "n", evidence: "e" }] });
  assert.throws(() => parsePrescreenJson(raw));
});

test("parsePrescreenJson rejects a flag missing a required field", () => {
  const raw = JSON.stringify({ status: "needs_review", flags: [{ code: "x", field: "y", severity: "info", note: "n" }] });
  assert.throws(() => parsePrescreenJson(raw));
});

test("parsePrescreenJson rejects an unreasonably large number of flags", () => {
  const flags = Array.from({ length: 20 }, (_, i) => ({ code: `c${i}`, field: "f", severity: "info", note: "n", evidence: "e" }));
  assert.throws(() => parsePrescreenJson(JSON.stringify({ status: "needs_review", flags })));
});

test("parsePrescreenJson truncates an oversized evidence/note string instead of throwing", () => {
  const raw = JSON.stringify({
    status: "needs_review",
    flags: [{ code: "x", field: "y", severity: "info", note: "n".repeat(2000), evidence: "e".repeat(2000) }]
  });
  const parsed = parsePrescreenJson(raw);
  assert.ok(parsed.flags[0].note.length <= 1000);
  assert.ok(parsed.flags[0].evidence.length <= 1000);
});

// ─── PROMPT CONTENT (prompt.mjs) ──────────────────────────────────────────────────

test("system prompt frames the AI as advisory-only and never approving/rejecting/blocking", () => {
  const prompt = buildSystemPrompt();
  assert.match(prompt, /never approve, reject, or block/);
  assert.match(prompt, /human always makes that decision/);
});

test("system prompt embeds the strict JSON output contract", () => {
  const prompt = buildSystemPrompt();
  assert.match(prompt, /STRICT JSON only/);
  assert.equal(prompt.includes(OUTPUT_INSTRUCTIONS), true);
});

test("user prompt interpolates universal rules, vertical guidance, and the profile summary", () => {
  const prompt = buildUserPrompt({
    universalRules: "UNIVERSAL_MARKER",
    verticalGuidance: "VERTICAL_MARKER",
    profileSummary: "SUMMARY_MARKER"
  });
  assert.match(prompt, /UNIVERSAL_MARKER/);
  assert.match(prompt, /VERTICAL_MARKER/);
  assert.match(prompt, /SUMMARY_MARKER/);
});

// ─── UNIVERSAL RULES: "CONTACT US FOR PRICING" NUANCE ─────────────────────────────

test("universal rules explicitly instruct against flagging legitimate policies like 'contact us for pricing'", () => {
  assert.match(UNIVERSAL_RULES, /Contact us for pricing/);
  assert.match(UNIVERSAL_RULES, /Do NOT flag it just because it withholds a number/);
});

test("universal rules distinguish placeholder vs. contradiction vs. safety-deflection as the only flag conditions", () => {
  assert.match(UNIVERSAL_RULES, /lazy placeholder/);
  assert.match(UNIVERSAL_RULES, /contradicts/);
  assert.match(UNIVERSAL_RULES, /deflects/);
});

// ─── VERTICAL DETECTION (locked verticals: Restoration, HVAC, Plumbing) ──────────

test("the three locked internal verticals are exactly Restoration, HVAC, and Plumbing", () => {
  assert.deepEqual(new Set(Object.keys(VERTICAL_RULE_PACKS)), new Set(["restoration", "hvac", "plumbing"]));
});

test("detectRelevantVerticals matches plumbing-specific service text", () => {
  assert.deepEqual(detectRelevantVerticals("Drain cleaning and water heater repair"), ["plumbing"]);
});

test("detectRelevantVerticals matches HVAC-specific service text", () => {
  assert.deepEqual(detectRelevantVerticals("Furnace repair and duct cleaning"), ["hvac"]);
});

test("detectRelevantVerticals matches restoration-specific service text", () => {
  assert.deepEqual(detectRelevantVerticals("24/7 water damage and mold remediation"), ["restoration"]);
});

test("detectRelevantVerticals returns multiple verticals when a business's services span more than one", () => {
  const matches = detectRelevantVerticals("We offer plumbing and HVAC furnace repair services");
  assert.deepEqual(new Set(matches), new Set(["plumbing", "hvac"]));
});

test("detectRelevantVerticals returns no matches for an unrelated business — only flags emergency coverage when services make it relevant", () => {
  assert.deepEqual(detectRelevantVerticals("Graphic design and branding services"), []);
});

test("buildVerticalGuidance falls back to a universal-only note when nothing matched", () => {
  const guidance = buildVerticalGuidance([]);
  assert.match(guidance, /No specific vertical guidance matched/);
});

test("buildVerticalGuidance includes the matched vertical's label and emergency-scenario guidance", () => {
  const guidance = buildVerticalGuidance(["plumbing"]);
  assert.match(guidance, /Plumbing/);
  assert.match(guidance, /burst pipe/);
});

// ─── PROFILE SUMMARY SERIALIZATION (serialize.mjs) ────────────────────────────────

const sampleRevision = {
  businessIdentity: { businessName: "Acme Plumbing" },
  primaryGoal: "Capture missed calls",
  greeting: "Thanks for calling Acme Plumbing",
  hours: [{ day: "Monday", value: "8am-5pm" }],
  services: [{ name: "Drain cleaning", description: "Clogged drains" }],
  serviceAreas: [{ name: "Metro area" }],
  faqs: [{ question: "Do you charge for estimates?", answer: "Contact us for pricing" }],
  policies: [],
  staffDirectory: [],
  communicationRules: [],
  escalationRules: [],
  leadQualificationRules: [],
  workflowRules: [],
  schedulingRules: [],
  crmRules: [],
  knowledgeSources: []
};

test("serializeRevisionForPrescreen includes real profile content in labeled sections", () => {
  const summary = serializeRevisionForPrescreen(sampleRevision);
  assert.match(summary, /Business name: Acme Plumbing/);
  assert.match(summary, /Drain cleaning — Clogged drains/);
  assert.match(summary, /Q: Do you charge for estimates\? \| A: Contact us for pricing/);
});

test("serializeRevisionForPrescreen renders empty sections as '(none provided)' instead of blank/crashing", () => {
  const summary = serializeRevisionForPrescreen(sampleRevision);
  assert.match(summary, /Policies: \(none provided\)/);
  assert.match(summary, /Staff: \(none provided\)/);
});

test("buildServiceSearchText combines business name, primary goal, and service text for vertical detection", () => {
  const text = buildServiceSearchText(sampleRevision);
  assert.match(text, /Acme Plumbing/);
  assert.match(text, /Drain cleaning/);
  assert.deepEqual(detectRelevantVerticals(text), ["plumbing"]);
});

// ─── PROVIDER LAYER (.ts, server-only — source-inspected like the AI Front Desk providers) ──

test("OpenAI/Anthropic pre-screen providers only construct when their API key is present, never throw on a missing key", async () => {
  const [openai, anthropic] = await Promise.all([
    readSource("lib", "profile-prescreen", "providers", "openai.ts"),
    readSource("lib", "profile-prescreen", "providers", "anthropic.ts")
  ]);
  assert.match(openai, /static fromEnvironment\(\): OpenAiProfilePrescreenProvider \| null/);
  assert.match(openai, /if \(!apiKey\) return null;/);
  assert.match(anthropic, /static fromEnvironment\(\): AnthropicProfilePrescreenProvider \| null/);
  assert.match(anthropic, /if \(!apiKey\) return null;/);
});

test("pre-screen providers use a 3-5 second inline timeout and validate output via parsePrescreenJson before returning", async () => {
  const [openai, anthropic] = await Promise.all([
    readSource("lib", "profile-prescreen", "providers", "openai.ts"),
    readSource("lib", "profile-prescreen", "providers", "anthropic.ts")
  ]);
  for (const src of [openai, anthropic]) {
    assert.match(src, /const REQUEST_TIMEOUT_MS = 4000;/);
    assert.match(src, /AbortController/);
    assert.match(src, /parsePrescreenJson\(raw\)/);
  }
});

test("pre-screen OpenAI provider sends max_completion_tokens, never the legacy max_tokens param (same gpt-5.4-mini incompatibility as the AI Front Desk provider)", async () => {
  const src = await readSource("lib", "profile-prescreen", "providers", "openai.ts");
  assert.match(src, /max_completion_tokens: MAX_TOKENS,/);
  assert.doesNotMatch(src, /\bmax_tokens\b/);
});

test("pre-screen providers apply the rate limiter, namespaced separately from AI Front Desk's own limiter, before any network call", async () => {
  const openai = await readSource("lib", "profile-prescreen", "providers", "openai.ts");
  assert.match(openai, /checkRateLimit\(`profile-prescreen:\$\{request\.organizationId\}`/);
  const fn = openai.match(/async screenProfile[\s\S]+?\n {2}\}/)?.[0] ?? "";
  const rateLimitIdx = fn.indexOf("checkRateLimit(");
  const fetchIdx = fn.indexOf("fetch(");
  assert.ok(rateLimitIdx > -1 && fetchIdx > -1 && rateLimitIdx < fetchIdx);
});

test("pre-screen providers never log or embed the API key in a thrown error message", async () => {
  const [openai, anthropic] = await Promise.all([
    readSource("lib", "profile-prescreen", "providers", "openai.ts"),
    readSource("lib", "profile-prescreen", "providers", "anthropic.ts")
  ]);
  for (const src of [openai, anthropic]) {
    assert.doesNotMatch(src, /console\.(log|error|warn)/);
    const throwLines = src.match(/throw new Error\([^)]*\)/g) ?? [];
    assert.ok(throwLines.length > 0);
    for (const line of throwLines) assert.doesNotMatch(line, /apiKey/);
  }
});

test("pre-screen registry resolves to null (never a fake noop success) when nothing is configured", async () => {
  const src = await readSource("lib", "profile-prescreen", "providers", "registry.ts");
  assert.match(src, /return null;/);
  assert.doesNotMatch(src, /class Noop|NoopProfilePrescreenProvider|_registry\.set\("noop"/);
  assert.match(src, /LIVE_PROVIDER_PRIORITY = \["openai", "anthropic"\]/);
});

// ─── SUBMISSION FLOW: NEVER BLOCKS ON PRE-SCREEN FAILURE ──────────────────────────

test("runProfilePrescreen wraps everything in try/catch and never rethrows", async () => {
  const src = await readSource("lib", "profile", "prescreen.ts");
  assert.match(src, /export async function runProfilePrescreen/);
  assert.match(src, /try \{/);
  assert.match(src, /\} catch \{/);
  assert.match(src, /Never block or affect the submission flow/);
});

test("the submit action schedules the pre-screen via after() (never awaited inline) so it cannot delay confirmation", async () => {
  const src = await readSource("app", "actions", "profile.ts");
  const submitBlock = src.match(/if \(intent === "submit"\) \{[\s\S]+?\n {2}\}/)?.[0] ?? "";
  const submitRpcIdx = submitBlock.indexOf("submit_business_ai_profile_revision");
  const prescreenIdx = submitBlock.indexOf("after(() => runProfilePrescreen(revisionId));");
  const redirectIdx = submitBlock.indexOf("redirect(\"/business-ai-profile?success=submitted\")");
  assert.ok(submitRpcIdx > -1 && prescreenIdx > -1 && redirectIdx > -1);
  assert.ok(submitRpcIdx < prescreenIdx && prescreenIdx < redirectIdx, "pre-screen must be scheduled after submit succeeds and before redirect");
  // Must be scheduled via after(), never awaited — an awaited call here would
  // put the 10-12s Anthropic fallback latency on the customer's critical path.
  assert.doesNotMatch(submitBlock, /await runProfilePrescreen/);
  assert.match(src, /import \{ after \} from "next\/server";/);
});

// ─── APPROVAL/REJECTION FLOW STAYS UNCHANGED ──────────────────────────────────────

test("reviewProfileAction (approve/reject) is untouched by the pre-screen — still purely a human decision", async () => {
  const src = await readSource("app", "actions", "profile.ts");
  const reviewBlock = src.match(/export async function reviewProfileAction[\s\S]+?\n\}/)?.[0] ?? "";
  assert.ok(reviewBlock.length > 0, "reviewProfileAction not found");
  assert.match(reviewBlock, /approve_business_ai_profile_revision/);
  assert.match(reviewBlock, /reject_business_ai_profile_revision/);
  assert.doesNotMatch(reviewBlock, /prescreen/i);
  assert.doesNotMatch(reviewBlock, /ai_prescreen/i);
});

test("AdminReviewForm (the actual approve/reject UI) has no pre-screen wiring — the decision stays 100% human", async () => {
  const src = await readSource("components", "admin-review-form.tsx");
  assert.doesNotMatch(src, /prescreen/i);
});

// ─── SILENT MODE: NOTHING RENDERS THE PRE-SCREEN RESULT YET ──────────────────────

test("the admin review detail page does not render ai_prescreen yet (silent mode)", async () => {
  const src = await readSource("app", "(admin)", "admin", "business-profiles", "[revisionId]", "page.tsx");
  assert.doesNotMatch(src, /ai_prescreen/);
  assert.doesNotMatch(src, /prescreen/i);
});

// ─── MIGRATION: ADDITIVE, NO NEW GATING RPC ────────────────────────────────────────

test("the migration only adds a nullable jsonb column — no new RPC, no status gating", async () => {
  const src = await readSource("supabase", "migrations", "202607100001_ai_profile_prescreen.sql");
  assert.match(src, /add column if not exists ai_prescreen jsonb;/);
  assert.doesNotMatch(src, /create (or replace )?function/i);
});

// ─── ENV DOCUMENTATION ──────────────────────────────────────────────────────────────

test("env example files document the optional pre-screen model overrides without committing real values", async () => {
  const [envExample, envLocalExample] = await Promise.all([
    readSource(".env.example"),
    readSource(".env.local.example")
  ]);
  for (const src of [envExample, envLocalExample]) {
    assert.match(src, /PROFILE_PRESCREEN_OPENAI_MODEL=/);
    assert.match(src, /PROFILE_PRESCREEN_ANTHROPIC_MODEL=/);
  }
});
