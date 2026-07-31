import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const migrationsRoot = path.join(root, "supabase", "migrations");
const phase2Root = path.join(
  root,
  "scripts",
  "profile-review-agent-phase2"
);
const phase3Root = path.join(
  root,
  "scripts",
  "profile-review-agent-phase3"
);
const phase3SqlRoot = path.join(phase3Root, "sql");

async function readManifest(fileName) {
  return (await readFile(path.join(phase2Root, fileName), "utf8"))
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const [name, hash] = line.split("|");
      return { name, hash };
    });
}

async function orderedMigrationNames() {
  return (await readdir(migrationsRoot))
    .filter((name) => name.endsWith(".sql"))
    .sort();
}

async function combinedPhase3Sql() {
  const names = (await readdir(phase3SqlRoot))
    .filter((name) => name.endsWith(".sql"))
    .sort();
  return (
    await Promise.all(
      names.map((name) => readFile(path.join(phase3SqlRoot, name), "utf8"))
    )
  ).join("\n");
}

test("historical Phase 3 retains the exact hash-locked first 72 migrations", async () => {
  const names = await orderedMigrationNames();
  const frozen = await readManifest("frozen-68-migration-order.sha256");
  const phase2 = await readManifest("phase2-migration-order.sha256");
  const expected = [...frozen, ...phase2];

  // Phase 6B-R3 appended 202607310001 (model-output v1->v2); two follow-up
  // corrections then appended 202607310002 and 202607310003
  // (system-prompt v1->v2->v3); the historical first-72 slice checked below
  // is unchanged.
  assert.equal(names.length, 76);
  assert.equal(frozen.length, 68);
  assert.equal(phase2.length, 4);
  assert.deepEqual(
    expected.map(({ name }) => name),
    names.slice(0, 72)
  );
  assert.equal(new Set(names.map((name) => name.split("_", 1)[0])).size, 76);

  assert.equal(
    names[20],
    "202606150002_subscription_status_preflight_values.sql"
  );
  assert.equal(
    names[24],
    "2026061600040_email_billing_lifecycle_preflight_values.sql"
  );
  assert.equal(names[25], "202606160004_observability_foundation.sql");
  assert.equal(
    names[67],
    "202607280002_disable_subscription_and_billing_writes.sql"
  );
  assert.deepEqual(names.slice(68, 72), [
    "202607280003_profile_review_agent_capability.sql",
    "202607280004_profile_review_agent_foundation.sql",
    "202607280005_legacy_ai_prescreen_archive_foundation.sql",
    "202607280006_legacy_ai_prescreen_archive_execute.sql"
  ]);
  assert.equal(
    names[72],
    "202607280007_profile_review_agent_runtime_safety_corrections.sql"
  );
  assert.equal(
    names[73],
    "202607310001_profile_review_agent_output_schema_v2.sql"
  );
  assert.equal(
    names[74],
    "202607310002_profile_review_agent_prompt_v2.sql"
  );
  assert.equal(
    names[75],
    "202607310003_profile_review_agent_prompt_v3.sql"
  );

  for (const { name, hash } of expected) {
    const contents = await readFile(path.join(migrationsRoot, name));
    const actual = createHash("sha256").update(contents).digest("hex");
    assert.equal(actual, hash, `${name} hash`);
  }
});

