import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const migrationPath = path.join(
  root,
  "supabase",
  "migrations",
  "202607230001_customer_activation_approval_gate.sql"
);
const adminStatusMigrationPath = path.join(
  root,
  "supabase",
  "migrations",
  "202607230002_admin_customer_approval_statuses.sql"
);

async function approvalMigration() {
  return readFile(migrationPath, "utf8");
}

async function adminStatusMigration() {
  return readFile(adminStatusMigrationPath, "utf8");
}

test("customer activation approvals are durable, tenant-bound, and append-only", async () => {
  const sql = await approvalMigration();

  assert.match(sql, /create table public\.customer_activation_approvals/i);
  for (const column of [
    "managed_activation_id",
    "organization_id",
    "location_id",
    "business_ai_profile_id",
    "profile_revision_id",
    "target_subscription_id",
    "phone_routing_setup_id",
    "configuration_hash",
    "configuration_snapshot",
    "statement_version",
    "approved_by",
    "approved_at"
  ]) {
    assert.match(sql, new RegExp(`\\b${column}\\b`, "i"), column);
  }

  assert.match(
    sql,
    /foreign key \(\s*profile_revision_id,\s*business_ai_profile_id,\s*organization_id,\s*location_id\s*\)[\s\S]*references public\.business_ai_profile_revisions/i
  );
  assert.match(
    sql,
    /foreign key \(target_subscription_id, organization_id\)[\s\S]*references public\.subscriptions\(id, organization_id\)/i
  );
  assert.match(
    sql,
    /foreign key \(phone_routing_setup_id, organization_id, location_id\)[\s\S]*references public\.phone_routing_setups\(id, organization_id, location_id\)/i
  );
  assert.match(sql, /configuration_hash ~ '\^\[0-9a-f\]\{64\}\$'/i);
  assert.match(sql, /statement_version = 'customer-activation-v1'/i);
  assert.match(sql, /alter table public\.customer_activation_approvals enable row level security/i);
  assert.match(sql, /public\.can_access_location\(location_id\)/i);
  assert.match(
    sql,
    /revoke all privileges on public\.customer_activation_approvals[\s\S]*authenticated, service_role/i
  );
  assert.match(
    sql,
    /grant select on public\.customer_activation_approvals[\s\S]*authenticated, service_role/i
  );
  assert.match(sql, /create trigger customer_activation_approvals_append_only/i);
  assert.match(sql, /before update or delete on public\.customer_activation_approvals/i);
  assert.match(sql, /Customer activation approvals are append-only/i);
});

