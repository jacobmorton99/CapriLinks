import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { classifyEndpointMode, classifyLocationReadiness } from "../lib/communications/readiness-policy.mjs";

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

// ─── PURE READINESS CLASSIFIERS ────────────────────────────────────────────────

test("classifyEndpointMode recognizes manual/noop presets", () => {
  assert.equal(classifyEndpointMode({ sms: true, inbound: true, outbound: false, test_outbound: false }, "manual"), "manual");
  assert.equal(classifyEndpointMode(null, "manual"), "manual");
});

test("classifyEndpointMode recognizes test/internal presets", () => {
  assert.equal(classifyEndpointMode({ test_outbound: true, outbound: false, a2p_10dlc_status: "pending" }, "manual"), "test_internal");
});

test("classifyEndpointMode only classifies live_ready when outbound is true AND a2p approved", () => {
  assert.equal(classifyEndpointMode({ outbound: true, a2p_10dlc_status: "approved" }, "twilio"), "live_ready");
  assert.equal(classifyEndpointMode({ outbound: true, a2p_10dlc_status: "pending" }, "twilio"), "provisioning");
});

test("classifyEndpointMode defaults to provisioning for empty capabilities", () => {
  assert.equal(classifyEndpointMode({}, "twilio"), "provisioning");
  assert.equal(classifyEndpointMode(undefined, undefined), "provisioning");
});

test("classifyLocationReadiness is not_ready when entitlement, service, or endpoint is missing", () => {
  const base = { entitlementActive: true, serviceActive: true, endpointActive: true, endpointMode: "manual", outboundMode: "disabled" };
  assert.equal(classifyLocationReadiness({ ...base, entitlementActive: false }), "not_ready");
  assert.equal(classifyLocationReadiness({ ...base, serviceActive: false }), "not_ready");
  assert.equal(classifyLocationReadiness({ ...base, endpointActive: false }), "not_ready");
});

test("classifyLocationReadiness is ready_for_internal_test for manual/test endpoints even when fully entitled", () => {
  const base = { entitlementActive: true, serviceActive: true, endpointActive: true, outboundMode: "disabled" };
  assert.equal(classifyLocationReadiness({ ...base, endpointMode: "manual" }), "ready_for_internal_test");
  assert.equal(classifyLocationReadiness({ ...base, endpointMode: "test_internal" }), "ready_for_internal_test");
});

test("classifyLocationReadiness only reaches ready_for_live_provider with live_ready mode AND production outbound mode", () => {
  const base = { entitlementActive: true, serviceActive: true, endpointActive: true, endpointMode: "live_ready" };
  assert.equal(classifyLocationReadiness({ ...base, outboundMode: "production" }), "ready_for_live_provider");
  assert.equal(classifyLocationReadiness({ ...base, outboundMode: "test_allowlist" }), "ready_for_internal_test");
  assert.equal(classifyLocationReadiness({ ...base, outboundMode: "disabled" }), "ready_for_internal_test");
});

// ─── MIGRATION: ENDPOINT PROVISIONING RPCs ─────────────────────────────────────

