import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const migrationsRoot = path.join(root, "supabase", "migrations");
const packageRoot = path.join(
  root,
  "scripts",
  "profile-review-agent-phase2"
);

const phase2Names = [
  "202607280003_profile_review_agent_capability.sql",
  "202607280004_profile_review_agent_foundation.sql",
  "202607280005_legacy_ai_prescreen_archive_foundation.sql",
  "202607280006_legacy_ai_prescreen_archive_execute.sql"
];

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

async function migrationNames() {
  return (await readdir(migrationsRoot))
    .filter((name) => name.endsWith(".sql"))
    .sort();
}

async function readManifest(fileName) {
  return (await readFile(path.join(packageRoot, fileName), "utf8"))
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const [name, hash] = line.split("|");
      return { name, hash };
    });
}

test("frozen prefix and Phase 2 suffix are independently ordered and hash locked", async () => {
  const names = await migrationNames();
  const frozen = await readManifest("frozen-68-migration-order.sha256");
  const phase2 = await readManifest("phase2-migration-order.sha256");

  // Phase 6B-R3 appended 202607310001 (model-output v1->v2); two follow-up
  // corrections then appended 202607310002 and 202607310003
  // (system-prompt v1->v2->v3); the frozen prefix and Phase 2 suffix below
  // are unchanged.
  assert.equal(names.length, 76);
  assert.equal(frozen.length, 68);
  assert.equal(phase2.length, 4);
  assert.deepEqual(
    frozen.map(({ name }) => name),
    names.slice(0, 68)
  );
  assert.deepEqual(
    phase2.map(({ name }) => name),
    names.slice(68, 72)
  );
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
  // This package's ownership stops at "this repository's exact 73-migration
  // ledger is ordered and hash-locked as declared." Whether a *separate*,
  // independently-committed package (the Stripe production-migration
  // backlog) agrees that positions 20-68 of the frozen prefix match its own
  // pending-migration manifest is a cross-package concern, not a Profile
  // Review Agent invariant — see
  // tests/cross-package-migration-manifest-consistency.test.mjs, which
  // performs that exact comparison and is the only place it belongs. Do not
  // reintroduce a dependency on scripts/production-migration/ here: this
  // package's own test suite must pass on a clean checkout of only the
  // Profile Review Agent commit, with no other package present.

  for (const { name, hash } of [...frozen, ...phase2]) {
    const contents = await readFile(path.join(migrationsRoot, name));
    const actual = createHash("sha256").update(contents).digest("hex");
    assert.equal(actual, hash, `${name} hash`);
  }
});

test("capability migration is isolated before dependent SQL", async () => {
  const capability = await readFile(
    path.join(migrationsRoot, phase2Names[0]),
    "utf8"
  );

  assert.match(
    capability,
    /alter type public\.admin_capability\s+add value if not exists 'profile_review_agent_manage';/i
  );
  assert.doesNotMatch(capability, /\b(create table|create function|create policy)\b/i);
});

test("foundation is locked, dual-gate ready, and has no execution trigger", async () => {
  const foundation = await readFile(
    path.join(migrationsRoot, phase2Names[1]),
    "utf8"
  );
  const createdTriggers = [
    ...foundation.matchAll(/create\s+trigger[\s\S]*?;/gi)
  ].map(([statement]) => statement);

  for (const table of [
    "profile_review_agent_settings",
    "profile_review_agent_runs",
    "profile_review_agent_run_details",
    "profile_review_agent_failures",
    "profile_review_agent_findings",
    "profile_review_agent_evidence",
    "profile_review_agent_dispositions",
    "profile_review_agent_events"
  ]) {
    assert.match(foundation, new RegExp(`create table if not exists public\\.${table}\\b`, "i"));
    assert.match(foundation, new RegExp(`revoke all on table public\\.${table}\\b`, "i"));
  }

  assert.match(foundation, /\('production', false, null, null\)/i);
  assert.match(
    foundation,
    /profile_review_agent_settings_production_locked_check[\s\S]*shadow_enabled = false[\s\S]*detail_retention_days is null[\s\S]*audit_retention_days is null/i
  );
  assert.match(
    foundation,
    /mark_profile_review_agent_provider_started[\s\S]*shadow gate is disabled[\s\S]*configuration changed[\s\S]*input snapshot changed/i
  );
  assert.match(
    foundation,
    /claim_profile_review_agent_runs[\s\S]*profile_review_agent_settings[\s\S]*for share[\s\S]*gate_enabled is not true/i
  );
  for (const eventType of [
    "run.claimed",
    "run.started",
    "rerun.requested",
    "finding.disposition_recorded",
    "finding.escalated"
  ]) {
    assert.match(foundation, new RegExp(`'${eventType.replace(".", "\\.")}'`));
  }
  assert.match(foundation, /actor_type in \('system', 'worker'\)/i);
  assert.doesNotMatch(
    foundation,
    /'run\.leased'|'lease\.renewed'|'provider\.request_started'|'run\.rerun_requested'|'disposition\.recorded'|'disposition\.escalated'|actor_type in \('system', 'service'\)/i
  );
  assert.match(foundation, /for update skip locked/i);
  assert.equal(
    createdTriggers.some((statement) =>
      /\b(enqueue_profile_review_agent_run|claim_profile_review_agent_runs|provider_request)\b/i.test(
        statement
      )
    ),
    false
  );
  assert.doesNotMatch(foundation, /\bcreate\s+policy\b/i);
  assert.doesNotMatch(
    foundation,
    /\b(cron\.schedule|net\.http|http_post|pg_net|anthropic)\b/i
  );
});

