import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { checkRateLimit, resetRateLimitState } from "../lib/ai-front-desk/providers/rate-limit.mjs";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// ─── RATE LIMITING (real unit tests — pure .mjs) ───────────────────────────────

test("checkRateLimit allows calls up to the configured max within the window", () => {
  resetRateLimitState();
  const now = 1_000_000;
  for (let i = 0; i < 5; i++) {
    const result = checkRateLimit("org-a", { maxCalls: 5, windowMs: 60_000, now: now + i });
    assert.equal(result.allowed, true, `call ${i} should be allowed`);
  }
});

test("checkRateLimit blocks once the max is exceeded within the window", () => {
  resetRateLimitState();
  const now = 2_000_000;
  for (let i = 0; i < 3; i++) {
    checkRateLimit("org-b", { maxCalls: 3, windowMs: 60_000, now: now + i });
  }
  const blocked = checkRateLimit("org-b", { maxCalls: 3, windowMs: 60_000, now: now + 3 });
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterMs > 0);
});

test("checkRateLimit allows calls again once the window has fully elapsed", () => {
  resetRateLimitState();
  const start = 3_000_000;
  checkRateLimit("org-c", { maxCalls: 1, windowMs: 1000, now: start });
  const stillBlocked = checkRateLimit("org-c", { maxCalls: 1, windowMs: 1000, now: start + 500 });
  const allowedAgain = checkRateLimit("org-c", { maxCalls: 1, windowMs: 1000, now: start + 1500 });
  assert.equal(stillBlocked.allowed, false);
  assert.equal(allowedAgain.allowed, true);
});

test("checkRateLimit is scoped per organization — one org's limit never blocks another", () => {
  resetRateLimitState();
  const now = 4_000_000;
  checkRateLimit("org-d", { maxCalls: 1, windowMs: 60_000, now });
  const blockedD = checkRateLimit("org-d", { maxCalls: 1, windowMs: 60_000, now: now + 1 });
  const allowedE = checkRateLimit("org-e", { maxCalls: 1, windowMs: 60_000, now: now + 1 });
  assert.equal(blockedD.allowed, false);
  assert.equal(allowedE.allowed, true);
});

// ─── PROVIDER CONTRACT ───────────────────────────────────────────────────────────

test("AiFrontDeskAnswerRequest gained an optional groundingContext field (additive, not a breaking change)", async () => {
  const src = await readSource("lib", "ai-front-desk", "providers", "contracts.ts");
  assert.match(src, /groundingContext\?:\s*\{/);
  assert.match(src, /sourceType: string;/);
  // Phase 5.1's shape is still intact.
  assert.match(src, /export interface AiFrontDeskProvider/);
  assert.match(src, /confidence: number;/);
  assert.match(src, /escalate: boolean;/);
});

// ─── OPENAI PROVIDER ──────────────────────────────────────────────────────────────

test("OpenAI provider only constructs when OPENAI_API_KEY is present; missing key returns null, never throws", async () => {
  const src = await readSource("lib", "ai-front-desk", "providers", "openai.ts");
  assert.match(src, /static fromEnvironment\(\): OpenAiFrontDeskProvider \| null/);
  assert.match(src, /const apiKey = process\.env\.OPENAI_API_KEY;/);
  assert.match(src, /if \(!apiKey\) return null;/);
});

test("OpenAI provider has a request timeout, rejects empty/oversized responses, and never sets confidence/escalate", async () => {
  const src = await readSource("lib", "ai-front-desk", "providers", "openai.ts");
  assert.match(src, /AbortController/);
  assert.match(src, /setTimeout\(\(\) => controller\.abort\(\), REQUEST_TIMEOUT_MS\)/);
  assert.match(src, /if \(!answer\) throw new Error/);
  assert.match(src, /if \(answer\.length > MAX_ANSWER_LENGTH\) throw new Error/);
  assert.match(src, /\/\/ Ignored by the engine/);
  assert.match(src, /confidence: 0,/);
});

test("OpenAI provider sends max_completion_tokens, never the legacy max_tokens param (gpt-5.4-mini rejects max_tokens with a 400 — verified live 2026-07-10)", async () => {
  const src = await readSource("lib", "ai-front-desk", "providers", "openai.ts");
  assert.match(src, /max_completion_tokens: MAX_TOKENS,/);
  assert.doesNotMatch(src, /\bmax_tokens\b/);
});

test("OpenAI provider applies the rate limiter before making any network call", async () => {
  const src = await readSource("lib", "ai-front-desk", "providers", "openai.ts");
  const fn = src.match(/async answerQuestion[\s\S]+?\n {2}\}/)?.[0] ?? "";
  const rateLimitIdx = fn.indexOf("checkRateLimit(");
  const fetchIdx = fn.indexOf("fetch(");
  assert.ok(rateLimitIdx > -1 && fetchIdx > -1 && rateLimitIdx < fetchIdx, "rate limit check must precede the network call");
});

