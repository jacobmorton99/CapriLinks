import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const migrationPath = path.join(
  root,
  "supabase",
  "migrations",
  "202607130001_location_scoped_subscription_resolution.sql"
);
const cumulativeMigrationPath = path.join(
  root,
  "supabase",
  "migrations",
  "202607130005_cumulative_package_entitlements.sql"
);
const activationBindingMigrationPath = path.join(
  root,
  "supabase",
  "migrations",
  "202607130006_activation_setup_subscription_binding.sql"
);

async function migrationSource() {
  return readFile(migrationPath, "utf8");
}

function functionBody(source, functionName) {
  const start = source.indexOf(`create or replace function public.${functionName}`);
  assert.notEqual(start, -1, `${functionName} should be defined`);
  const next = source.indexOf("create or replace function public.", start + 1);
  return source.slice(start, next === -1 ? source.length : next);
}

test("location subscription resolver validates tenant, catalog, and explicit scope", async () => {
  const source = functionBody(await migrationSource(), "resolve_location_subscription");

  assert.match(source, /location\.id = target_location_id/);
  assert.match(source, /location\.organization_id = target_organization_id/);
  assert.match(source, /billing_plan\.id = subscription\.billing_plan_id/);
  assert.match(source, /billing_plan\.plan_code = subscription\.plan_code/);
  assert.match(source, /billing_plan\.scope = subscription\.scope/);
  assert.match(source, /subscription\.scope = 'location' and subscription\.location_id = target_location_id/);
  assert.match(source, /subscription\.scope = 'organization' and subscription\.location_id is null/);
  assert.match(source, /required_entitlement is null[\s\S]*subscription\.entitlements -> required_entitlement::text/);
  assert.match(source, /subscription\.status <> 'past_due'[\s\S]*subscription\.grace_period_ends_at > now\(\)/);
});

test("resolver fails closed when the best applicable subscription is ambiguous", async () => {
  const source = functionBody(await migrationSource(), "resolve_location_subscription");

  assert.match(source, /best_candidates as/);
  assert.match(source, /where \(select count\(\*\) from best_candidates\) = 1/);
  assert.doesNotMatch(source, /order by[\s\S]*created_at[\s\S]*limit 1/i);
});

test("entitlement helpers bind the active service to the resolved location subscription", async () => {
  const source = await migrationSource();
  const communication = functionBody(source, "has_active_communication_entitlement");
  const packageCheck = functionBody(source, "check_entitlement");

  for (const body of [communication, packageCheck]) {
    assert.match(body, /resolve_location_subscription/);
    assert.match(body, /service\.subscription_id = resolution\.subscription_id/);
    assert.match(body, /service\.location_id/);
  }
  assert.match(packageCheck, /when p_location_id is null then false/);
  assert.match(communication, /resolution\.status in \('trialing', 'active', 'past_due'\)/);
});