test("disposable PostgreSQL 17 runner is pinned, offline, and cleanup scoped", async () => {
  const runner = await readFile(
    path.join(phase3Root, "Invoke-Phase3DatabaseVerification.ps1"),
    "utf8"
  );

  assert.match(
    runner,
    /public\.ecr\.aws\/supabase\/postgres@sha256:9faa7279bcf1fd6834e65dc876b11e39cb53030bcb3d653beb7e5668200acbb5/
  );
  assert.match(runner, /"--pull", "never", "--network", "none"/);
  assert.match(
    runner,
    /\^caprilinks-profile-review-phase3-\[A-Za-z0-9_.-\]\+\$/
  );
  assert.match(
    runner,
    /--label", "caprilinks\.scope=profile-review-phase3-verification"/
  );
  assert.match(runner, /\[StringComparer\]::Ordinal/);
  assert.match(runner, /Expected exactly 72 migrations/);
  assert.match(runner, /ExpectedCount 68/);
  assert.match(runner, /ExpectedCount 4/);
  assert.match(runner, /postgresVersion -notmatch '\^17\\\.'/);
  assert.match(runner, /finally \{[\s\S]*docker rm -f \$ContainerName/);
  assert.match(runner, /production_accessed = \$false/);
  assert.match(runner, /staging_accessed = \$false/);
  assert.match(runner, /persistent_supabase_project_accessed = \$false/);
  assert.match(runner, /provider_calls = 0/);
  assert.match(runner, /billing_writes_remained_locked = \$true/);
  assert.doesNotMatch(
    runner,
    /\bsupabase(?:\.cmd)?\s+(?:link|db\s+push|migration\s+up|projects?\s+)/i
  );
});

test("database lifecycle covers claims, recovery, gates, tenancy, and stale reads", async () => {
  const lifecycle = await readFile(
    path.join(phase3SqlRoot, "runtime-lifecycle.sql"),
    "utf8"
  );
  const queue = await readFile(
    path.join(phase3SqlRoot, "queue-fixture.sql"),
    "utf8"
  );
  const finalAssertions = await readFile(
    path.join(phase3SqlRoot, "final-assertions.sql"),
    "utf8"
  );
  const claimA = await readFile(
    path.join(phase3SqlRoot, "concurrency-claim-a.sql"),
    "utf8"
  );
  const claimB = await readFile(
    path.join(phase3SqlRoot, "concurrency-claim-b.sql"),
    "utf8"
  );

  assert.match(queue, /shadow gate is disabled/i);
  assert.match(queue, /duplicate automatic enqueue/i);
  assert.match(queue, /environment in \('staging', 'production'\)/i);
  assert.match(claimA, /phase3-concurrency-claim-a/);
  assert.match(claimB, /phase3-concurrency-claim-b/);
  assert.match(claimA, /claim_profile_review_agent_runs/i);
  assert.match(claimB, /claim_profile_review_agent_runs/i);

  for (const operation of [
    "claim_profile_review_agent_runs",
    "load_profile_review_agent_claimed_source",
    "record_profile_review_agent_input",
    "mark_profile_review_agent_provider_started",
    "complete_profile_review_agent_run",
    "fail_profile_review_agent_run",
    "cancel_profile_review_agent_run",
    "reconcile_expired_profile_review_agent_runs",
    "get_profile_review_agent_run"
  ]) {
    assert.match(lifecycle, new RegExp(operation, "i"));
  }
  assert.match(lifecycle, /Expired pre-recovery lease token remained usable/i);
  assert.match(lifecycle, /reconcile_expired_profile_review_agent_runs/i);
  assert.match(finalAssertions, /ambiguous_provider_outcome/i);
  assert.match(lifecycle, /Customer read a real Profile Review Agent run/i);
  assert.match(lifecycle, /Customer distinguished a forged Profile Review Agent run/i);
  assert.match(lifecycle, /forged finding identifier accepted a disposition/i);
  assert.match(lifecycle, /Older successful run was not reported as stale/i);
  assert.match(lifecycle, /Closed database gate unexpectedly allowed provider start/i);
  assert.match(finalAssertions, /manual rerun/i);
  assert.match(finalAssertions, /ai_prescreen is not null/i);
  assert.match(finalAssertions, /package = 'ai_business_operations'/i);
  assert.match(finalAssertions, /provider_calls', 0/i);
});

test("side-effect fingerprint covers non-agent public and available auth tables", async () => {
  const fixture = await readFile(
    path.join(phase3SqlRoot, "fixture.sql"),
    "utf8"
  );
  const excludedTables = [
    ...fixture.matchAll(/'profile_review_agent_[a-z_]+'/g)
  ].map(([value]) => value.slice(1, -1));

  assert.match(fixture, /public_table_count <> 76/);
  assert.match(fixture, /fingerprinted_table_count <> 68/);
  assert.deepEqual(
    [...new Set(excludedTables)].sort(),
    [
      "profile_review_agent_dispositions",
      "profile_review_agent_events",
      "profile_review_agent_evidence",
      "profile_review_agent_failures",
      "profile_review_agent_findings",
      "profile_review_agent_run_details",
      "profile_review_agent_runs",
      "profile_review_agent_settings"
    ]
  );
  assert.match(fixture, /to_regclass\('auth\.users'\) is null/);
  assert.match(fixture, /namespace\.nspname = 'auth'/);
  assert.match(fixture, /'auth\.' \|\| relation_record\.relname/);
  assert.match(fixture, /auth_table_count < 1/);
  assert.match(fixture, /extensions\.digest/i);
  assert.match(fixture, /Phase 3 Restoration/);
  assert.match(fixture, /Phase 3 HVAC/);
  assert.match(fixture, /Phase 3 Plumbing/);
});

test("Phase 3 database package contains no provider or production execution path", async () => {
  const sql = await combinedPhase3Sql();

  assert.doesNotMatch(
    sql,
    /\b(?:select|perform)\s+(?:extensions\.)?(?:net\.http|http_post)\s*\(/i
  );
  assert.doesNotMatch(sql, /\b(?:curl|Invoke-WebRequest)\b/i);
  assert.doesNotMatch(sql, /https?:\/\/(?:api\.)?openai\.com/i);
  assert.doesNotMatch(sql, /\bstripe_(?:checkout|payment|subscription)\b/i);
  assert.doesNotMatch(
    sql,
    /\b(update|insert\s+into|delete\s+from)\s+public\.(?:subscriptions?|billing_events?|billing_plans|activation_[a-z_]+|organization_user_roles)\b/i
  );
});
