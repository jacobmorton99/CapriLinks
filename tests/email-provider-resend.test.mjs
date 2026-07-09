import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// resend.ts (like every provider module) starts with `import "server-only"`,
// which has no real node_modules package and only resolves under Next's
// bundler — so it can't be executed directly here. Assert against the
// source, matching this codebase's established pattern for provider files
// (see missed-call-follow-up.test.mjs for the same convention).

// ─── PROVIDER REGISTRATION ────────────────────────────────────────────────────

test("ResendEmailProvider implements EmailProvider with name 'resend'", async () => {
  const src = await readSource("lib", "email", "providers", "resend.ts");
  assert.match(src, /class ResendEmailProvider implements EmailProvider/);
  assert.match(src, /readonly name = "resend"/);
});

test("ResendEmailProvider.fromEnvironment is a static factory returning ResendEmailProvider | null", async () => {
  const src = await readSource("lib", "email", "providers", "resend.ts");
  assert.match(src, /static fromEnvironment\(\): ResendEmailProvider \| null/);
});

// instrumentation.ts does NOT register the email provider. Next.js compiles
// instrumentation.ts and route handlers into separate module graphs/layers
// (middleware, instrumentation, RSC, and route handlers are isolated layers
// even within the same server process), so a registration call made there
// does not reliably reach the module instance a route handler imports. This
// was verified live: a real local dev server showed instrumentation.ts
// successfully constructing and "registering" ResendEmailProvider, while
// getEmailProvider() in the route-handler layer still only saw "stub" in
// its registry — confirmed via a globalThis marker proving it was the same
// Node process but a different module instance of registry.ts. Fixed by
// having registry.ts resolve its own real provider lazily on first call,
// self-contained within whichever layer actually loads it.

test("instrumentation.ts no longer attempts to register the email provider (fixed after live verification found it silently failed)", async () => {
  const src = await readSource("instrumentation.ts");
  assert.doesNotMatch(src, /registerEmailProvider/);
  assert.doesNotMatch(src, /ResendEmailProvider/);
  assert.match(src, /StripeBillingProvider/, "billing registration is unchanged, not touched by this fix");
});

test("registry.ts resolves the real email provider lazily, inside its own module, instead of depending on instrumentation.ts", async () => {
  const src = await readSource("lib", "email", "registry.ts");
  assert.match(src, /import \{ ResendEmailProvider \} from "\.\/providers\/resend"/);
  assert.match(src, /function ensureRealProvidersResolved\(\)/);
  assert.match(src, /ResendEmailProvider\.fromEnvironment\(\)/);
  // getEmailProvider must trigger resolution itself, not rely on an external caller
  const fnMatch = src.match(/export function getEmailProvider\(preferredName\?: string\): EmailProvider \{([\s\S]*?)\n\}/);
  assert.ok(fnMatch, "getEmailProvider not found");
  assert.match(fnMatch[1], /ensureRealProvidersResolved\(\);/);
});

test("real provider resolution only runs once (cached), not on every getEmailProvider call", async () => {
  const src = await readSource("lib", "email", "registry.ts");
  assert.match(src, /let _realProvidersResolved = false;/);
  assert.match(src, /if \(_realProvidersResolved\) return;/);
  assert.match(src, /_realProvidersResolved = true;/);
});

// ─── MISSING ENV BEHAVIOR (FAIL CLOSED) ──────────────────────────────────────

test("fromEnvironment returns null when RESEND_API_KEY is absent", async () => {
  const src = await readSource("lib", "email", "providers", "resend.ts");
  const match = src.match(/static fromEnvironment\(\): ResendEmailProvider \| null \{([\s\S]*?)\n  \}/);
  assert.ok(match, "fromEnvironment body not found");
  assert.match(match[1], /const key = process\.env\.RESEND_API_KEY;/);
  assert.match(match[1], /if \(!key\) return null;/);
});

test("registry falls back to stub when Resend is not registered (unchanged pre-existing behavior)", async () => {
  const src = await readSource("lib", "email", "registry.ts");
  assert.match(src, /return _stub/);
});

test("dispatch logs a clear warning when the stub provider is used", async () => {
  const src = await readSource("lib", "email", "dispatch.ts");
  const providerIdx = src.indexOf("const provider = getEmailProvider();");
  const warnIdx = src.indexOf('console.warn(');
  const sendIdx = src.indexOf("provider.send(");
  assert.ok(providerIdx > -1 && warnIdx > -1 && sendIdx > -1, "provider resolution, warning, and send call must all exist");
  assert.ok(providerIdx < warnIdx && warnIdx < sendIdx, "stub warning must be checked after resolving the provider and before sending");
  assert.match(src, /provider\.name === "stub"/);
  assert.match(src, /RESEND_API_KEY is not configured/);
});

test("EMAIL_FROM_ADDRESS and EMAIL_FROM_NAME fall back to the pre-existing default when unset", async () => {
  const src = await readSource("lib", "email", "dispatch.ts");
  assert.match(src, /process\.env\.EMAIL_FROM_ADDRESS \|\| "noreply@caprilinks\.com"/);
  assert.match(src, /process\.env\.EMAIL_FROM_NAME\s*\|\| "CapriLinks"/);
});

// ─── PAYLOAD MAPPING ──────────────────────────────────────────────────────────

test("send() posts to the Resend API with a bearer token and JSON content type", async () => {
  const src = await readSource("lib", "email", "providers", "resend.ts");
  assert.match(src, /https:\/\/api\.resend\.com\/emails/);
  assert.match(src, /method: "POST"/);
  assert.match(src, /Authorization: `Bearer \$\{this\.apiKey\}`/);
  assert.match(src, /"Content-Type": "application\/json"/);
});