test("OpenAI provider never logs or includes the API key in any thrown error message", async () => {
  const src = await readSource("lib", "ai-front-desk", "providers", "openai.ts");
  assert.doesNotMatch(src, /console\.(log|error|warn)/);
  // Every throw site uses a static/templated safe message, never `this.apiKey`.
  const throwLines = src.match(/throw new Error\([^)]*\)/g) ?? [];
  assert.ok(throwLines.length > 0);
  for (const line of throwLines) assert.doesNotMatch(line, /apiKey/);
});

// ─── ANTHROPIC PROVIDER ───────────────────────────────────────────────────────────

test("Anthropic provider only constructs when ANTHROPIC_API_KEY is present; missing key returns null, never throws", async () => {
  const src = await readSource("lib", "ai-front-desk", "providers", "anthropic.ts");
  assert.match(src, /static fromEnvironment\(\): AnthropicAiFrontDeskProvider \| null/);
  assert.match(src, /const apiKey = process\.env\.ANTHROPIC_API_KEY;/);
  assert.match(src, /if \(!apiKey\) return null;/);
});

test("Anthropic provider is documented and structured as a secondary fallback/review provider, not the default primary", async () => {
  const src = await readSource("lib", "ai-front-desk", "providers", "anthropic.ts");
  assert.match(src, /[Ss]econdary/);
  assert.match(src, /review\/fallback|fallback\/review/);
});

