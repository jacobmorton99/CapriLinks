import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

test("portal migration hardens tenant data and notification review", async () => {
  const migration = await readFile(
    path.join(root, "supabase", "migrations", "202606140001_portal_data_authorization_hardening.sql"),
    "utf8"
  );
  assert.match(migration, /leads_location_tenant_fk/i);
  assert.match(migration, /tasks_lead_tenant_fk/i);
  assert.match(migration, /alter column business_ai_profile_id drop not null/i);
  assert.match(migration, /create policy leads_capability_insert/i);
  assert.match(migration, /create policy tasks_capability_update/i);
  assert.match(migration, /revoke insert, update, delete on public\.notifications from authenticated/i);
  assert.match(migration, /mark_notification_reviewed/i);
  assert.match(migration, /notifications_scope_deduplication_unique/i);
  assert.match(migration, /audit_operational_transition/i);
});

test("organization invitations are scoped and hash-only", async () => {
  const migration = await readFile(
    path.join(root, "supabase", "migrations", "202606140001_portal_data_authorization_hardening.sql"),
    "utf8"
  );
  assert.match(migration, /create table public\.organization_invitations/i);
  assert.match(migration, /token_hash text not null unique/i);
  assert.doesNotMatch(migration, /\btoken\s+text\b/i);
  assert.match(migration, /extensions\.digest\(invitation_token/i);
  assert.match(migration, /invitation_locations_location_org_fk/i);
  assert.match(migration, /Invitee already has an active or disabled organization membership/i);
  assert.match(migration, /alter table public\.organization_invitations enable row level security/i);
});

test("tenant capability definitions match the hardened role matrix", async () => {
  const permissions = await readFile(path.join(root, "lib", "auth", "permissions.ts"), "utf8");
  assert.match(permissions, /reply_to_communications: \["owner", "admin", "manager", "staff"\]/);
  assert.match(permissions, /assign_conversations: \["owner", "admin", "manager"\]/);
  assert.match(permissions, /invite_users: \["owner", "admin"\]/);
  assert.match(permissions, /change_settings: \["owner", "admin"\]/);
});

test("admin routes use domain-specific capability authorization", async () => {
  const [permissions, middleware] = await Promise.all([
    readFile(path.join(root, "lib", "auth", "admin-permissions.ts"), "utf8"),
    readFile(path.join(root, "middleware.ts"), "utf8")
  ]);
  for (const capability of [
    "profile_review",
    "activation_manage",
    "tenant_directory_view",
    "subscription_manage",
    "support_manage",
    "reliability_manage",
    "platform_health_view",
    "customer_health_view",
    "analytics_view"
  ]) assert.match(permissions, new RegExp(capability));
  assert.match(middleware, /getRequiredAdminCapability/);
  assert.match(middleware, /has_admin_capability/);
  assert.match(middleware, /platformRolesForAdminCapability/);
});

test("workspace selection excludes unassigned locations for manager and staff roles", async () => {
  const workspace = await readFile(path.join(root, "lib", "workspace.ts"), "utf8");
  assert.match(workspace, /from\("location_memberships"\)/);
  assert.match(workspace, /role === "owner" \|\| role === "admin" \|\| scopedLocationIds\.has\(location\.id\)/);
});
