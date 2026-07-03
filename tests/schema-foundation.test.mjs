import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const migrationsDirectory = path.join(root, "supabase", "migrations");

async function readMigrations() {
  const files = (await readdir(migrationsDirectory)).filter((file) => file.endsWith(".sql")).sort();
  const contents = await Promise.all(files.map((file) => readFile(path.join(migrationsDirectory, file), "utf8")));
  return { files, sql: contents.join("\n") };
}

test("migrations are ordered and replace the monolithic schema", async () => {
  const { files } = await readMigrations();
  assert.deepEqual(files, [...files].sort());
  assert.ok(files.length >= 13);

  const compatibilitySchema = await readFile(path.join(root, "supabase", "schema.sql"), "utf8");
  assert.match(compatibilitySchema, /authoritative database definition is the ordered migration set/i);
  assert.doesNotMatch(compatibilitySchema, /create table/i);
});

test("database types represent every migrated public table", async () => {
  const { sql } = await readMigrations();
  const typeSource = await readFile(path.join(root, "lib", "supabase", "database.types.ts"), "utf8");
  const tables = [...sql.matchAll(/create table public\.([a-z0-9_]+)/g)].map((match) => match[1]);

  assert.ok(tables.length >= 20);
  for (const table of tables) {
    assert.match(typeSource, new RegExp(`\\b${table}: \\{[\\s\\S]*?Row: \\{`), `Missing generated type for ${table}`);
  }
});

test("trusted platform roles are database-backed and not read from signup metadata", async () => {
  const { sql } = await readMigrations();
  assert.match(sql, /create table public\.user_platform_roles/i);
  assert.match(sql, /create table public\.organization_memberships/i);
  assert.doesNotMatch(sql, /raw_user_meta_data->>'role'/i);
  assert.match(sql, /org_memberships_owner_manage/i);
  assert.match(sql, /org_memberships_admin_insert[\s\S]*role in \('manager', 'staff'\)/i);
  assert.doesNotMatch(sql, /org_memberships_admin_manage/i);
});

test("subscriptions are authoritative and activation requires an approved profile revision", async () => {
  const { sql } = await readMigrations();
  const tenancyMigration = await readFile(
    path.join(migrationsDirectory, "202606120002_identity_and_tenancy.sql"),
    "utf8"
  );

  assert.doesNotMatch(tenancyMigration, /\bplan\b/i);
  assert.match(sql, /create unique index subscriptions_one_live_org_scope_idx/i);
  assert.match(sql, /profile_revision_id uuid not null references public\.business_ai_profile_revisions/i);
  assert.match(sql, /Activation requires an approved Business AI Profile revision/i);
});

