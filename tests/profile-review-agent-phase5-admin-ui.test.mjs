import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// ─── AUTHORIZATION WIRING ──────────────────────────────────────────────────

test("profile_review_agent_manage capability is scoped to platform_admin/operations only", async () => {
  const src = await readSource("lib", "auth", "admin-permissions.ts");
  assert.match(src, /"profile_review_agent_manage"/);
  const match = src.match(
    /profile_review_agent_manage:\s*\[([^\]]*)\]/
  );
  assert.ok(match, "profile_review_agent_manage role mapping not found");
  const roles = match[1];
  assert.match(roles, /"platform_admin"/);
  assert.match(roles, /"operations"/);
  for (const forbidden of ["support", "billing_admin", "analyst", "owner", "manager", "staff", "customer"]) {
    assert.ok(
      !new RegExp(`"${forbidden}"`).test(roles),
      `profile_review_agent_manage must not grant the "${forbidden}" role`
    );
  }
});

test("the admin route is gated behind profile_review_agent_manage", async () => {
  const src = await readSource("lib", "auth", "admin-permissions.ts");
  assert.match(
    src,
    /\["\/admin\/profile-review-agent",\s*"profile_review_agent_manage"\]/
  );
});

test("the nav entry declares the profile_review_agent_manage capability", async () => {
  const src = await readSource("lib", "auth", "admin-permissions.ts");
  assert.match(
    src,
    /href:\s*"\/admin\/profile-review-agent"[\s\S]{0,200}capability:\s*"profile_review_agent_manage"/
  );
});

test("admin-shell wires an icon and nav group for the new route", async () => {
  const src = await readSource("components", "admin-shell.tsx");
  assert.match(src, /"\/admin\/profile-review-agent":\s*ShieldCheck/);
  assert.match(src, /"\/admin\/profile-review-agent"/);
});

// ─── SERVER-ONLY QUERY LAYER ────────────────────────────────────────────────

test("admin-queries never uses an admin/service-role client for authenticated RPC calls", async () => {
  const src = await readSource("lib", "profile-review-agent", "admin-queries.ts");
  assert.ok(
    !/createAdminClient/.test(src),
    "admin-queries.ts must rely on the per-request authenticated client (createClient), not createAdminClient"
  );
  assert.match(src, /createClient\(\)/);
});

