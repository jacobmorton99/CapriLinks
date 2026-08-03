import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  parseProfileReviewRuntimeConfiguration
} from "../lib/profile-review-agent/contract.mjs";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// The same "everything valid" baseline the existing runtime fixtures use
// (tests/fixtures/profile-review-agent-fixtures.mjs's makeRuntimeConfiguration),
// reproduced here directly because that helper always defaults to
// requireSecrets: true and does not expose the option this backlog item adds.
const VALID_BASE_ENV = Object.freeze({
  NODE_ENV: "development",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  PROFILE_REVIEW_AGENT_MODE: "shadow",
  PROFILE_REVIEW_AGENT_ENVIRONMENT: "development",
  PROFILE_REVIEW_AGENT_PROVIDER: "openai",
  PROFILE_REVIEW_AGENT_MODEL: "gpt-5.6-terra",
  PROFILE_REVIEW_AGENT_REASONING_EFFORT: "medium",
  PROFILE_REVIEW_AGENT_MAX_OUTPUT_TOKENS: "12000",
  PROFILE_REVIEW_AGENT_REQUEST_TIMEOUT_MS: "60000",
  PROFILE_REVIEW_AGENT_AUTOMATIC_FALLBACK: "false",
  PROFILE_REVIEW_OPENAI_API_KEY: "mock-only-never-sent",
  PROFILE_REVIEW_AGENT_SAFETY_HMAC_SECRET:
    "local-phase-three-safety-secret-with-at-least-32-characters"
});

function withoutKeys(env, keys) {
  const copy = { ...env };
  for (const key of keys) delete copy[key];
  return copy;
}

// ─── Requirement: enqueue can proceed with secrets absent ──────────────────

test("requireSecrets:false lets the gate stay open with both secrets absent", () => {
  const env = withoutKeys(VALID_BASE_ENV, [
    "PROFILE_REVIEW_OPENAI_API_KEY",
    "PROFILE_REVIEW_AGENT_SAFETY_HMAC_SECRET"
  ]);
  const configuration = parseProfileReviewRuntimeConfiguration(env, {
    requireSecrets: false
  });
  assert.equal(configuration.valid, true);
  assert.equal(configuration.appGateEnabled, true);
  assert.deepEqual(configuration.errors, []);
  // With the default (requireSecrets: true), the same env must remain invalid --
  // proving this is genuinely an opt-in relaxation, not a change to the parser's
  // own default behavior.
  const strictConfiguration = parseProfileReviewRuntimeConfiguration(env);
  assert.equal(strictConfiguration.valid, false);
  assert.ok(strictConfiguration.errors.includes("openai_api_key"));
  assert.ok(strictConfiguration.errors.includes("safety_hmac_secret"));
});

test("requireSecrets:false tolerates either secret missing individually", () => {
  const missingApiKeyOnly = parseProfileReviewRuntimeConfiguration(
    withoutKeys(VALID_BASE_ENV, ["PROFILE_REVIEW_OPENAI_API_KEY"]),
    { requireSecrets: false }
  );
  assert.equal(missingApiKeyOnly.valid, true);
  assert.equal(missingApiKeyOnly.appGateEnabled, true);

  const missingHmacOnly = parseProfileReviewRuntimeConfiguration(
    withoutKeys(VALID_BASE_ENV, ["PROFILE_REVIEW_AGENT_SAFETY_HMAC_SECRET"]),
    { requireSecrets: false }
  );
  assert.equal(missingHmacOnly.valid, true);
  assert.equal(missingHmacOnly.appGateEnabled, true);
});

// ─── Requirement: existing behavior is unchanged when secrets are present ──