test("Anthropic provider has the same safety guardrails as OpenAI: timeout, rate limit, empty/oversized rejection", async () => {
  const src = await readSource("lib", "ai-front-desk", "providers", "anthropic.ts");
  assert.match(src, /AbortController/);
  assert.match(src, /checkRateLimit\(/);
  assert.match(src, /if \(!answer\) throw new Error/);
  assert.match(src, /if \(answer\.length > MAX_ANSWER_LENGTH\) throw new Error/);
  assert.doesNotMatch(src, /console\.(log|error|warn)/);
});

// ─── REGISTRY: SAFE RESOLUTION, NO CRASH WITHOUT KEYS ──────────────────────────────

test("registry registers live providers lazily from env, never at import time, and never throws", async () => {
  const src = await readSource("lib", "ai-front-desk", "providers", "registry.ts");
  assert.match(src, /function ensureLiveProvidersRegistered/);
  assert.match(src, /OpenAiFrontDeskProvider\.fromEnvironment\(\)/);
  assert.match(src, /AnthropicAiFrontDeskProvider\.fromEnvironment\(\)/);
  assert.match(src, /if \(openAi\) _registry\.set/);
  assert.match(src, /if \(anthropic\) _registry\.set/);
});

test("registry resolves OpenAI as primary and Anthropic as secondary, in that fixed order", async () => {
  const src = await readSource("lib", "ai-front-desk", "providers", "registry.ts");
  assert.match(src, /LIVE_PROVIDER_PRIORITY = \["openai", "anthropic"\]/);
});

test("registry still falls back to noop when nothing else is configured (Phase 5.1 guarantee preserved)", async () => {
  const src = await readSource("lib", "ai-front-desk", "providers", "registry.ts");
  assert.match(src, /return _noop;/);
  assert.match(src, /export function isRealAiFrontDeskProviderConfigured/);
});

// ─── SAFETY BOUNDARY: ENGINE STAYS AUTHORITATIVE ──────────────────────────────────

test("the engine only calls a live provider on the already-safe-to-answer path, never on a fallback/escalation path", async () => {
  const src = await readSource("lib", "ai-front-desk", "answer-engine.ts");
  assert.match(src, /canUseLiveProvider = !evaluated\.fallbackCategory && effective !== null && provider\.name !== "noop"/);
});

test("the engine's confidence/escalate/fallbackCategory always come from its own evaluation, never from the provider result", async () => {
  const src = await readSource("lib", "ai-front-desk", "answer-engine.ts");
  assert.match(src, /confidence: evaluated\.confidence,/);
  assert.match(src, /escalate: evaluated\.escalation\.escalate,/);
  assert.match(src, /fallbackCategory: evaluated\.fallbackCategory,/);
  assert.doesNotMatch(src, /confidence: providerResult/);
  assert.doesNotMatch(src, /escalate: providerResult/);
});

test("a provider failure is caught and the engine's own template answer is kept — never crashes the test run", async () => {
  const src = await readSource("lib", "ai-front-desk", "answer-engine.ts");
  const block = src.match(/if \(canUseLiveProvider\) \{[\s\S]+?\n  \}/)?.[0] ?? "";
  assert.match(block, /try \{/);
  assert.match(block, /catch \(error\) \{/);
  assert.match(block, /providerError = error instanceof Error/);
  // finalAnswer is only ever reassigned on success, so it still holds the
  // template answer (evaluated.answer) after a caught failure.
  assert.match(src, /let finalAnswer = evaluated\.answer;/);
});

test("an empty provider answer never overwrites the engine's template (defends against a provider returning whitespace)", async () => {
  const src = await readSource("lib", "ai-front-desk", "answer-engine.ts");
  assert.match(src, /if \(providerResult\.answer\.trim\(\)\) \{/);
});

// ─── ADMIN TEST HARNESS: SAFE PROVIDER VISIBILITY ─────────────────────────────────

test("admin test panel shows provider name, whether it was invoked, and any failure — never a key or raw response", async () => {
  const src = await readSource("components", "admin-ai-front-desk-test-form.tsx");
  assert.match(src, /state\.result\.providerName/);
  assert.match(src, /state\.result\.providerInvoked/);
  assert.match(src, /state\.result\.providerError/);
  assert.doesNotMatch(src, /apiKey|API_KEY|process\.env/i);
});

test("admin test panel distinguishes noop/safe-mode from a live call that succeeded or failed", async () => {
  const src = await readSource("components", "admin-ai-front-desk-test-form.tsx");
  assert.match(src, /safe mode, no live AI configured/);
  assert.match(src, /live call used to phrase this answer/);
  assert.match(src, /live call failed, used the safe fallback answer/);
});

test("runAiFrontDeskTestAction never echoes provider credentials in its response", async () => {
  const src = await readSource("app", "actions", "admin-ai-front-desk.ts");
  assert.doesNotMatch(src, /OPENAI_API_KEY|ANTHROPIC_API_KEY/);
});

// ─── ENV / BUILD WITHOUT KEYS ──────────────────────────────────────────────────────

test("env example files document the optional AI provider keys without committing real values", async () => {
  const [envExample, envLocalExample] = await Promise.all([
    readSource(".env.example"),
    readSource(".env.local.example")
  ]);
  for (const src of [envExample, envLocalExample]) {
    assert.match(src, /OPENAI_API_KEY=\s*$|OPENAI_API_KEY=\n/m);
    assert.match(src, /ANTHROPIC_API_KEY=\s*$|ANTHROPIC_API_KEY=\n/m);
  }
  assert.doesNotMatch(envExample, /OPENAI_API_KEY=sk-/);
  assert.doesNotMatch(envLocalExample, /OPENAI_API_KEY=sk-/);
});

test("no real OPENAI_API_KEY or ANTHROPIC_API_KEY is set in the current environment for this test run (sanity check)", () => {
  assert.equal(process.env.OPENAI_API_KEY, undefined);
  assert.equal(process.env.ANTHROPIC_API_KEY, undefined);
});

// ─── SCOPE GUARD: NOTHING ELSE STARTED ─────────────────────────────────────────────

test("no Firecrawl, embeddings, vector search, or public chatbot work exists anywhere in the AI Front Desk codebase", async () => {
  const files = await Promise.all([
    readSource("lib", "ai-front-desk", "providers", "contracts.ts"),
    readSource("lib", "ai-front-desk", "providers", "openai.ts"),
    readSource("lib", "ai-front-desk", "providers", "anthropic.ts"),
    readSource("lib", "ai-front-desk", "providers", "registry.ts"),
    readSource("lib", "ai-front-desk", "providers", "rate-limit.mjs"),
    readSource("lib", "ai-front-desk", "answer-engine.ts"),
    readSource("app", "actions", "admin-ai-front-desk.ts"),
    readSource("components", "admin-ai-front-desk-test-form.tsx")
  ]);
  const combined = files.join("\n");
  assert.doesNotMatch(combined, /firecrawl/i);
  assert.doesNotMatch(combined, /pgvector|vector_search\(|\.embedding\(/i);
  assert.doesNotMatch(combined, /public.*chatbot|widget\.js|embed\.js/i);
});