test("profile activation resolves every entitlement at the activation location and repairs stale bindings", async () => {
  const source = functionBody(await migrationSource(), "activate_business_ai_profile");

  assert.match(source, /resolve_location_subscription\([\s\S]*activation\.organization_id,[\s\S]*activation\.location_id,[\s\S]*entitlement_type/);
  assert.match(source, /subscription_id = excluded\.subscription_id/);
  assert.match(source, /provisioned_service_count = 0[\s\S]*raise exception/);
  assert.doesNotMatch(source, /from public\.subscriptions[\s\S]*organization_id = activation\.organization_id/);
});

test("voice resolution requires the location's AI Front Desk subscription, never an organization fallback", async () => {
  const source = functionBody(await migrationSource(), "resolve_voice_assistant_request");

  assert.match(source, /resolve_location_subscription\([\s\S]*endpoint\.organization_id,[\s\S]*endpoint\.location_id,[\s\S]*'ai_front_desk'/);
  assert.match(source, /target_subscription\.status not in \('trialing', 'active', 'past_due'\)/);
  assert.match(source, /candidate\.organization_id = endpoint\.organization_id/);
  assert.match(source, /candidate\.location_id = endpoint\.location_id/);
  assert.match(source, /cardinality\(endpoint_ids\) <> 1/);
  assert.match(source, /ambiguous_phone_route/);
  assert.match(source, /setup\.destination_endpoint_id = endpoint\.id/);
  assert.match(source, /setup\.status = 'verified'/);
  assert.match(source, /phone_routing_verifications verification/);
  assert.match(source, /routing_not_verified/);
  assert.doesNotMatch(source, /order by created_at desc[\s\S]*limit 1/i);
});

test("active phone routes are globally unique within a provider account", async () => {
  const source = await migrationSource();
  assert.match(source, /communication_endpoints_active_phone_account_check/);
  assert.match(source, /create unique index communication_endpoints_phone_route_unique_idx/);
  assert.match(source, /provider_key, provider_account_reference, normalized_address/);
  assert.match(source, /where channel = 'phone' and status = 'active'/);
});

test("workspace plan labels use the same location-scoped resolver", async () => {
  const source = await readFile(path.join(root, "lib", "workspace.ts"), "utf8");

  assert.match(source, /rpc\("resolve_location_package_identity"/);
  assert.match(source, /target_location_id: location\.id/);
  assert.match(source, /planCodes\.get\(location\.id\)/);
  assert.doesNotMatch(source, /\.from\("subscriptions"\)/);
});

test("setup package identity prefers one pending activation without granting runtime access", async () => {
  const source = await migrationSource();
  const identity = functionBody(source, "resolve_location_package_identity");
  const runtime = functionBody(source, "resolve_location_subscription");

  assert.match(identity, /when 'pending_activation' then 0/);
  assert.match(identity, /subscription\.status in \([\s\S]*'pending_payment'[\s\S]*'pending_activation'/);
  assert.match(identity, /where \(select count\(\*\) from best_candidates\) = 1/);
  assert.doesNotMatch(runtime, /pending_activation/);
});

test("platform operators can resolve setup identity without weakening tenant customer access", async () => {
  const identity = functionBody(await migrationSource(), "resolve_location_package_identity");

  assert.match(identity, /auth\.role\(\) = 'service_role'[\s\S]*public\.is_platform_operator\(\)[\s\S]*public\.can_access_location\(target_location_id\)/);
});

test("activation setup and final activation share one durable target subscription", async () => {
  const source = await readFile(activationBindingMigrationPath, "utf8");
  const prepare = functionBody(source, "prepare_business_ai_profile_activation");
  const activate = functionBody(source, "activate_business_ai_profile");

  assert.match(source, /add column if not exists target_subscription_id uuid/);
  assert.match(prepare, /resolve_location_package_identity\(/);
  assert.match(prepare, /target_identity\.status not in \('pending_activation', 'trialing', 'active', 'past_due'\)/);
  assert.match(prepare, /'setup'/);
  assert.match(prepare, /status = public\.activated_services\.status/);
  assert.match(activate, /activation\.target_subscription_id/);
  assert.match(activate, /subscription\.id = activation\.target_subscription_id/);
  assert.match(activate, /resolve_location_subscription\([\s\S]*entitlement_type/);
  assert.match(activate, /public\.activated_services\.status in \('setup', 'active'\)/);
  assert.match(activate, /else public\.activated_services\.status/);
});

test("final activation rejects stale evidence and expired billing grace", async () => {
  const source = await readFile(activationBindingMigrationPath, "utf8");
  const activate = functionBody(source, "activate_business_ai_profile");

  assert.match(activate, /verification\.verified_at >= greatest\([\s\S]*target_subscription\.updated_at,[\s\S]*target_revision\.approved_at/);
  assert.match(activate, /target_subscription\.grace_period_ends_at is null[\s\S]*target_subscription\.grace_period_ends_at <= now\(\)/);
});

test("voice runtime remains on the exact active revision while a newer approval is staged", async () => {
  const source = functionBody(await migrationSource(), "resolve_voice_assistant_request");

  assert.match(source, /profile\.current_revision_id = activation\.active_profile_revision_id/);
  assert.match(source, /service\.profile_revision_id = activation\.active_profile_revision_id/);
  assert.match(source, /service\.subscription_id = target_subscription\.subscription_id/);
  assert.match(source, /activation\.active_profile_revision_id is not null/);
  assert.doesNotMatch(source, /revision\.id = profile\.approved_revision_id/);
  assert.doesNotMatch(source, /activation\.status = 'live'/);
});

test("legacy organization-scoped Pro+ remains excluded from package identity, runtime, and reconciliation", async () => {
  const source = await migrationSource();
  const identity = functionBody(source, "resolve_location_package_identity");
  const runtime = functionBody(source, "resolve_location_subscription");
  const cumulative = await readFile(cumulativeMigrationPath, "utf8");

  for (const body of [identity, runtime]) {
    assert.match(body, /subscription\.scope = 'organization'[\s\S]*billing_plan\.package = 'ai_business_operations'/);
  }
  assert.match(cumulative, /subscription\.scope = 'organization'[\s\S]*plan\.package = 'ai_business_operations'/);
  assert.ok(
    cumulative.match(/plan\.package = 'ai_business_operations'/g)?.length >= 2,
    "both subscription repair and live-service reconciliation must preserve the legacy Pro+ scope boundary"
  );
});