test("requireSecrets:false does not change outcome when both secrets are present", () => {
  const withOptOut = parseProfileReviewRuntimeConfiguration(VALID_BASE_ENV, {
    requireSecrets: false
  });
  const withDefault = parseProfileReviewRuntimeConfiguration(VALID_BASE_ENV);
  assert.equal(withOptOut.valid, true);
  assert.equal(withDefault.valid, true);
  assert.equal(withOptOut.appGateEnabled, withDefault.appGateEnabled);
  assert.deepEqual(withOptOut.errors, withDefault.errors);
  assert.equal(withOptOut.apiKey, withDefault.apiKey);
  assert.equal(withOptOut.safetyHmacSecret, withDefault.safetyHmacSecret);
});

// ─── Requirement: every other gate still blocks, regardless of requireSecrets ──

test("requireSecrets:false does not relax the shadow-mode check", () => {
  const env = { ...VALID_BASE_ENV, PROFILE_REVIEW_AGENT_MODE: "disabled" };
  const configuration = parseProfileReviewRuntimeConfiguration(env, {
    requireSecrets: false
  });
  assert.equal(configuration.appGateEnabled, false);
});

test("requireSecrets:false does not relax the PROFILE_REVIEW_AGENT_ENVIRONMENT check", () => {
  const env = {
    ...VALID_BASE_ENV,
    PROFILE_REVIEW_AGENT_ENVIRONMENT: "production"
  };
  const configuration = parseProfileReviewRuntimeConfiguration(env, {
    requireSecrets: false
  });
  assert.equal(configuration.appGateEnabled, false);
});

test("requireSecrets:false does not relax the local-deployment-identity check", () => {
  const env = { ...VALID_BASE_ENV, NODE_ENV: "production" };
  const configuration = parseProfileReviewRuntimeConfiguration(env, {
    requireSecrets: false
  });
  assert.equal(configuration.appGateEnabled, false);
});

test("requireSecrets:false does not relax the trusted-local-database-port check", () => {
  const env = {
    ...VALID_BASE_ENV,
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:56321"
  };
  const configuration = parseProfileReviewRuntimeConfiguration(env, {
    requireSecrets: false
  });
  assert.equal(configuration.appGateEnabled, false);
  assert.equal(configuration.databaseBindingTrusted, false);
});

// ─── Source-level proof: the action's decision, RPC call, and provider-free
// shape are exactly what the tests above assume ─────────────────────────────

test("the rerun action opts out of requiring secrets, and gates only on valid+appGateEnabled", async () => {
  const src = await readSource("app", "actions", "profile-review-agent.ts");
  assert.match(
    src,
    /parseProfileReviewRuntimeConfiguration\(\s*process\.env,\s*\{\s*requireSecrets:\s*false\s*\}\s*\)/
  );
  assert.match(
    src,
    /if \(!configuration\.valid \|\| !configuration\.appGateEnabled\)/
  );
});

test("the rerun action's RPC call is unconditional and passes the original run id", async () => {
  const src = await readSource("app", "actions", "profile-review-agent.ts");
  const fnStart = src.indexOf(
    "export async function requestProfileReviewAgentRerunAction"
  );
  const fnEnd = src.indexOf("\nexport", fnStart + 1);
  const fnBody = src.slice(fnStart, fnEnd > -1 ? fnEnd : undefined);

  // Exactly one gate check (valid + appGateEnabled) precedes the RPC call,
  // and nothing conditions the RPC call itself on secret presence.
  const gateIndex = fnBody.indexOf(
    "if (!configuration.valid || !configuration.appGateEnabled)"
  );
  const rpcIndex = fnBody.indexOf(
    'request_profile_review_agent_rerun'
  );
  assert.ok(gateIndex > -1 && rpcIndex > gateIndex);
  assert.match(fnBody, /target_run_id:\s*runId/);
  assert.match(fnBody, /target_manual_request_id:\s*manualRequestId/);
  assert.doesNotMatch(fnBody, /apiKey|safetyHmacSecret/);
});

test("the rerun action never constructs or calls an AI provider", async () => {
  const src = await readSource("app", "actions", "profile-review-agent.ts");
  assert.doesNotMatch(src, /\bimport\b[^\n]*openai/i);
  assert.doesNotMatch(src, /fetch\(/);
  assert.doesNotMatch(src, /createProvider/);
});