test("send() maps the envelope to Resend's request shape", async () => {
  const src = await readSource("lib", "email", "providers", "resend.ts");
  const bodyMatch = src.match(/body: JSON\.stringify\(\{([\s\S]*?)\}\)/);
  assert.ok(bodyMatch, "request body construction not found");
  const body = bodyMatch[1];
  assert.match(body, /from: formatAddress\(envelope\.from\)/);
  assert.match(body, /to: \[formatAddress\(envelope\.to\)\]/);
  assert.match(body, /reply_to: envelope\.replyTo \? formatAddress\(envelope\.replyTo\) : undefined/);
  assert.match(body, /subject: envelope\.subject/);
  assert.match(body, /text: envelope\.textBody/);
  assert.match(body, /html: envelope\.htmlBody/);
});

test("formatAddress combines name and email, or falls back to email alone", async () => {
  const src = await readSource("lib", "email", "providers", "resend.ts");
  assert.match(src, /function formatAddress\(address: EmailAddress\): string \{/);
  assert.match(src, /address\.name \? `\$\{address\.name\} <\$\{address\.email\}>` : address\.email/);
});

test("a successful send returns the Resend message id as providerMessageId", async () => {
  const src = await readSource("lib", "email", "providers", "resend.ts");
  assert.match(src, /providerMessageId: payload\.id/);
  assert.match(src, /success: true/);
});

// ─── ERROR CLASSIFICATION ─────────────────────────────────────────────────────

test("classifyFailure maps Resend HTTP statuses to EmailFailureClassification values", async () => {
  const src = await readSource("lib", "email", "providers", "resend.ts");
  const fnMatch = src.match(/function classifyFailure\(status: number\): EmailFailureClassification \{([\s\S]*?)\n\}/);
  assert.ok(fnMatch, "classifyFailure not found");
  const body = fnMatch[1];
  assert.match(body, /status === 429[\s\S]*?"rate_limited"/);
  assert.match(body, /status === 401 \|\| status === 403[\s\S]*?"configuration_error"/);
  assert.match(body, /status === 400 \|\| status === 422[\s\S]*?"invalid_recipient"/);
  assert.match(body, /status >= 500[\s\S]*?"provider_error"/);
  assert.match(body, /return "unknown"/);
});

test("send() returns a failure result (never throws) on a non-ok response", async () => {
  const src = await readSource("lib", "email", "providers", "resend.ts");
  assert.match(src, /if \(!response\.ok\) \{/);
  assert.match(src, /success: false,\s*\n\s*errorMessage: payload\.message/);
  assert.match(src, /failureClassification: classifyFailure\(response\.status\)/);
});

test("send() treats a network failure as a provider_error, not an uncaught throw", async () => {
  const src = await readSource("lib", "email", "providers", "resend.ts");
  const tryMatch = src.match(/try \{\s*\n\s*response = await fetch\([\s\S]*?\} catch \(error\) \{([\s\S]*?)\n    \}/);
  assert.ok(tryMatch, "fetch try/catch not found");
  assert.match(tryMatch[1], /failureClassification: "provider_error"/);
});

test("send() treats a 2xx response without a message id as a failure, not a false success", async () => {
  const src = await readSource("lib", "email", "providers", "resend.ts");
  assert.match(src, /if \(!payload\.id\) \{\s*\n\s*return \{\s*\n\s*success: false,/);
});

// ─── ENV PLACEHOLDERS AND VERIFIED-DOMAIN WARNING ────────────────────────────

test(".env.example documents RESEND_API_KEY, EMAIL_FROM_ADDRESS, and EMAIL_FROM_NAME", async () => {
  const src = await readSource(".env.example");
  assert.match(src, /^RESEND_API_KEY=$/m);
  assert.match(src, /^EMAIL_FROM_ADDRESS=$/m);
  assert.match(src, /^EMAIL_FROM_NAME=CapriLinks$/m);
});

test(".env.example warns that EMAIL_FROM_ADDRESS must be a domain verified in Resend before use", async () => {
  const src = await readSource(".env.example");
  assert.match(src, /EMAIL_FROM_ADDRESS must be a domain verified in Resend/);
  assert.match(src, /hello@caprilinks\.com/);
  assert.match(src, /until caprilinks\.com[\s\S]*?is verified in the Resend dashboard/);
});

test(".env.local.example documents the same Resend variables with the same verified-domain warning", async () => {
  const src = await readSource(".env.local.example");
  assert.match(src, /^RESEND_API_KEY=$/m);
  assert.match(src, /^EMAIL_FROM_ADDRESS=$/m);
  assert.match(src, /^EMAIL_FROM_NAME=CapriLinks$/m);
  assert.match(src, /EMAIL_FROM_ADDRESS must be a domain verified in Resend/);
  assert.match(src, /Never commit a real key/);
});

// ─── SCOPE GUARDRAILS ─────────────────────────────────────────────────────────
// This work is deliberately limited to making system emails send for real —
// no templates, campaigns, or a new health-check system.

test("resend.ts does not import the resend npm package", async () => {
  const src = await readSource("lib", "email", "providers", "resend.ts");
  assert.doesNotMatch(src, /from ["']resend["']/);
  assert.doesNotMatch(src, /require\(["']resend["']\)/);
});

test("package.json does not add a resend dependency", async () => {
  const pkg = JSON.parse(await readSource("package.json"));
  const allDeps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  assert.ok(!("resend" in allDeps), "resend should not be added as an npm dependency — fetch is used directly");
});