test("RLS is enabled for every migrated public table", async () => {
  const { sql } = await readMigrations();
  const tables = [...sql.matchAll(/create table public\.([a-z0-9_]+)/g)].map((match) => match[1]);

  for (const table of tables) {
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`, "i"), `RLS is not enabled for ${table}`);
  }
});

test("communications runtime stores tenant-safe contacts and messages", async () => {
  const migration = await readFile(
    path.join(migrationsDirectory, "202606130002_communications_runtime_phase1.sql"),
    "utf8"
  );
  assert.match(migration, /create table public\.contacts/i);
  assert.match(migration, /create table public\.contact_channel_identities/i);
  assert.match(migration, /create table public\.communication_endpoints/i);
  assert.match(migration, /create table public\.messages/i);
  assert.match(migration, /messages_conversation_tenant_fk/i);
  assert.match(migration, /drop policy if exists conversations_location_access/i);
  assert.match(migration, /create policy conversations_location_read/i);
});

test("communications runtime enforces consent and durable processing", async () => {
  const migration = await readFile(
    path.join(migrationsDirectory, "202606130003_communications_runtime_phase2.sql"),
    "utf8"
  );
  assert.match(migration, /create table public\.communication_consents/i);
  assert.match(migration, /create table public\.provider_events/i);
  assert.match(migration, /create table public\.delivery_attempts/i);
  assert.match(migration, /create table public\.communication_outbox/i);
  assert.match(migration, /provider_events_idempotency_unique/i);
  assert.match(migration, /claim_communication_outbox/i);
  assert.match(migration, /communication_outbox_dead_letter/i);
});

test("SMS proving path enforces routing, entitlement, assignment, and idempotency", async () => {
  const migration = await readFile(
    path.join(migrationsDirectory, "202606130004_communications_runtime_phase3.sql"),
    "utf8"
  );
  assert.match(migration, /communication_endpoints_sms_route_unique_idx/i);
  assert.match(migration, /has_active_communication_entitlement/i);
  assert.match(migration, /ingest_inbound_sms/i);
  assert.match(migration, /queue_sms_reply/i);
  assert.match(migration, /apply_sms_delivery_receipt/i);
  assert.match(migration, /quarantine_communication_outbox/i);
  assert.match(migration, /Assignee must be an active member of the conversation location/i);
});

test("API roles receive explicit database privileges", async () => {
  const { sql } = await readMigrations();
  assert.match(sql, /grant select, insert, update, delete on all tables in schema public to authenticated/i);
  assert.match(sql, /grant all privileges on all tables in schema public to service_role/i);
  assert.match(sql, /alter default privileges in schema public/i);
  assert.match(sql, /revoke all privileges on all tables in schema public from anon/i);
  assert.match(sql, /revoke execute on all functions in schema public from public/i);
});

test("middleware protects customer and admin application routes", async () => {
  const middleware = await readFile(path.join(root, "middleware.ts"), "utf8");
  assert.match(middleware, /isCustomerRoute/);
  assert.match(middleware, /rpc\("has_platform_role"/);
  assert.match(middleware, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(middleware, /from\("user_platform_roles"\)/);
  assert.match(middleware, /organization_memberships/);
  assert.match(middleware, /BACC_ENABLE_DEV_ADMIN/);
  assert.match(middleware, /BACC_ENABLE_DEV_CUSTOMER/);
});

test("profile vertical slice enforces review and activation state", async () => {
  const migration = await readFile(
    path.join(migrationsDirectory, "202606120009_profile_vertical_slice.sql"),
    "utf8"
  );
  assert.match(migration, /Submitted Business AI Profile revisions are locked/i);
  assert.match(migration, /Reviewed Business AI Profile revisions are immutable/i);
  assert.match(migration, /Rejection reason is required/i);
  assert.match(migration, /status = 'activation_pending'/i);
  assert.match(migration, /create or replace function public\.activate_business_ai_profile/i);
  assert.match(migration, /org_membership\.role in \('owner', 'admin'\)/i);
  assert.match(migration, /location_membership\.user_id = auth\.uid\(\)/i);
});

test("package names use the three customer products", async () => {
  const sources = await Promise.all([
    readFile(path.join(root, "lib", "types.ts"), "utf8"),
    readFile(path.join(root, "lib", "sample-data.ts"), "utf8"),
    readFile(path.join(root, "lib", "admin-data.ts"), "utf8")
  ]);
  const text = sources.join("\n");
  assert.doesNotMatch(text, /"Foundation"|"Growth"|"Scale"/);
  assert.match(text, /Communication Hub/);
  assert.match(text, /AI Front Desk/);
  assert.match(text, /AI Business Operations/);
});

test("database RLS test suite covers tenant roles and profile transitions", async () => {
  const rlsTest = await readFile(path.join(root, "supabase", "tests", "profile_vertical_slice_rls.sql"), "utf8");
  assert.match(rlsTest, /manager cannot access unassigned location/i);
  assert.match(rlsTest, /staff cannot create a profile draft/i);
  assert.match(rlsTest, /owner can submit the draft for review/i);
  assert.match(rlsTest, /platform admin can approve/i);
  assert.match(rlsTest, /draft does not replace active runtime revision/i);
  assert.match(rlsTest, /runtime revision changes only after manual activation/i);
});

test("runtime profile reads are isolated from working revisions", async () => {
  const migration = await readFile(path.join(migrationsDirectory, "202606120010_profile_runtime_separation.sql"), "utf8");
  assert.match(migration, /working_revision_id uuid/i);
  assert.match(migration, /active_profile_revision_id uuid/i);
  assert.match(migration, /get_active_business_ai_profile_revision/i);
  assert.match(migration, /revision\.id = profile\.current_revision_id/i);
  assert.match(migration, /revision\.status = 'approved'/i);
  assert.match(migration, /activated_services set profile_revision_id = activation\.active_profile_revision_id/i);
});

test("auth callback only redirects to allowlisted internal paths", async () => {
  const callback = await readFile(path.join(root, "app", "auth", "callback", "route.ts"), "utf8");
  assert.match(callback, /allowedPaths/);
  assert.match(callback, /value\.startsWith\("\/\/"\)/);
  assert.doesNotMatch(callback, /new URL\(request\.nextUrl\.searchParams\.get\("next"\)/);
});
