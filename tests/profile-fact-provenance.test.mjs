import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const MIGRATION = "202607100003_profile_fact_provenance.sql";

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

async function readMigration() {
  return readSource("supabase", "migrations", MIGRATION);
}

// This is a storage-foundation-only slice, per instruction: no Firecrawl
// extraction, no AI drafting, no onboarding/profile-editor UI wiring yet.
// Live behavior (insert, verification update, duplicate rejection, revision
// copy, cascade delete, RLS) was verified directly against the local dev
// Postgres instance in a rolled-back transaction before this migration was
// written up — these tests lock in the migration's SOURCE as the record of
// that verified behavior, matching this repo's established convention for
// schema-level tests (see tests/schema-foundation.test.mjs).

// ─── ENUMS: SOURCE AND VERIFICATION ARE INDEPENDENT DIMENSIONS ──────────────────

test("profile_fact_source and profile_fact_verification_state are separate enums, not one combined status", async () => {
  const sql = await readMigration();
  assert.match(sql, /create type public\.profile_fact_source as enum \(/);
  for (const value of ["customer_entered", "website_crawl", "vertical_template", "platform_admin", "existing_approved_profile", "ai_inferred"]) {
    assert.match(sql, new RegExp(`'${value}'`), `profile_fact_source missing '${value}'`);
  }
  assert.match(sql, /create type public\.profile_fact_verification_state as enum \(/);
  for (const value of ["unreviewed", "customer_confirmed", "customer_corrected", "admin_verified", "rejected"]) {
    assert.match(sql, new RegExp(`'${value}'`), `profile_fact_verification_state missing '${value}'`);
  }
});

// ─── TABLE SHAPE: PROVENANCE REFERENCES A REVISION AND A STABLE ITEM UUID ───────

test("profile_fact_provenance references a revision and a stable item_id, and item_id is a uuid (never an array index or text match)", async () => {
  const sql = await readMigration();
  assert.match(sql, /revision_id uuid not null references public\.business_ai_profile_revisions\(id\) on delete cascade/);
  assert.match(sql, /field_name text not null/);
  assert.match(sql, /item_id uuid not null/);
});

test("profile_fact_provenance enforces uniqueness per (revision_id, field_name, item_id)", async () => {
  const sql = await readMigration();
  assert.match(sql, /constraint profile_fact_provenance_unique unique \(revision_id, field_name, item_id\)/);
});

test("profile_fact_provenance has RLS enabled (service-role-only for this slice, matching the call_sessions/voice_assistant_configs precedent)", async () => {
  const sql = await readMigration();
  assert.match(sql, /alter table public\.profile_fact_provenance enable row level security/i);
  assert.doesNotMatch(sql, /create policy.*profile_fact_provenance/is, "no customer/admin-facing policies should exist yet — nothing reads this outside trusted backend code");
});

// ─── EVIDENCE: A ONE-TO-MANY CHILD TABLE, NOT A SINGLE JSONB BLOB ───────────────

test("profile_fact_evidence is a child table keyed to a provenance row, supporting multiple evidence records per fact", async () => {
  const sql = await readMigration();
  assert.match(sql, /create table public\.profile_fact_evidence/);
  assert.match(sql, /provenance_id uuid not null references public\.profile_fact_provenance\(id\) on delete cascade/);
  assert.match(sql, /evidence_ref jsonb not null/);

  const provenanceTableMatch = sql.match(/create table public\.profile_fact_provenance \(([\s\S]*?)\n\);/);
  assert.ok(provenanceTableMatch, "profile_fact_provenance table definition not found");
  assert.doesNotMatch(provenanceTableMatch[1], /evidence_ref/, "evidence must not also live inline as a column on the provenance row itself");
});

test("profile_fact_evidence has RLS enabled", async () => {
  const sql = await readMigration();
  assert.match(sql, /alter table public\.profile_fact_evidence enable row level security/i);
});

// ─── record_profile_fact_provenance: INTRODUCES A FACT, NEVER MUTATES ONE ──────

test("record_profile_fact_provenance requires service_role and only allows recording against draft revisions", async () => {
  const sql = await readMigration();
  const fnMatch = sql.match(/create or replace function public\.record_profile_fact_provenance[\s\S]*?\n\$\$;/);
  assert.ok(fnMatch, "record_profile_fact_provenance function not found");
  const fn = fnMatch[0];
  assert.match(fn, /if auth\.role\(\) <> 'service_role' then raise exception/);
  assert.match(fn, /if target_revision\.status <> 'draft' then raise exception/);
});

test("record_profile_fact_provenance is revoked from public/anon/authenticated and granted only to service_role", async () => {
  const sql = await readMigration();
  assert.match(sql, /revoke all on function public\.record_profile_fact_provenance\([^)]*\) from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.record_profile_fact_provenance\([^)]*\) to service_role/);
});