test("a nonexistent or denied run id resolves to null, not a thrown error", async () => {
  const src = await readSource("lib", "profile-review-agent", "admin-queries.ts");
  assert.match(src, /P0002/);
  assert.match(
    src,
    /error(?:\.code)?\s*===\s*["']P0002["'][\s\S]{0,80}return null/
  );
});

test("run queue and run detail call the audited RPCs, not direct table access", async () => {
  const src = await readSource("lib", "profile-review-agent", "admin-queries.ts");
  assert.match(src, /rpc[^(]*\(\s*["']list_profile_review_agent_runs["']/);
  assert.match(src, /rpc[^(]*\(\s*["']get_profile_review_agent_run["']/);
  assert.ok(
    !/\.from\(\s*["']profile_review_agent_runs["']/.test(src),
    "must not read profile_review_agent_runs via a direct .from() table query"
  );
});

// ─── DISPOSITION SERVER ACTION ──────────────────────────────────────────────

test("disposition action restricts values, validates identifiers, and bounds the note", async () => {
  const src = await readSource("app", "actions", "profile-review-agent.ts");
  assert.match(
    src,
    /DISPOSITION_VALUES\s*=\s*new Set\(\[\s*"accepted",\s*"dismissed",\s*"escalated"\s*\]\)/
  );
  assert.match(src, /UUID_PATTERN\.test\(runId\)/);
  assert.match(src, /UUID_PATTERN\.test\(findingId\)/);
  assert.match(src, /note\.length > 2000/);
});

test("disposition action independently re-checks profile_review_agent_manage before writing", async () => {
  const src = await readSource("app", "actions", "profile-review-agent.ts");
  const dispositionFnStart = src.indexOf(
    "export async function recordProfileReviewAgentDispositionAction"
  );
  assert.ok(dispositionFnStart > -1, "recordProfileReviewAgentDispositionAction not found");
  const fnBody = src.slice(dispositionFnStart);
  assert.match(fnBody, /has_admin_capability/);
  assert.match(fnBody, /"profile_review_agent_manage"/);
  assert.match(fnBody, /rpc\(\s*["']record_profile_review_agent_disposition["']/);
});

test("disposition action performs no direct table write", async () => {
  const src = await readSource("app", "actions", "profile-review-agent.ts");
  const dispositionFnStart = src.indexOf(
    "export async function recordProfileReviewAgentDispositionAction"
  );
  const fnBody = src.slice(dispositionFnStart);
  assert.ok(
    !/\.from\(/.test(fnBody),
    "the disposition action must only call the audited RPC, never .from(...)"
  );
});

// ─── SAFE RENDERING ──────────────────────────────────────────────────────────

test("no Profile Review Agent admin component uses dangerouslySetInnerHTML", async () => {
  const files = [
    ["components", "profile-review-agent-run-detail.tsx"],
    ["components", "profile-review-agent-queue-table.tsx"],
    ["components", "profile-review-agent-disposition-form.tsx"],
    ["components", "profile-review-agent-rerun-form.tsx"]
  ];
  for (const parts of files) {
    const src = await readSource(...parts);
    assert.ok(
      !/dangerouslySetInnerHTML\s*=/.test(src),
      `${parts.join("/")} must never use dangerouslySetInnerHTML for evidence/profile text`
    );
  }
});

test("evidence excerpts are rendered as interpolated JSX text, not raw HTML", async () => {
  const src = await readSource("components", "profile-review-agent-run-detail.tsx");
  assert.match(src, /\{evidence\.excerpt\}/);
});

// ─── DISPOSITION AND RERUN FORMS ────────────────────────────────────────────

test("disposition form requires a note and offers accept/dismiss/escalate", async () => {
  const src = await readSource("components", "profile-review-agent-disposition-form.tsx");
  assert.match(src, /name="note"[\s\S]{0,120}required/);
  assert.match(src, /value="accepted"/);
  assert.match(src, /value="dismissed"/);
  assert.match(src, /value="escalated"/);
  assert.match(
    src,
    /does not approve or reject the Business AI Profile/
  );
});

test("disposition form carries the current disposition id for the append-only supersession chain", async () => {
  const src = await readSource("components", "profile-review-agent-disposition-form.tsx");
  assert.match(src, /name="supersedes_disposition_id"/);
  assert.match(src, /latestDispositionId/);
});

test("rerun form requires a reason and generates a stable per-instance manual request id", async () => {
  const src = await readSource("components", "profile-review-agent-rerun-form.tsx");
  assert.match(src, /name="reason"[\s\S]{0,120}required/);
  assert.match(src, /crypto\.randomUUID\(\)/);
  assert.match(src, /manual_request_id/);
});

test("run detail only offers manual rerun once the run is terminal", async () => {
  const src = await readSource("components", "profile-review-agent-run-detail.tsx");
  assert.match(
    src,
    /TERMINAL_STATUSES\s*=\s*new Set\(\[\s*"succeeded",\s*"failed",\s*"cancelled"\s*\]\)/
  );
  assert.match(src, /isTerminal\s*&&[\s\S]{0,400}ProfileReviewAgentRerunForm/);
});

test("stale runs are marked with an explicit non-current banner", async () => {
  const src = await readSource("components", "profile-review-agent-run-detail.tsx");
  assert.match(src, /run\.isStale/);
  assert.match(src, /must not be treated as the current\s+review/);
});

test("disposition history is rendered as an ordered, append-only list", async () => {
  const src = await readSource("components", "profile-review-agent-run-detail.tsx");
  assert.match(src, /<ol[\s\S]{0,120}Disposition history \(append-only\)/);
});

// ─── ROUTES ──────────────────────────────────────────────────────────────────

test("the run detail route rejects malformed ids identically to a real, denied id (plain 404)", async () => {
  const src = await readSource(
    "app",
    "(admin)",
    "admin",
    "profile-review-agent",
    "[runId]",
    "page.tsx"
  );
  assert.match(src, /UUID_PATTERN\.test\(runId\)\)\s*notFound\(\)/);
  assert.match(src, /if \(!detail\) notFound\(\)/);
});

test("the queue page and detail page call the server-only query helpers, not raw RPCs", async () => {
  const queueSrc = await readSource(
    "app",
    "(admin)",
    "admin",
    "profile-review-agent",
    "page.tsx"
  );
  assert.match(queueSrc, /getProfileReviewAgentRunQueue/);

  const detailSrc = await readSource(
    "app",
    "(admin)",
    "admin",
    "profile-review-agent",
    "[runId]",
    "page.tsx"
  );
  assert.match(detailSrc, /getProfileReviewAgentRunDetail/);
});
