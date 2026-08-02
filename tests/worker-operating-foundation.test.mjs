import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { compileVoiceRuntimeConfig } from "../lib/ai-voice/config-compiler.mjs";
import { resolveVoiceModelPolicy } from "../lib/ai-voice/model-policy.mjs";
import { resolveVoiceTransportCompatibility } from "../lib/ai-voice/runtime-contract.mjs";
import { projectVoiceRuntimeToVapi } from "../lib/ai-voice/vapi-projection.mjs";
import { classifyVapiCallFailure, extractCallEventFields } from "../lib/ai-voice/parse-webhook.mjs";
import { evaluateCallIntakeScenario } from "../lib/workers/call-intake-lab.mjs";

const root = process.cwd();
const readSource = (...parts) => readFile(path.join(root, ...parts), "utf8");

const revision = {
  businessIdentity: { businessName: "North Star Plumbing" },
  hours: [], services: [], serviceAreas: [], faqs: [], policies: [],
  communicationRules: [], escalationRules: [], leadQualificationRules: []
};
const compatibility = resolveVoiceTransportCompatibility({
  VAPI_MASTER_VOICE_ID: "test",
  VAPI_MASTER_TRANSCRIBER_LANGUAGE: "en",
  VAPI_MASTER_TEMPLATE_VERSION: "test-v1"
});

test("Call Intake Role Lab proves injected Pro capabilities cannot escape Standard", () => {
  const runtimeConfig = compileVoiceRuntimeConfig({
    revision,
    packageId: "standard",
    effectiveCapabilities: ["answer_call", "take_message", "capture_lead", "notify_team", "answer_faq", "human_handoff", "scheduling"],
    modelPolicy: resolveVoiceModelPolicy({ environment: {} }),
    speech: { voice: compatibility.voice, transcriber: compatibility.transcriber },
    legacyTemplateVersion: compatibility.legacyTemplateVersion
  });
  const assistantConfig = projectVoiceRuntimeToVapi(runtimeConfig);
  const result = evaluateCallIntakeScenario({
    scenario: "standard_entitlement_boundary",
    readiness: { tenantResolved: true, standardEntitled: true, profileActive: true, routingVerified: true },
    assistantConfig
  });
  assert.equal(result.passed, true);
  assert.equal(result.actual.toolCount, 0);
  assert.equal(result.actual.explicitBoundary, true);
});

test("Vapi end-of-call report fields normalize from the official message shape", () => {
  const fields = extractCallEventFields({ message: {
    type: "end-of-call-report",
    endedReason: "hangup",
    call: { id: "call-123", analysis: { summary: "Needs a plumbing callback", structuredData: { caller_name: "Avery" } } },
    artifact: { transcript: "AI: How can I help? User: My sink is leaking." }
  } });
  assert.deepEqual(fields, {
    callId: "call-123",
    transcript: "AI: How can I help? User: My sink is leaking.",
    summary: "Needs a plumbing callback",
    structuredData: { caller_name: "Avery" },
    endedReason: "hangup"
  });
});

test("Vapi failures use the locked Worker failure taxonomy", () => {
  assert.equal(classifyVapiCallFailure("telephony-provider-error"), "provider");
  assert.equal(classifyVapiCallFailure("model-timeout"), "model");
  assert.equal(classifyVapiCallFailure("assistant-not-found"), "configuration");
  assert.equal(classifyVapiCallFailure("customer-ended-call"), null);
});

test("one centralized registry owns package Worker presentation and only the current Worker is active work", async () => {
  const [registry, siteData] = await Promise.all([
    readSource("lib", "workers", "registry.ts"),
    readSource("lib", "site-data.ts")
  ]);
  assert.match(registry, /CALL_INTAKE_ROLE_ID = "standard\.call_intake_specialist"/);
  assert.match(registry, /currentStatus: "ready_for_testing"/);
  assert.match(registry, /standard\.customer_response_specialist[\s\S]*?currentStatus: "not_started"/);
  assert.match(registry, /standard\.lead_coordinator[\s\S]*?currentStatus: "not_started"/);
  assert.match(registry, /prohibitedCapabilities: STANDARD_PROHIBITIONS/);
  assert.match(siteData, /getWorkerDefinitionsForPackage\("standard"\)/);
  assert.match(siteData, /getWorkerDefinitionsForPackage\("pro"\)/);
  assert.match(siteData, /getWorkerDefinitionsForPackage\("pro_plus"\)/);
});

