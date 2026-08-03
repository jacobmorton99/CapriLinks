import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { getActivationCapabilityStatuses } from "../lib/activation/capability-status.mjs";
import {
  PHONE_ENVIRONMENT_VALUES,
  PHONE_PROVIDER_INSTRUCTIONS,
  PHONE_VERIFICATION_SCENARIO_VALUES,
  summarizeVerification
} from "../lib/phone-setup/catalog.mjs";

const root = process.cwd();

test("phone setup covers every locked environment without a universal star-code default", () => {
  assert.deepEqual(PHONE_ENVIRONMENT_VALUES, [
    "mobile",
    "landline",
    "cable_fiber",
    "cloud_phone",
    "on_prem_pbx_call_center",
    "other_unsure"
  ]);
  const serialized = JSON.stringify(PHONE_PROVIDER_INSTRUCTIONS);
  assert.doesNotMatch(serialized, /\*72/);
});

test("representative RingCentral instructions are versioned, reversible, and require live review", () => {
  const ringCentral = PHONE_PROVIDER_INSTRUCTIONS.find((item) => item.providerSlug === "ringcentral");
  assert.ok(ringCentral);
  assert.equal(ringCentral.environmentType, "cloud_phone");
  assert.equal(ringCentral.serviceType, "cloud_business_phone");
  assert.equal(ringCentral.networkFamily, "hosted_voip");
  assert.match(ringCentral.version, /^\d{4}-\d{2}-\d{2}\./);
  assert.match(ringCentral.lastReviewedAt, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(ringCentral.requiresOperatorReview, true);
  assert.equal(ringCentral.requiresLiveVerification, true);
  assert.equal(ringCentral.verificationStatus, "reference_reviewed_live_verification_required");
  for (const field of ["noAnswer", "busy", "unreachable", "fullForward", "deactivation"]) {
    assert.ok(ringCentral.routingMethods[field].length > 20, field);
  }
  assert.ok(ringCentral.setupChannels.includes("admin_portal"));
  assert.deepEqual(ringCentral.requiredTestScenarios, PHONE_VERIFICATION_SCENARIO_VALUES);
  assert.ok(ringCentral.internalNotes.length > 0);
  assert.ok(ringCentral.customerFacingInstructions.length > 0);
  assert.ok(ringCentral.rollback.length > 20);
});

test("verification scenarios include routing, customer-experience, notification, lead, disclosure, and rollback checks", () => {
  for (const scenario of [
    "no_answer",
    "busy",
    "unreachable",
    "human_transfer",
    "caller_id",
    "voicemail_conflict",
    "team_notification",
    "lead_creation",
    "recording_disclosure",
    "rollback"
  ]) {
    assert.ok(PHONE_VERIFICATION_SCENARIO_VALUES.includes(scenario), scenario);
  }
});

test("verification is not ready until every required evidence item passes", () => {
  const incomplete = summarizeVerification([{ scenario: "no_answer", status: "passed" }]);
  assert.equal(incomplete.ready, false);
  assert.ok(incomplete.missing.includes("lead_creation"));

  const complete = summarizeVerification(
    ["no_answer", "caller_id", "voicemail_conflict", "team_notification", "lead_creation", "rollback"].map(
      (scenario) => ({ scenario, status: "passed" })
    )
  );
  assert.equal(complete.ready, true);

  const mandatoryOutcomeMarkedNA = summarizeVerification(
    ["no_answer", "caller_id", "voicemail_conflict", "rollback"].map((scenario) => ({
      scenario,
      status: "passed"
    })).concat([
      { scenario: "team_notification", status: "not_applicable" },
      { scenario: "lead_creation", status: "passed" }
    ])
  );
  assert.equal(mandatoryOutcomeMarkedNA.ready, false);
  assert.ok(mandatoryOutcomeMarkedNA.missing.includes("team_notification"));
});

test("SMS carrier waiting never blocks voice launch", () => {
  const statuses = getActivationCapabilityStatuses({
    phoneSetupStatus: "verified",
    phoneDestinationReady: true,
    verifications: [
      { scenario: "team_notification", status: "passed" },
      { scenario: "lead_creation", status: "passed" }
    ],
    smsCapabilities: { a2p_10dlc_status: "pending", outbound: false }
  });
  assert.equal(statuses.aiCalls.label, "Ready");
  assert.equal(statuses.outboundSms.label, "Waiting on carrier");
  assert.equal(statuses.voiceLaunchBlocked, false);
  assert.equal(statuses.smsBlocksVoiceLaunch, false);
});

test("a stale verified flag cannot make calls ready after the exact destination is inactive", () => {
  const statuses = getActivationCapabilityStatuses({
    phoneSetupStatus: "verified",
    phoneDestinationReady: false,
    verifications: [
      { scenario: "team_notification", status: "passed" },
      { scenario: "lead_creation", status: "passed" }
    ]
  });
  assert.equal(statuses.aiCalls.label, "Destination needs attention");
  assert.equal(statuses.voiceLaunchBlocked, true);
});

test("migration separates phone routing evidence from communication endpoint activity", async () => {
  const sql = await readFile(
    path.join(root, "supabase", "migrations", "202607130002_phone_routing_setup_foundation.sql"),
    "utf8"
  );
  assert.match(sql, /create table public\.phone_routing_setups/i);
  assert.match(sql, /create table public\.phone_routing_verifications/i);
  assert.match(sql, /instruction_version text/i);
  assert.match(sql, /instruction_snapshot jsonb/i);
  assert.match(sql, /rollback_instructions text/i);
  assert.match(sql, /public\.can_access_location\(location_id\)/i);
  assert.match(sql, /array\['owner', 'admin', 'manager'\]::public\.organization_role\[\]/i);
  assert.match(sql, /Phone routing changes for a live location require CapriLinks support/i);
  assert.match(sql, /from public\.managed_activations activation[\s\S]*for update/i);
  assert.match(sql, /create trigger invalidate_phone_routing_on_endpoint_change/i);
  assert.match(sql, /delete from public\.phone_routing_verifications verification[\s\S]*setup\.destination_endpoint_id = old\.id/i);
  assert.match(sql, /when material_identity_changed then '\{\}'::jsonb else setup\.instruction_snapshot end/i);
  assert.match(sql, /when material_identity_changed then 'unknown' else setup\.forwarding_method end/i);
  assert.match(sql, /provider_name is distinct from excluded\.provider_name/i);
  assert.match(sql, /grant execute on function public\.save_phone_routing_setup_selection/i);
  assert.match(sql, /Passed or failed verification requires nonempty evidence/i);
  assert.match(sql, /Not-applicable verification requires a reason/i);
  assert.match(sql, /target\.destination_endpoint_id is not null/i);
  assert.match(sql, /target\.instruction_snapshot <> '\{\}'::jsonb/i);
  assert.match(sql, /endpoint\.status = 'active'/i);
  assert.doesNotMatch(sql, /status\s*=\s*endpoint\.status/i);
  assert.doesNotMatch(sql, /from public\.conversations/i);
});

test("activation UI exposes only the exact configured destination and locks live customer edits", async () => {
  const source = await readFile(path.join(root, "app", "(customer)", "activation", "page.tsx"), "utf8");
  assert.match(source, /item\.id === phoneRoutingSetup\.destination_endpoint_id/);
  assert.match(source, /item\.status === "active"/);
  assert.match(source, /disabled=\{!editable \|\| live\}/);
  assert.doesNotMatch(source, /phoneEndpoints\.find\(\(item\) => item\.status === "active"\) \?\?/);
});

test("admin activation readiness uses exact subscription, destination, and verification evidence", async () => {
  const [query, page] = await Promise.all([
    readFile(path.join(root, "lib", "admin", "queries.ts"), "utf8"),
    readFile(path.join(root, "app", "(admin)", "admin", "activations", "page.tsx"), "utf8")
  ]);
  const start = query.indexOf("export async function getAdminActivations");
  const end = query.indexOf("// ─── SUBSCRIPTIONS", start);
  const activationQuery = query.slice(start, end);
  assert.match(activationQuery, /targetPlan\.plan_code === targetSubscription\.plan_code/);
  assert.match(activationQuery, /targetPlan\.scope === targetSubscription\.scope/);
  assert.match(activationQuery, /subscription\.id === activation\.target_subscription_id/);
  assert.match(activationQuery, /setup\?\.destination_endpoint_id \? endpointById\.get/);
  assert.match(activationQuery, /REQUIRED_VERIFICATION_SCENARIOS/);
  assert.match(activationQuery, /readyToActivate/);
  assert.doesNotMatch(activationQuery, /conversationsResult|conversationCountByEndpoint|bestSubByOrg/);
  assert.match(page, /activations\.filter\(\(a\) => a\.readyToActivate\)/);
  assert.match(page, /a\.readyToActivate && a\.profileId/);
});

test("activation requires verified routing evidence but never makes A2P a voice gate", async () => {
  const sql = await readFile(
    path.join(root, "supabase", "migrations", "202607130003_activation_phone_evidence_guard.sql"),
    "utf8"
  );
  assert.match(sql, /phone_setup\.status <> 'verified'/i);
  assert.match(sql, /phone_setup\.destination_endpoint_id is null/i);
  assert.match(sql, /endpoint\.channel = 'phone'/i);
  assert.match(sql, /endpoint\.status = 'active'/i);
  assert.match(sql, /phone_setup\.instruction_snapshot = '\{\}'::jsonb/i);
  assert.match(sql, /phone_setup\.rollback_instructions/i);
  for (const scenario of [
    "no_answer",
    "caller_id",
    "voicemail_conflict",
    "team_notification",
    "lead_creation",
    "rollback"
  ]) {
    assert.match(sql, new RegExp(`'${scenario}'`));
  }
  assert.match(sql, /resolve_location_subscription/i);
  assert.match(sql, /subscription_id = excluded\.subscription_id/i);
  assert.match(sql, /verification\.evidence <> '\{\}'::jsonb/i);
  assert.match(sql, /verification\.status = 'not_applicable'/i);
  assert.match(sql, /required\.scenario not in \([\s\S]*'no_answer'[\s\S]*'lead_creation'[\s\S]*'rollback'/i);
  assert.match(sql, /resolution\.status in \('trialing', 'active', 'past_due'\)/i);
  assert.doesNotMatch(sql, /from public\.conversations/i);
  assert.doesNotMatch(sql, /a2p_10dlc_status/i);
});