test("legacy archive foundation preserves source data and locks its archive", async () => {
  const archive = await readFile(
    path.join(migrationsRoot, phase2Names[2]),
    "utf8"
  );

  for (const table of [
    "profile_review_agent_legacy_archive_batches",
    "profile_review_agent_legacy_results"
  ]) {
    assert.match(archive, new RegExp(`create table if not exists public\\.${table}\\b`, "i"));
    assert.match(archive, new RegExp(`revoke all on table public\\.${table}\\b`, "i"));
  }
  assert.match(archive, /archive_legacy_ai_prescreen_results/i);
  assert.match(archive, /source_payload_sha256/i);
  assert.match(archive, /source_digest/i);
  assert.match(archive, /archive_digest/i);
  assert.doesNotMatch(
    archive,
    /\b(update|delete\s+from|truncate\s+table)\s+public\.business_ai_profile_revisions\b/i
  );
});

test("legacy correction verifies before its one narrowly scoped clear", async () => {
  const correction = await readFile(
    path.join(migrationsRoot, phase2Names[3]),
    "utf8"
  );
  const disabled = [
    ...correction.matchAll(/disable trigger ([a-z0-9_]+)/gi)
  ].map((match) => match[1]);
  const enabled = [
    ...correction.matchAll(/enable trigger ([a-z0-9_]+)/gi)
  ].map((match) => match[1]);
  const expectedTriggers = [
    "protect_profile_review_agent_source_material",
    "protect_profile_revision_immutability",
    "set_business_ai_profile_revisions_updated_at"
  ].sort();
  const sourceUpdates = [
    ...correction.matchAll(
      /update public\.business_ai_profile_revisions[\s\S]*?;/gi
    )
  ].map(([statement]) => statement);

  assert.match(
    correction,
    /lock table public\.business_ai_profile_revisions\s+in access exclusive mode/i
  );
  assert.ok(
    correction.indexOf("archive_legacy_ai_prescreen_results()") <
      correction.indexOf("set ai_prescreen = null")
  );
  assert.deepEqual(disabled.sort(), expectedTriggers);
  assert.deepEqual(enabled.sort(), expectedTriggers);
  assert.equal(sourceUpdates.length, 1);
  assert.match(sourceUpdates[0], /set ai_prescreen = null/i);
  assert.doesNotMatch(sourceUpdates[0], /\bupdated_at\s*=/i);
  assert.match(
    correction,
    /business_ai_profile_revisions_ai_prescreen_must_be_null[\s\S]*check \(ai_prescreen is null\)[\s\S]*validate constraint/i
  );
});

test("Phase 2 SQL has no billing, Checkout, Pro, or catalog mutation", async () => {
  const combined = (
    await Promise.all(
      phase2Names.map((name) => readFile(path.join(migrationsRoot, name), "utf8"))
    )
  ).join("\n");

  assert.doesNotMatch(
    combined,
    /\b(stripe|checkout|subscriptions?|billing_plans|billing_events|payment_methods|invoices?|plan_changes|ai_business_operations)\b/i
  );
});

test("rehearsal is pinned, isolated, exhaustive, and cleanup-mandatory", async () => {
  const runner = await readSource(
    "scripts",
    "profile-review-agent-phase2",
    "Invoke-Phase2MigrationRehearsal.ps1"
  );

  assert.match(
    runner,
    /public\.ecr\.aws\/supabase\/postgres@sha256:9faa7279bcf1fd6834e65dc876b11e39cb53030bcb3d653beb7e5668200acbb5/
  );
  assert.match(runner, /"--network", "none"/);
  assert.match(runner, /\[StringComparer\]::Ordinal/);
  assert.match(runner, /Expected exactly 72 migrations/);
  assert.match(runner, /ExpectedCount 68/);
  assert.match(runner, /ExpectedCount 4/);
  for (const scenario of [
    "fresh_install",
    "production_baseline_upgrade",
    "representative_legacy",
    "no_legacy_and_repeat",
    "overlapping_multi_tenant_and_concurrency",
    "archive_sabotage_and_recovery"
  ]) {
    assert.match(runner, new RegExp(scenario));
  }
  assert.match(runner, /production_accessed = \$false/);
  assert.match(runner, /staging_accessed = \$false/);
  assert.match(runner, /finally \{[\s\S]*docker rm -f \$ContainerName/);
  assert.match(runner, /focused_database_assertions = 102/);
  assert.match(runner, /gate_close_waited_for_claim_ms/);
  assert.match(runner, /Invoke-GateCloseClaimProof/);

  const databaseTest = await readSource(
    "supabase",
    "tests",
    "profile_review_agent_phase2.sql"
  );
  const assertionCalls = [
    ...databaseTest.matchAll(
      /^select\s+(?:has_table|ok|is|isnt|throws_ok)\s*\(/gim
    )
  ];
  assert.equal(assertionCalls.length, 102);
  assert.match(databaseTest, /select plan\(102\);/i);
});
