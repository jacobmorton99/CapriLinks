import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

const ROUTE_PARTS = [
  "app",
  "api",
  "cron",
  "profile-review-agent",
  "process",
  "route.ts"
];

// Phase 6A (docs/architecture/profile-review-agent/phase-6a-*): the disabled
// worker invocation path. This route must remain non-operational by default
// -- both shadow gates false, no credential -- and must never expose
// anything beyond bounded operational counts.

test("the route uses a dedicated cron secret, not the shared CRON_SECRET", async () => {
  const auth = await readSource(
    "lib",
    "profile-review-agent",
    "internal-auth.ts"
  );
  assert.match(auth, /PROFILE_REVIEW_AGENT_CRON_SECRET/);
  assert.doesNotMatch(auth, /process\.env\.CRON_SECRET\b/);
  assert.match(auth, /isBearerTokenAuthorized/);
});

test("the route checks authorization before calling anything from worker.ts", async () => {
  const src = await readSource(...ROUTE_PARTS);
  const authIndex = src.indexOf("isProfileReviewAgentCronAuthorized(request)");
  const workerCallIndex = src.indexOf("processProfileReviewAgentBatch(");
  assert.ok(authIndex > -1 && workerCallIndex > -1);
  assert.ok(
    authIndex < workerCallIndex,
    "authorization must be checked before the worker batch is ever invoked"
  );
  // The auth check must be the very first statement in the handler, before
  // any try/controller/timeout setup.
  const handlerStart = src.indexOf("export async function GET(request: Request) {");
  const firstIf = src.indexOf("if (!isProfileReviewAgentCronAuthorized(request))", handlerStart);
  const firstTry = src.indexOf("try {", handlerStart);
  assert.ok(firstIf > -1 && firstTry > -1 && firstIf < firstTry);
});

test("worker.ts and admin.ts only construct clients/providers inside function bodies, never at module scope", async () => {
  const [workerSrc, adminSrc] = await Promise.all([
    readSource("lib", "profile-review-agent", "worker.ts"),
    readSource("lib", "supabase", "admin.ts")
  ]);
  // worker.ts only ever constructs a client/provider inside a function body,
  // never at module scope (i.e., not before its first function declaration).
  const workerBodyStart = workerSrc.indexOf("function currentConfiguration()");
  assert.ok(workerBodyStart > -1);
  const beforeFirstFunction = workerSrc.slice(0, workerBodyStart);
  assert.doesNotMatch(beforeFirstFunction, /createAdminClient\(\)|new OpenAiProfileReviewProvider/);
  // createAdminClient itself only constructs inside its own function body.
  const adminFnStart = adminSrc.indexOf("export function createAdminClient()");
  assert.ok(adminFnStart > -1);
  assert.doesNotMatch(adminSrc.slice(0, adminFnStart), /createClient\(/);
});

test("the route has an explicit, overridable timeout with cleanup in finally", async () => {
  const src = await readSource(...ROUTE_PARTS);
  assert.match(src, /PROFILE_REVIEW_AGENT_CRON_TIMEOUT_MS/);
  assert.match(src, /new AbortController\(\)/);
  assert.match(src, /setTimeout\(\(\) => controller\.abort\(\), resolveTimeoutMs\(\)\)/);
  assert.match(src, /finally\s*{\s*clearTimeout\(timeout\);\s*}/);
});

test("the route only returns bounded operational fields, never raw errors or run detail", async () => {
  const src = await readSource(...ROUTE_PARTS);
  // Both response branches return a small, fixed field set.
  assert.match(src, /ok:\s*true,\s*\n\s*claimed:\s*results\.length,\s*\n\s*outcomes/);
  assert.match(src, /ok:\s*false,\s*error:\s*"Profile Review Agent batch processing failed"/);
  // The generic catch block must never interpolate the caught error.
  const catchMatch = src.match(/catch\s*{[\s\S]*?}\s*finally/);
  assert.ok(catchMatch, "expected a parameterless catch block");
  assert.doesNotMatch(catchMatch[0], /error\.message|error\.stack|String\(error\)|\$\{error/);
});

test("the route preserves the worker's existing outcome vocabulary and invents no new status", async () => {
  const [routeSrc, runtimeSrc] = await Promise.all([
    readSource(...ROUTE_PARTS),
    readSource("lib", "profile-review-agent", "runtime.mjs")
  ]);
  const runtimeStatuses = [
    ...new Set(
      Array.from(runtimeSrc.matchAll(/status:\s*"([a-z_]+)"/g)).map((m) => m[1])
    )
  ].sort();
  const routeStatusesMatch = routeSrc.match(/const OUTCOME_STATUSES = \[([\s\S]*?)\] as const/);
  assert.ok(routeStatusesMatch);
  const routeStatuses = [
    ...new Set(
      Array.from(routeStatusesMatch[1].matchAll(/"([a-z_]+)"/g)).map((m) => m[1])
    )
  ].sort();
  assert.deepEqual(routeStatuses, runtimeStatuses);
});

test("vercel.json does not schedule the Profile Review Agent route in Phase 6A", async () => {
  const vercelConfig = await readSource("vercel.json");
  assert.doesNotMatch(vercelConfig, /profile-review-agent/);
});

test(".env example files document the new secret, blank by default", async () => {
  const [envExample, localEnvExample] = await Promise.all([
    readSource(".env.example"),
    readSource(".env.local.example")
  ]);
  for (const source of [envExample, localEnvExample]) {
    assert.match(source, /^PROFILE_REVIEW_AGENT_CRON_SECRET=$/m);
  }
});
