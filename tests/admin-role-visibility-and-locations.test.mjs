import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

function extractFunction(src, name) {
  const start = src.indexOf(`export async function ${name}`);
  assert.ok(start > -1, `${name} not found`);
  const nextExport = src.indexOf("\nexport", start + 1);
  return nextExport > -1 ? src.slice(start, nextExport) : src.slice(start);
}

// ─── ADMIN ROLE DATA VISIBILITY ────────────────────────────────────────────────

test("lib/admin/queries.ts shared client uses the service role, not the session client", async () => {
  const src = await readSource("lib", "admin", "queries.ts");
  assert.match(src, /import \{ createAdminClient \} from "@\/lib\/supabase\/admin"/);
  assert.match(src, /async function adminClient\(\)\s*\{\s*\n\s*return createAdminClient\(\);/);
  assert.doesNotMatch(src, /from "@\/lib\/supabase\/server"/);
});

test("the service-role switch is documented as closing a support/billing_admin/analyst RLS gap, not widening access", async () => {
  const src = await readSource("lib", "admin", "queries.ts");
  assert.match(src, /already gated by[\s\S]{0,40}middleware/);
  assert.match(src, /neither covers support, billing_admin, or analyst/);
  assert.match(src, /page-level capability gate is the access boundary, not table RLS/);
});

test("every getAdmin* query function still routes through the shared adminClient() helper (single chokepoint)", async () => {
  const src = await readSource("lib", "admin", "queries.ts");
  const exportedFns = [...src.matchAll(/export async function (getAdmin\w+)/g)].map((m) => m[1]);
  assert.ok(exportedFns.length >= 9, "expected at least 9 getAdmin* query functions");
  for (const name of exportedFns) {
    const fn = extractFunction(src, name);
    assert.match(fn, /adminClient\(\)/, `${name} should use the shared adminClient() helper`);
  }
});

test("admin pages reading these queries are still capability-gated by the route table (defense in depth, not removed)", async () => {
  const [middleware, permissions] = await Promise.all([
    readSource("middleware.ts"),
    readSource("lib", "auth", "admin-permissions.ts")
  ]);
  assert.match(middleware, /getRequiredAdminCapability/);
  assert.match(middleware, /has_admin_capability/);
  for (const [route, capability] of [
    ["/admin/organizations", "tenant_directory_view"],
    ["/admin/locations", "tenant_directory_view"],
    ["/admin/users", "tenant_directory_view"],
    ["/admin/subscriptions", "subscription_manage"],
    ["/admin/support", "support_manage"],
    ["/admin/reliability-reviews", "reliability_manage"],
    ["/admin/platform-health", "platform_health_view"],
    ["/admin/customer-health", "customer_health_view"],
    ["/admin/analytics", "analytics_view"]
  ]) {
    assert.match(permissions, new RegExp(`\\["${route.replace("/", "\\/")}", "${capability}"\\]`));
  }
});

test("getAdminUsers still enriches identity via user_profiles (Phase 3/4.5 fix preserved)", async () => {
  const src = await readSource("lib", "admin", "queries.ts");
  const fn = extractFunction(src, "getAdminUsers");
  assert.match(fn, /\.from\("user_profiles"\)/);
  assert.match(fn, /fullName: profileByUser\.get\(m\.user_id\)\?\.full_name/);
});

test("getAdminActivations still exposes profileRevisionId for the activations-page action link (4.5 fix preserved)", async () => {
  const src = await readSource("lib", "admin", "queries.ts");
  const fn = extractFunction(src, "getAdminActivations");
  assert.match(fn, /profile_revision_id/);
  assert.match(fn, /profileRevisionId: a\.profile_revision_id/);
});

test("admin activation readiness uses the bound subscription and excludes legacy organization Pro+", async () => {
  const src = await readSource("lib", "admin", "queries.ts");
  const fn = extractFunction(src, "getAdminActivations");

  assert.match(fn, /target_subscription_id/);
  assert.match(fn, /subscription\.id === activation\.target_subscription_id/);
  assert.match(fn, /targetPlan\?\.package === "ai_business_operations"/);
  assert.match(fn, /targetSubscription\?\.scope === "organization"/);
  assert.match(fn, /grace_period_ends_at/);
  assert.match(fn, /item\.verified_at/);
  assert.match(fn, /evidenceFreshAfter/);
});

test("profile detail reuses exact queue readiness before rendering ActivationForm", async () => {
  const src = await readSource("app", "(admin)", "admin", "business-profiles", "[revisionId]", "page.tsx");

  assert.match(src, /getActivationReadinessForAdmin\(revisionId\)/);
  assert.match(src, /activationReadiness\.readyToActivate/);
  assert.match(src, /\{canActivate && profile && \(/);
  assert.doesNotMatch(src, /const canActivate\s*=\s*activation\?\.status === "activation_pending" && Boolean\(profile\)/);
});

// ─── MULTI-LOCATION: MIGRATION ──────────────────────────────────────────────────

test("create_organization_location requires authentication and owner/admin org role", async () => {
  const src = await readSource("supabase", "migrations", "202606160014_create_organization_location.sql");
  assert.match(src, /create or replace function public\.create_organization_location/);
  assert.match(src, /if auth\.uid\(\) is null then raise exception 'Authentication required'; end if;/);
  assert.match(src, /has_org_role\(target_organization_id, array\['owner', 'admin'\]::public\.organization_role\[\]\)/);
});

test("create_organization_location validates a non-blank name and defaults the timezone", async () => {
  const src = await readSource("supabase", "migrations", "202606160014_create_organization_location.sql");
  assert.match(src, /normalized_name text := nullif\(trim\(location_name\), ''\)/);
  assert.match(src, /if normalized_name is null then raise exception 'Location name is required'; end if;/);
  assert.match(src, /coalesce\(nullif\(trim\(location_timezone\), ''\), 'America\/Los_Angeles'\)/);
});

test("create_organization_location writes an audit log entry scoped to the new location", async () => {
  const src = await readSource("supabase", "migrations", "202606160014_create_organization_location.sql");
  assert.match(src, /'location\.created'/);
  assert.match(src, /insert into public\.audit_logs/);
});

test("create_organization_location is revoked from anon and granted to authenticated only", async () => {
  const src = await readSource("supabase", "migrations", "202606160014_create_organization_location.sql");
  assert.match(src, /revoke all on function public\.create_organization_location\(uuid, text, text\) from public, anon/);
  assert.match(src, /grant execute on function public\.create_organization_location\(uuid, text, text\) to authenticated/);
});

// ─── MULTI-LOCATION: DATABASE TYPES ─────────────────────────────────────────────

test("database.types.ts declares create_organization_location", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  assert.match(src, /create_organization_location:\s*\{/);
});

// ─── MULTI-LOCATION: SERVER ACTION ──────────────────────────────────────────────

test("createLocationAction enforces canManageOrganization before calling the RPC", async () => {
  const src = await readSource("app", "actions", "locations.ts");
  const fn = extractFunction(src, "createLocationAction");
  assert.match(fn, /canManageOrganization\(workspace\.role\)/);
  const capabilityIdx = fn.indexOf("canManageOrganization(workspace.role)");
  const rpcIdx = fn.indexOf('rpc("create_organization_location"');
  assert.ok(capabilityIdx > -1 && rpcIdx > -1 && capabilityIdx < rpcIdx, "capability check must precede the RPC call");
});

test("createLocationAction scopes creation to the caller's current organization (cannot target another org)", async () => {
  const src = await readSource("app", "actions", "locations.ts");
  const fn = extractFunction(src, "createLocationAction");
  assert.match(fn, /target_organization_id:\s*workspace\.organizationId/);
  assert.doesNotMatch(fn, /formData\.get\("organization_id"\)/);
});

test("createLocationAction revalidates /settings so the new location appears immediately", async () => {
  const src = await readSource("app", "actions", "locations.ts");
  const fn = extractFunction(src, "createLocationAction");
  assert.match(fn, /revalidatePath\("\/settings"\)/);
});

// ─── MULTI-LOCATION: UI ─────────────────────────────────────────────────────────

test("CreateLocationForm requires a location name and submits to createLocationAction", async () => {
  const src = await readSource("components", "location-management-forms.tsx");
  assert.match(src, /createLocationAction/);
  assert.match(src, /id="location-name"[\s\S]{0,100}required/);
});

test("Settings page only shows the Add Location form to owners/admins (canManageOrganization)", async () => {
  const src = await readSource("app", "(customer)", "(product)", "settings", "page.tsx");
  assert.match(src, /canManageLocations = canManageOrganization\(data\.workspace\.role\)/);
  assert.match(src, /\{canManageLocations && \(/);
  assert.match(src, /<CreateLocationForm \/>/);
});

test("Settings page still gates org/location field editing by canChangeSettings (existing capability untouched)", async () => {
  const src = await readSource("app", "(customer)", "(product)", "settings", "page.tsx");
  assert.match(src, /canChangeSettings\(data\.workspace\.role\)/);
});

// ─── TENANT ISOLATION ────────────────────────────────────────────────────────────

test("locations RLS still restricts inserts to owner/admin of the owning organization (defense in depth under the RPC)", async () => {
  const src = await readSource("supabase", "migrations", "202606120006_functions_and_rls.sql");
  assert.match(src, /create policy locations_admin_manage on public\.locations for all/);
  assert.match(src, /has_org_role\(organization_id, array\['owner', 'admin'\]::public\.organization_role\[\]\)/);
});

test("getAccessibleWorkspaces gives owners\\/admins every location in their organization without a separate location_membership row", async () => {
  const src = await readSource("lib", "workspace.ts");
  assert.match(src, /role === "owner" \|\| role === "admin" \|\| scopedLocationIds\.has\(location\.id\)/);
});