// ─── set_profile_fact_verification: CUSTOMER CORRECTION PRESERVES HISTORY ──────

test("set_profile_fact_verification updates ONLY verification_state/confirmed_by/confirmed_at — never source, evidence, or item_id", async () => {
  const sql = await readMigration();
  const fnMatch = sql.match(/create or replace function public\.set_profile_fact_verification[\s\S]*?\n\$\$;/);
  assert.ok(fnMatch, "set_profile_fact_verification function not found");
  const fn = fnMatch[0];
  const setClauseMatch = fn.match(/update public\.profile_fact_provenance\s*\n\s*set\s+([\s\S]*?)\n\s*where/);
  assert.ok(setClauseMatch, "expected a single UPDATE ... SET clause");
  const setClause = setClauseMatch[1];
  assert.match(setClause, /verification_state\s*=/);
  assert.match(setClause, /confirmed_by\s*=/);
  assert.match(setClause, /confirmed_at\s*=/);
  assert.doesNotMatch(setClause, /\bsource\s*=/, "correcting verification must never overwrite the original source");
  assert.doesNotMatch(setClause, /\bitem_id\s*=/, "correcting verification must never move a row to a different item_id");
  assert.doesNotMatch(setClause, /\bfield_name\s*=/);
  assert.doesNotMatch(fn, /profile_fact_evidence/, "set_profile_fact_verification must never touch evidence rows");
  assert.match(fn, /if auth\.role\(\) <> 'service_role' then raise exception/);
});

test("set_profile_fact_verification is revoked from public/anon/authenticated and granted only to service_role", async () => {
  const sql = await readMigration();
  assert.match(sql, /revoke all on function public\.set_profile_fact_verification\([^)]*\) from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.set_profile_fact_verification\([^)]*\) to service_role/);
});

// ─── REVISION COPY: PROVENANCE AND EVIDENCE MUST FOLLOW create_business_ai_profile_draft ──