test("admin_create_communication_endpoint requires a platform role", async () => {
  const src = await readSource("supabase", "migrations", "202606160011_communication_endpoint_provisioning.sql");
  assert.match(src, /create or replace function public\.admin_create_communication_endpoint/);
  assert.match(src, /has_platform_role\(\s*\n?\s*array\['platform_admin','operations','support'\]::public\.platform_role\[\]/);
});

test("admin_create_communication_endpoint resolves the activated_service instead of trusting a client-supplied id", async () => {
  const src = await readSource("supabase", "migrations", "202606160011_communication_endpoint_provisioning.sql");
  assert.match(src, /select id into target_activated_service_id from public\.activated_services/);
  assert.match(src, /service_type = 'communication_hub'/);
  assert.match(src, /Approve activation before provisioning an endpoint/);
});

test("admin_create_communication_endpoint only ever produces non-live capability presets", async () => {
  const src = await readSource("supabase", "migrations", "202606160011_communication_endpoint_provisioning.sql");
  const fn = src.match(/create or replace function public\.admin_create_communication_endpoint[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  assert.ok(fn.length > 0);
  assert.match(fn, /endpoint_mode not in \('manual', 'test_allowlist'\)/);
  // Neither preset branch ever sets outbound true or a2p approved.
  assert.doesNotMatch(fn, /'outbound', true/);
  assert.doesNotMatch(fn, /a2p_10dlc_status', 'approved'/);
});

test("admin_create_communication_endpoint requires a provider account reference for an active SMS endpoint", async () => {
  const src = await readSource("supabase", "migrations", "202606160011_communication_endpoint_provisioning.sql");
  assert.match(src, /endpoint_status = 'active' and endpoint_channel = 'sms' and normalized_account_reference is null/);
});

test("admin_create_communication_endpoint writes an audit log entry", async () => {
  const src = await readSource("supabase", "migrations", "202606160011_communication_endpoint_provisioning.sql");
  assert.match(src, /'communication_endpoint\.provisioned'/);
  assert.match(src, /insert into public\.audit_logs/);
});

test("admin_update_communication_endpoint_status requires a platform role and re-validates the SMS account reference rule", async () => {
  const src = await readSource("supabase", "migrations", "202606160011_communication_endpoint_provisioning.sql");
  const fn = src.match(/create or replace function public\.admin_update_communication_endpoint_status[\s\S]+?\nend;\n\$\$;/)?.[0] ?? "";
  assert.ok(fn.length > 0);
  assert.match(fn, /has_platform_role/);
  assert.match(fn, /new_status = 'active' and endpoint\.channel = 'sms'/);
  assert.match(fn, /'communication_endpoint\.status_updated'/);
});

test("both provisioning RPCs are revoked from anon and granted to authenticated only", async () => {
  const src = await readSource("supabase", "migrations", "202606160011_communication_endpoint_provisioning.sql");
  assert.match(src, /revoke all on function public\.admin_create_communication_endpoint\(/);
  assert.match(src, /revoke all on function public\.admin_update_communication_endpoint_status\(uuid, public\.communication_endpoint_status\) from public, anon/);
  assert.match(src, /grant execute on function public\.admin_create_communication_endpoint\(/);
  assert.match(src, /grant execute on function public\.admin_update_communication_endpoint_status\(uuid, public\.communication_endpoint_status\) to authenticated/);
});

// ─── MIGRATION: admin_capability ENUM SYNC ────────────────────────────────────

test("communication_manage is added to the admin_capability enum in its own isolated migration", async () => {
  const src = await readSource("supabase", "migrations", "202606160012_admin_capability_communication_manage.sql");
  assert.match(src, /alter type public\.admin_capability add value if not exists 'communication_manage'/);
});

test("has_admin_capability grants the support role communication_manage, matching admin-permissions.ts", async () => {
  const [migration, permissions] = await Promise.all([
    readSource("supabase", "migrations", "202606160013_has_admin_capability_communication_manage.sql"),
    readSource("lib", "auth", "admin-permissions.ts")
  ]);
  assert.match(migration, /create or replace function public\.has_admin_capability/);
  const supportBranch = migration.match(/platform_role\.role = 'support' and required_capability in \(([\s\S]*?)\)/)?.[1] ?? "";
  assert.match(supportBranch, /'communication_manage'/);
  assert.match(permissions, /communication_manage: \["platform_admin", "operations", "support"\]/);
});

// ─── DATABASE TYPES ────────────────────────────────────────────────────────────

test("database.types.ts declares the two endpoint provisioning RPCs", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  assert.match(src, /admin_create_communication_endpoint:\s*\{/);
  assert.match(src, /admin_update_communication_endpoint_status:\s*\{/);
});

test("database.types.ts admin_capability enum includes communication_manage", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  assert.match(src, /"analytics_view"\r?\n\s*\|\s*"communication_manage"/);
  const arrayBlock = src.match(/admin_capability: \[[\s\S]*?\]/)?.[0] ?? "";
  assert.match(arrayBlock, /"communication_manage"/);
});

// ─── ADMIN QUERY LAYER ──────────────────────────────────────────────────────────

test("communication readiness overview is driven by activated_services, not by existing endpoints", async () => {
  const src = await readSource("lib", "admin", "communication-provisioning-queries.ts");
  assert.match(src, /\.from\("activated_services"\)/);
  assert.match(src, /\.eq\("service_type", "communication_hub"\)/);
  assert.match(src, /\(servicesResult\.data \?\? \[\]\)\.map/);
});

test("communication readiness overview uses the service-role admin client (support role lacks can_access_location RLS)", async () => {
  const src = await readSource("lib", "admin", "communication-provisioning-queries.ts");
  assert.match(src, /import "server-only"/);
  assert.match(src, /createAdminClient/);
  assert.doesNotMatch(src, /from "@\/lib\/supabase\/server"/);
});

test("entitlement follows the bounded past-due billing grace contract", async () => {
  const src = await readSource("lib", "admin", "communication-provisioning-queries.ts");
  assert.match(src, /grace_period_ends_at/);
  assert.match(src, /serviceActive && graceActive && \["trialing", "active", "past_due"\]\.includes/);
});

test("getProvisioningCandidates includes non-runtime setup rows without treating them as active", async () => {
  const src = await readSource("lib", "admin", "communication-provisioning-queries.ts");
  const fn = extractFunction(src, "getProvisioningCandidates");
  assert.match(src, /service\.status === "setup"/);
  assert.match(fn, /item\.entitlementActive \|\| item\.setupEligible/);
  assert.match(fn, /!item\.endpoint/);
});

test("admin location/conversation detail queries are scoped by explicit id parameters, not a workspace", async () => {
  const src = await readSource("lib", "admin", "communication-detail-queries.ts");
  assert.match(src, /export async function getAdminLocationCommunicationOverview\(locationId: string\)/);
  assert.match(src, /export async function getAdminConversationInspection\(conversationId: string\)/);
  assert.doesNotMatch(src, /workspace\.locationId/);
});

test("admin conversation inspection surfaces messages, delivery attempts, provider events, and outbox status", async () => {
  const src = await readSource("lib", "admin", "communication-detail-queries.ts");
  assert.match(src, /\.from\("messages"\)/);
  assert.match(src, /\.from\("delivery_attempts"\)/);
  assert.match(src, /\.from\("provider_events"\)/);
  assert.match(src, /\.from\("communication_outbox"\)/);
  assert.match(src, /\.eq\("aggregate_type", "message"\)/);
});

// ─── ADMIN ACTIONS ──────────────────────────────────────────────────────────────

test("provisionCommunicationEndpointAction calls admin_create_communication_endpoint via the session client (RPC enforces the role check)", async () => {
  const src = await readSource("app", "actions", "admin-communications.ts");
  const fn = extractFunction(src, "provisionCommunicationEndpointAction");
  assert.match(fn, /rpc\("admin_create_communication_endpoint"/);
  assert.match(fn, /const supabase = await createClient\(\);/);
  assert.match(src, /import { createClient } from "@\/lib\/supabase\/server"/);
});

test("provisionCommunicationEndpointAction maps duplicate-endpoint unique violations to a friendly message", async () => {
  const src = await readSource("app", "actions", "admin-communications.ts");
  const fn = extractFunction(src, "provisionCommunicationEndpointAction");
  assert.match(fn, /error\.code === "23505"/);
  assert.match(fn, /already exists/i);
});

test("updateCommunicationEndpointStatusAction calls admin_update_communication_endpoint_status", async () => {
  const src = await readSource("app", "actions", "admin-communications.ts");
  const fn = extractFunction(src, "updateCommunicationEndpointStatusAction");
  assert.match(fn, /rpc\("admin_update_communication_endpoint_status"/);
});

test("sendTestInboundMessageAction re-checks communication_manage capability server-side before using the admin client", async () => {
  const src = await readSource("app", "actions", "admin-communications.ts");
  const fn = extractFunction(src, "sendTestInboundMessageAction");
  const capabilityIdx = fn.indexOf('has_admin_capability');
  const adminClientIdx = fn.indexOf("createAdminClient()");
  assert.ok(capabilityIdx > -1 && adminClientIdx > -1 && capabilityIdx < adminClientIdx, "capability check must precede admin client use");
  assert.match(fn, /required_capability:\s*"communication_manage"/);
});

test("sendTestInboundMessageAction reuses the existing ingestInboundMessage runtime path (no bespoke ingestion logic)", async () => {
  const src = await readSource("app", "actions", "admin-communications.ts");
  assert.match(src, /import { ingestInboundMessage } from "@\/lib\/communications\/service"/);
  const fn = extractFunction(src, "sendTestInboundMessageAction");
  assert.match(fn, /ingestInboundMessage\(/);
});

test("sendTestInboundMessageAction requires an active SMS endpoint with a provider account reference", async () => {
  const src = await readSource("app", "actions", "admin-communications.ts");
  const fn = extractFunction(src, "sendTestInboundMessageAction");
  assert.match(fn, /\.eq\("status", "active"\)/);
  assert.match(fn, /!endpoint\.provider_account_reference/);
});

test("admin communication actions have no Twilio provider import (only reference Twilio in an explanatory comment)", async () => {
  const src = await readSource("app", "actions", "admin-communications.ts");
  assert.doesNotMatch(src, /from ["'][^"']*twilio/i);
  assert.doesNotMatch(src, /TwilioSmsProvider/);
});

// ─── ADMIN UI: FORMS ────────────────────────────────────────────────────────────

test("ProvisionEndpointForm only offers manual and test_allowlist modes (no live preset in the UI)", async () => {
  const src = await readSource("components", "admin-communication-forms.tsx");
  assert.match(src, /<option value="manual">/);
  assert.match(src, /<option value="test_allowlist">/);
  assert.doesNotMatch(src, /<option value="production">/);
});

test("ProvisionEndpointForm requires a provider account reference for the active endpoint it creates", async () => {
  const src = await readSource("components", "admin-communication-forms.tsx");
  const formMatch = src.match(/export function ProvisionEndpointForm[\s\S]*?\n}\n/)?.[0] ?? "";
  assert.match(formMatch, /id="provision-account"[\s\S]{0,200}required/);
});

test("EndpointStatusForm exposes all four endpoint statuses", async () => {
  const src = await readSource("components", "admin-communication-forms.tsx");
  assert.match(src, /ENDPOINT_STATUSES = \["provisioning", "active", "paused", "disabled"\]/);
});

test("SendTestInboundMessageForm documents that no live SMS is sent", async () => {
  const src = await readSource("components", "admin-communication-forms.tsx");
  const formMatch = src.match(/export function SendTestInboundMessageForm[\s\S]*?\n}\n/)?.[0] ?? "";
  assert.match(formMatch, /No live SMS is sent or received/);
});

// ─── ADMIN UI: PAGES ────────────────────────────────────────────────────────────

test("admin communications page shows a readiness table and a provisioning form, additive to the existing endpoints table", async () => {
  const src = await readSource("app", "(admin)", "admin", "communications", "page.tsx");
  assert.match(src, /Communication Hub Readiness/);
  assert.match(src, /ProvisionEndpointForm/);
  assert.match(src, /EndpointStatusForm/);
  // Pinned behavior from the pre-existing pilot-readiness page must still hold.
  assert.match(src, /getAdminCommunicationLocations/);
  assert.match(src, /No SMS endpoints provisioned/);
  assert.match(src, /pilotReadyCount/);
});

test("admin communications page renders three readiness labels covering the full state machine", async () => {
  const src = await readSource("app", "(admin)", "admin", "communications", "page.tsx");
  assert.match(src, /not_ready: "Not ready"/);
  assert.match(src, /ready_for_internal_test: "Ready for internal test"/);
  assert.match(src, /ready_for_live_provider: "Ready for live provider"/);
});

test("admin communications page is still a server component", async () => {
  const src = await readSource("app", "(admin)", "admin", "communications", "page.tsx");
  assert.doesNotMatch(src, /^"use client"/m);
});

test("admin location detail page exists and inspects messages, delivery attempts, and provider events", async () => {
  const src = await readSource("app", "(admin)", "admin", "communications", "[locationId]", "page.tsx");
  assert.match(src, /getAdminLocationCommunicationOverview/);
  assert.match(src, /getAdminConversationInspection/);
  assert.match(src, /Provider Events/);
  assert.match(src, /SendTestInboundMessageForm/);
  assert.doesNotMatch(src, /^"use client"/m);
});

test("admin location detail page 404s for an unknown location instead of leaking an empty shell", async () => {
  const src = await readSource("app", "(admin)", "admin", "communications", "[locationId]", "page.tsx");
  assert.match(src, /notFound\(\)/);
});

test("admin communications routes remain gated by communication_manage in admin-permissions.ts route table", async () => {
  const src = await readSource("lib", "auth", "admin-permissions.ts");
  assert.match(src, /\["\/admin\/communications", "communication_manage"\]/);
});

// ─── CUSTOMER COMMUNICATION HUB POLISH ─────────────────────────────────────────

test("customer Communication Hub shows 'Communication setup in progress' when no endpoint exists yet, not a generic/technical message", async () => {
  const src = await readSource("app", "(customer)", "(product)", "communication-hub", "page.tsx");
  assert.match(src, /Communication setup in progress/);
});

test("customer Communication Hub never reveals provider/internal detail (provider_events, outbox, delivery internals) that the admin view exposes", async () => {
  const src = await readSource("app", "(customer)", "(product)", "communication-hub", "page.tsx");
  assert.doesNotMatch(src, /provider_events|communication_outbox/);
});

test("customer Communication Hub page still has no sample data and keeps its required states (regression guard)", async () => {
  const src = await readSource("app", "(customer)", "(product)", "communication-hub", "page.tsx");
  assert.doesNotMatch(src, /sample-data|sampleData|SAMPLE/);
  assert.match(src, /No matching conversations/);
  assert.match(src, /PortalForbiddenState/);
  assert.match(src, /PortalUnavailableState/);
});

// ─── TENANT ISOLATION / SAFETY ──────────────────────────────────────────────────

test("admin endpoint provisioning never sets capabilities that bypass resolveCommunicationProvider's fail-closed default", async () => {
  const registry = await readSource("lib", "communications", "providers", "registry.ts");
  // "manual" (the default provider_key suggested by the provisioning form) has no
  // registered adapter, so even a misconfigured outbound attempt is rejected, not sent.
  assert.match(registry, /providerKey === "twilio" && channel === "sms"/);
  assert.match(registry, /No communication provider adapter is registered/);
});

test("admin server actions for communications never import or reference live SMS credentials", async () => {
  const [actions, forms] = await Promise.all([
    readSource("app", "actions", "admin-communications.ts"),
    readSource("components", "admin-communication-forms.tsx")
  ]);
  assert.doesNotMatch(`${actions}\n${forms}`, /TWILIO_AUTH_TOKEN|TWILIO_ACCOUNT_SID/);
});