test("trace context and incident ownership are persisted across run, call, intake, and reliability records", async () => {
  const migration = await readSource("supabase", "migrations", "202607130010_worker_operating_foundation.sql");
  for (const field of ["package_id", "role_id", "agent_id", "runtime_component", "model", "prompt_version", "tool_name", "correlation_id", "owner_team", "deployment_version"]) {
    assert.match(migration, new RegExp(`\\b${field}\\b`), `missing trace field ${field}`);
  }
  for (const category of ["provider", "application", "model", "tool", "configuration", "entitlement", "data", "human_setup", "expected_external_block"]) {
    assert.match(migration, new RegExp(`'${category}'`));
  }
  assert.match(migration, /alter table public\.reliability_events/);
  assert.match(migration, /references public\.role_lab_runs/);
});

test("Standard resolver is tenant-safe, exact-location scoped, and cannot authorize Pro plan codes", async () => {
  const migration = await readSource("supabase", "migrations", "202607130010_worker_operating_foundation.sql");
  assert.match(migration, /candidate\.normalized_address = normalized_to/);
  assert.match(migration, /candidate\.provider_account_reference = resolve_standard_call_intake_request\.provider_account_reference/);
  assert.match(migration, /resolve_location_subscription\([\s\S]*?'communication_hub'/);
  assert.match(migration, /target_subscription\.plan_code not in \('communication_hub_monthly', 'communication_hub_annual'\)/);
  assert.match(migration, /service\.subscription_id = target_subscription\.subscription_id/);
  assert.match(migration, /service\.profile_revision_id = activation\.active_profile_revision_id/);
});

test("end-of-call normalization persists intake and conversation evidence without doing later Workers' jobs", async () => {
  const migration = await readSource("supabase", "migrations", "202607130010_worker_operating_foundation.sql");
  const functionBody = migration.slice(migration.indexOf("create or replace function public.record_worker_voice_event"));
  assert.match(functionBody, /insert into public\.call_intake_records/);
  assert.match(functionBody, /insert into public\.conversations/);
  assert.match(functionBody, /insert into public\.messages/);
  assert.doesNotMatch(functionBody, /insert into public\.leads/);
  assert.doesNotMatch(functionBody, /insert into public\.notifications/);
});

test("provider-backed tests derive tenant context server-side and never claim synthetic proof is live", async () => {
  const [action, query] = await Promise.all([
    readSource("app", "actions", "role-lab.ts"),
    readSource("lib", "workers", "queries.ts")
  ]);
  assert.match(action, /const workspace = await getCurrentWorkspace\(\)/);
  assert.match(action, /getStandardCallIntakeContext\(admin, workspace\.current\.locationId\)/);
  assert.match(action, /mode: "provider_backed"/);
  assert.match(action, /status: "awaiting_provider_event"/);
  assert.match(action, /expires_at: expiresAt/);
  assert.match(query, /\.eq\("organization_id", workspace\.current\.organizationId\)/);
  assert.match(query, /\.eq\("location_id", workspace\.current\.locationId\)/);
});

test("admin and customer Worker surfaces use progressive disclosure and the locked five-section Worker page", async () => {
  const [permissions, adminPage, customerPage, shell] = await Promise.all([
    readSource("lib", "auth", "admin-permissions.ts"),
    readSource("app", "(admin)", "admin", "role-lab", "page.tsx"),
    readSource("app", "(customer)", "(product)", "my-ai-workers", "call-intake-specialist", "page.tsx"),
    readSource("components", "customer-shell.tsx")
  ]);
  assert.match(permissions, /\["\/admin\/role-lab", "role_lab_manage"\]/);
  assert.match(adminPage, /Advanced trace and entitlement detail/);
  assert.match(adminPage, /Accept evidence/);
  assert.match(adminPage, /assistant_request_latency_ms/);
  for (const section of ["1. What this Worker does", "2. Status", "3. Teach This Worker", "4. Recent Work", "5. Test Worker"]) {
    assert.match(customerPage, new RegExp(section.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(shell, /label: "My AI Workers"/);
});