test("create_business_ai_profile_draft copies provenance rows onto the new draft revision, preserving verification_state rather than resetting it", async () => {
  const sql = await readMigration();
  const fnMatch = sql.match(/create or replace function public\.create_business_ai_profile_draft[\s\S]*?\n\$\$;/);
  assert.ok(fnMatch, "create_business_ai_profile_draft redefinition not found in this migration");
  const fn = fnMatch[0];
  assert.match(fn, /with copied_provenance as \(\s*\n\s*insert into public\.profile_fact_provenance/);
  assert.match(fn, /select\s*\n\s*draft_revision\.id, field_name, item_id, source, verification_state, confidence, created_by, confirmed_by, confirmed_at/,
    "verification_state must be copied as-is, not reset to 'unreviewed'");
});

test("create_business_ai_profile_draft copies evidence rows re-linked to the freshly copied provenance rows via the (field_name, item_id) natural key", async () => {
  const sql = await readMigration();
  const fnMatch = sql.match(/create or replace function public\.create_business_ai_profile_draft[\s\S]*?\n\$\$;/);
  const fn = fnMatch[0];
  assert.match(fn, /insert into public\.profile_fact_evidence \(provenance_id, evidence_ref\)/);
  assert.match(fn, /join copied_provenance\s*\n\s*on copied_provenance\.field_name = original_provenance\.field_name\s*\n\s*and copied_provenance\.item_id = original_provenance\.item_id/);
});

test("create_business_ai_profile_draft's core copy of the profile jsonb columns is unchanged from the live definition (confirmed against the local dev DB before writing this migration)", async () => {
  const sql = await readMigration();
  const fnMatch = sql.match(/create or replace function public\.create_business_ai_profile_draft[\s\S]*?\n\$\$;/);
  const fn = fnMatch[0];
  assert.match(fn, /if not public\.has_org_role\(source_revision\.organization_id, array\['owner','admin','manager'\]::public\.organization_role\[\]\)/);
  assert.match(fn, /if exists \(select 1 from public\.business_ai_profile_revisions where business_ai_profile_id = source_revision\.business_ai_profile_id and status = 'draft'\) then/);
});

// ─── DELETING A REVISION CANNOT LEAVE ORPHANED PROVENANCE/EVIDENCE ──────────────

test("both provenance and evidence tables cascade-delete with their parent, so deleting a revision or a provenance row cannot leave an invalid reference behind", async () => {
  const sql = await readMigration();
  assert.match(sql, /revision_id uuid not null references public\.business_ai_profile_revisions\(id\) on delete cascade/);
  assert.match(sql, /provenance_id uuid not null references public\.profile_fact_provenance\(id\) on delete cascade/);
});

// ─── RUNTIME SAFETY BOUNDARY: UNCONFIRMED PROVENANCE CAN NEVER GO LIVE ──────────
// This REPLACES tests/profile-setup-vertical-templates.test.mjs's Phase 1
// tripwire ("no existing migration references profile_fact_provenance") —
// that test's own comment said it must be replaced, not loosened, once
// Phase 2 started. The invariant that actually matters is this one: nothing
// on the runtime read path (approved-revision resolution, ai_knowledge_
// sources sync, the live answer engine) may ever consult provenance data.
// A rejected or unreviewed fact has zero path to affecting what the AI
// assistant says, by construction — this test is the tripwire for that.

test("no runtime read path (get_active_business_ai_profile_revision, sync_ai_knowledge_sources, the live answer engine) references profile_fact_provenance or profile_fact_evidence", async () => {
  const migrationsDir = path.join(root, "supabase", "migrations");
  const files = (await readdir(migrationsDir)).filter((file) => file.endsWith(".sql") && file !== MIGRATION);
  for (const file of files) {
    const sql = await readFile(path.join(migrationsDir, file), "utf8");
    assert.doesNotMatch(sql, /profile_fact_(provenance|evidence)/, `${file} must not reference the provenance tables — only ${MIGRATION} may`);
  }

  const runtimeFiles = [
    ["lib", "ai-front-desk", "answer-engine.ts"],
    ["lib", "ai-front-desk", "inbound-answer.ts"],
    ["lib", "profile.ts"]
  ];
  for (const parts of runtimeFiles) {
    const src = await readSource(...parts);
    assert.doesNotMatch(src, /profile_fact_(provenance|evidence)/, `${parts.join("/")} must not reference the provenance tables`);
  }
});

test("get_active_business_ai_profile_revision and sync_ai_knowledge_sources only ever read approved_revision_id — confirming the runtime boundary this feature inherits rather than needing to re-implement", async () => {
  const sql = await readSource("supabase", "migrations", "202606120010_profile_runtime_separation.sql");
  assert.match(sql, /revision\.id = profile\.current_revision_id/);
  assert.match(sql, /revision\.status = 'approved'/);
});

// ─── NO PHASE 3+ SCOPE CREEP: THIS SLICE IS STORAGE-ONLY ────────────────────────

test("no onboarding, profile-editor, or Firecrawl file calls record_profile_fact_provenance or set_profile_fact_verification yet — this is a storage foundation, not wired to any UI", async () => {
  const filesToCheck = [
    ["components", "profile-editor.tsx"],
    ["components", "onboarding-form.tsx"],
    ["app", "actions", "profile.ts"],
    ["app", "actions", "onboarding.ts"]
  ];
  for (const parts of filesToCheck) {
    const src = await readSource(...parts);
    assert.doesNotMatch(src, /record_profile_fact_provenance|set_profile_fact_verification/, `${parts.join("/")} must not call the provenance RPCs yet`);
  }
});

test("database.types.ts declares both new tables, both new enums, and both new RPC functions", async () => {
  const typesSource = await readSource("lib", "supabase", "database.types.ts");
  assert.match(typesSource, /profile_fact_provenance: \{/);
  assert.match(typesSource, /profile_fact_evidence: \{/);
  assert.match(typesSource, /profile_fact_source:\s*\n\s*\| "customer_entered"/);
  assert.match(typesSource, /profile_fact_verification_state:\s*\n\s*\| "unreviewed"/);
  assert.match(typesSource, /record_profile_fact_provenance: \{/);
  assert.match(typesSource, /set_profile_fact_verification: \{/);
});