test("canonical approval context binds every material configuration source", async () => {
  const sql = await approvalMigration();
  const snapshotStart = sql.indexOf(
    "create or replace function public.customer_activation_configuration_snapshot"
  );
  const snapshotEnd = sql.indexOf(
    "create or replace function public.customer_activation_configuration_hash",
    snapshotStart
  );
  const snapshot = sql.slice(snapshotStart, snapshotEnd);

  assert.ok(snapshotStart >= 0);
  assert.ok(snapshotEnd > snapshotStart);
  assert.match(snapshot, /from public\.managed_activations activation/i);
  assert.match(snapshot, /target_activation\.profile_revision_id/i);
  assert.match(snapshot, /target_activation\.target_subscription_id/i);
  assert.match(snapshot, /from public\.billing_plans plan/i);
  assert.match(snapshot, /from public\.phone_routing_setups setup/i);
  assert.match(snapshot, /target_phone_setup\.destination_endpoint_id/i);
  assert.match(snapshot, /from public\.communication_endpoints endpoint/i);
  assert.match(snapshot, /from public\.phone_routing_verifications verification/i);
  assert.match(
    snapshot,
    /order by verification\.scenario, verification\.id/i
  );

  for (const materialField of [
    "business_information",
    "hours",
    "services",
    "faqs",
    "policies",
    "communication_rules",
    "escalation_rules",
    "lead_qualification_rules",
    "workflow_rules",
    "scheduling_rules",
    "crm_rules",
    "knowledge_sources",
    "entitlements",
    "forwarding_method",
    "instruction_version",
    "instruction_snapshot",
    "rollback_instructions",
    "normalized_address",
    "provider_key",
    "capabilities",
    "evidence",
    "verified_at"
  ]) {
    assert.match(snapshot, new RegExp(`'${materialField}'`, "i"), materialField);
  }

  assert.match(snapshot, /provider_account_reference_hash/i);
  assert.match(snapshot, /external_reference_hash/i);
  assert.doesNotMatch(
    snapshot,
    /'provider_account_reference',\s*target_endpoint\.provider_account_reference/i
  );
  assert.match(
    sql,
    /extensions\.digest\([\s\S]*customer_activation_configuration_snapshot\(target_activation_id\)::text[\s\S]*'sha256'/i
  );
});

test("approval migration runs after the pgcrypto digest foundation", async () => {
  const extensionPath = path.join(
    root,
    "supabase",
    "migrations",
    "202606120001_extensions_and_enums.sql"
  );
  const extensionSql = await readFile(extensionPath, "utf8");

  assert.match(extensionSql, /create extension if not exists "pgcrypto"/i);
  assert.ok(
    path.basename(extensionPath) < path.basename(migrationPath),
    "pgcrypto migration must sort before the customer-approval migration"
  );
});

test("customer approval is owner-admin only, readiness-gated, and compare-and-swap", async () => {
  const sql = await approvalMigration();
  const rpcStart = sql.indexOf(
    "create or replace function public.customer_approve_managed_activation"
  );
  const rpcEnd = sql.indexOf(
    "create or replace function public.require_customer_approval_before_live",
    rpcStart
  );
  const rpc = sql.slice(rpcStart, rpcEnd);

  assert.ok(rpcStart >= 0);
  assert.ok(rpcEnd > rpcStart);
  assert.match(rpc, /auth\.uid\(\) is null/i);
  assert.match(
    rpc,
    /array\['owner', 'admin'\]::public\.organization_role\[\]/i
  );
  assert.match(rpc, /from public\.organization_memberships membership/i);
  assert.match(rpc, /membership\.user_id = auth\.uid\(\)/i);
  assert.match(rpc, /membership\.status = 'active'/i);
  assert.doesNotMatch(rpc, /public\.has_org_role\(/i);
  assert.doesNotMatch(
    rpc,
    /array\['owner', 'admin', 'manager'\]::public\.organization_role\[\]/i
  );
  assert.match(rpc, /target_activation\.status <> 'activation_pending'/i);
  assert.match(rpc, /revision\.status = 'approved'/i);
  assert.match(rpc, /jsonb_array_elements_text\([\s\S]*target_revision\.communication_rules/i);
  assert.match(rpc, /%reviewed phone routing authorized%/i);
  assert.match(rpc, /%missed-call follow-up confirmed%/i);
  assert.match(rpc, /%authorized to use the business phone number%/i);
  assert.match(rpc, /%compliance responsibility%/i);
  assert.match(
    rpc,
    /Required customer launch confirmations are missing from the approved profile/i
  );
  assert.match(
    rpc,
    /target_subscription\.status not in \('trialing', 'active', 'past_due'\)/i
  );
  assert.match(rpc, /target_subscription\.grace_period_ends_at <= now\(\)/i);
  assert.match(rpc, /resolve_location_subscription/i);
  assert.match(rpc, /Bound activation package entitlements are not cumulative/i);
  assert.match(rpc, /service\.status in \('setup', 'active'\)/i);
  assert.match(rpc, /target_phone_setup\.status <> 'verified'/i);
  assert.match(rpc, /target_endpoint\.channel <> 'phone'/i);
  assert.match(rpc, /target_endpoint\.status <> 'active'/i);
  assert.match(
    rpc,
    /verification\.verified_at >= greatest\(\s*target_subscription\.updated_at,\s*target_revision\.approved_at\s*\)/i
  );
  for (const scenario of [
    "no_answer",
    "caller_id",
    "voicemail_conflict",
    "team_notification",
    "lead_creation",
    "rollback"
  ]) {
    assert.match(rpc, new RegExp(`'${scenario}'`, "i"), scenario);
  }
  assert.match(rpc, /verification\.status = 'failed'/i);
  assert.match(
    rpc,
    /current_hash <> lower\(trim\(expected_configuration_hash\)\)/i
  );
  assert.match(
    rpc,
    /Activation configuration changed\. Review the latest configuration before approving\./i
  );
  assert.match(
    rpc,
    /on conflict on constraint\s+customer_activation_approvals_actor_configuration_unique\s+do nothing/i
  );
  assert.match(rpc, /'customer\.activation_approved'/i);
  assert.match(
    sql,
    /grant execute on function public\.customer_approve_managed_activation\(\s*uuid,\s*text,\s*text\s*\) to authenticated/i
  );
});

test("read context exposes only the exact activation target and matching approval", async () => {
  const sql = await approvalMigration();
  const contextStart = sql.indexOf(
    "create or replace function public.get_customer_activation_approval_context"
  );
  const contextEnd = sql.indexOf(
    "create or replace function public.customer_approve_managed_activation",
    contextStart
  );
  const context = sql.slice(contextStart, contextEnd);

  assert.ok(contextStart >= 0);
  assert.ok(contextEnd > contextStart);
  assert.match(context, /public\.can_access_location\(activation\.location_id\)/i);
  assert.match(
    context,
    /public\.customer_activation_configuration_snapshot\(target_activation\.id\)/i
  );
  assert.match(context, /approval\.profile_revision_id = target_activation\.profile_revision_id/i);
  assert.match(context, /approval\.target_subscription_id = target_activation\.target_subscription_id/i);
  assert.match(context, /approval\.configuration_hash = current_hash/i);
  assert.match(context, /approval\.configuration_snapshot = current_snapshot/i);
  for (const key of [
    "activation_id",
    "status",
    "profile_revision_id",
    "target_subscription_id",
    "phone_routing_setup_id",
    "configuration_hash",
    "configuration",
    "customer_approved",
    "approval"
  ]) {
    assert.match(context, new RegExp(`'${key}'`, "i"), key);
  }
});

test("every direct or RPC live transition requires a matching exact approval", async () => {
  const sql = await approvalMigration();
  const triggerStart = sql.indexOf(
    "create or replace function public.require_customer_approval_before_live"
  );
  const trigger = sql.slice(triggerStart);

  assert.ok(triggerStart >= 0);
  assert.match(trigger, /if tg_op = 'INSERT'/i);
  assert.match(trigger, /if new\.status = 'live'/i);
  assert.match(trigger, /if new\.status <> 'live'/i);
  assert.match(trigger, /if old\.status <> 'activation_pending'/i);
  assert.match(trigger, /Only a pending activation can be marked live/i);
  assert.match(
    trigger,
    /Activation target cannot change while marking it live/i
  );
  assert.match(
    trigger,
    /new\.active_profile_revision_id\s+is distinct from new\.profile_revision_id/i
  );
  assert.match(
    trigger,
    /approval\.managed_activation_id = old\.id/i
  );
  assert.match(
    trigger,
    /approval\.profile_revision_id = old\.profile_revision_id/i
  );
  assert.match(
    trigger,
    /approval\.target_subscription_id = old\.target_subscription_id/i
  );
  assert.match(
    trigger,
    /approval\.phone_routing_setup_id = current_phone_setup_id/i
  );
  assert.match(trigger, /approval\.configuration_hash = current_hash/i);
  assert.match(
    trigger,
    /approval\.configuration_snapshot = current_snapshot/i
  );
  assert.match(
    trigger,
    /Customer approval for the exact verified configuration is required before activation/i
  );
  assert.match(
    sql,
    /create trigger managed_activations_require_customer_approval\s+before insert or update on public\.managed_activations/i
  );

  // The migration adds a gate around the established final activation RPC;
  // it does not fork or replace the large readiness/provisioning transaction.
  assert.doesNotMatch(
    sql,
    /create or replace function public\.activate_business_ai_profile/i
  );
});

test("admin approval status RPC is operator-only and returns the stable batch shape", async () => {
  const sql = await adminStatusMigration();

  assert.match(
    sql,
    /create or replace function public\.list_managed_activation_customer_approval_statuses\(\)/i
  );
  assert.match(
    sql,
    /returns table \(\s*activation_id uuid,\s*current_customer_approved boolean\s*\)/i
  );
  assert.match(sql, /security definer/i);
  assert.match(
    sql,
    /coalesce\(auth\.role\(\), ''\) <> 'service_role'/i
  );
  assert.match(
    sql,
    /not coalesce\(public\.is_platform_operator\(\), false\)/i
  );
  assert.match(sql, /Platform operations access required/i);
  assert.match(
    sql,
    /revoke all on function public\.list_managed_activation_customer_approval_statuses\(\)[\s\S]*from public, anon, authenticated, service_role/i
  );
  assert.match(
    sql,
    /grant execute on function public\.list_managed_activation_customer_approval_statuses\(\)[\s\S]*to authenticated, service_role/i
  );
});

test("admin approval status RPC matches the live trigger and fails closed per row", async () => {
  const sql = await adminStatusMigration();

  assert.match(
    sql,
    /for activation_record in[\s\S]*from public\.managed_activations activation/i
  );
  assert.match(
    sql,
    /public\.customer_activation_configuration_snapshot\(activation_record\.id\)/i
  );
  assert.match(
    sql,
    /extensions\.digest\(current_snapshot::text, 'sha256'\)/i
  );
  assert.match(
    sql,
    /approval\.managed_activation_id = activation_record\.id/i
  );
  assert.match(
    sql,
    /approval\.organization_id = activation_record\.organization_id/i
  );
  assert.match(
    sql,
    /approval\.location_id = activation_record\.location_id/i
  );
  assert.match(
    sql,
    /approval\.business_ai_profile_id =\s*activation_record\.business_ai_profile_id/i
  );
  assert.match(
    sql,
    /approval\.profile_revision_id =\s*activation_record\.profile_revision_id/i
  );
  assert.match(
    sql,
    /approval\.target_subscription_id =\s*activation_record\.target_subscription_id/i
  );
  assert.match(
    sql,
    /approval\.phone_routing_setup_id = current_phone_setup_id/i
  );
  assert.match(sql, /approval\.configuration_hash = current_hash/i);
  assert.match(
    sql,
    /approval\.configuration_snapshot = current_snapshot/i
  );
  assert.match(
    sql,
    /approval\.statement_version = 'customer-activation-v1'/i
  );
  assert.match(
    sql,
    /exception\s+when others then[\s\S]*current_customer_approved := false/i
  );
  assert.match(sql, /return next/i);
});

test("database types expose the admin approval status batch RPC only once", async () => {
  const types = await readFile(
    path.join(root, "lib", "supabase", "database.types.ts"),
    "utf8"
  );
  const matches = types.match(
    /list_managed_activation_customer_approval_statuses/g
  ) ?? [];

  assert.equal(matches.length, 1);
  assert.match(
    types,
    /list_managed_activation_customer_approval_statuses: \{\s*Args: never\s*Returns: \{\s*activation_id: string\s*current_customer_approved: boolean\s*\}\[\]\s*\}/
  );
});
