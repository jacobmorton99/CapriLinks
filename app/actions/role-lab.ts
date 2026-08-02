"use server";

import { revalidatePath } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import { canEditProfile, getCurrentWorkspace } from "@/lib/workspace";
import { getStandardCallIntakeContext } from "@/lib/workers/context";
import { CALL_INTAKE_ROLE_ID, getWorkerDefinition } from "@/lib/workers/registry";
import { CALL_INTAKE_SCENARIOS, evaluateCallIntakeScenario, type CallIntakeScenario } from "@/lib/workers/call-intake-lab.mjs";
import { compileVoiceRuntimeConfig } from "@/lib/ai-voice/config-compiler.mjs";
import { mapRevision } from "@/lib/profile";
import { getVoiceRuntimeDependencies } from "@/lib/ai-voice/inbound-call";
import { getEffectiveVoiceCapabilities } from "@/lib/ai-voice/capabilities.mjs";
import { projectVoiceRuntimeToVapi } from "@/lib/ai-voice/vapi-projection.mjs";
import { planSlugFromCode } from "@/lib/package-identity";

export type RoleLabActionState = { message: string; error: boolean; runId?: string };

async function requireRoleLabAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Authentication required.");
  const { data: allowed, error } = await supabase.rpc("has_admin_capability", {
    required_capability: "role_lab_manage"
  });
  if (error || !allowed) throw new Error("Role Lab management access is required.");
  return user;
}

function providerConfigured() {
  return process.env.VAPI_VOICE_PILOT_ENABLED === "true"
    && Boolean(process.env.VAPI_WEBHOOK_SECRET)
    && Boolean(process.env.VAPI_ACCOUNT_REFERENCE);
}

async function createProviderBackedRun(input: {
  organizationId: string;
  locationId: string;
  profileRevisionId: string;
  createdBy: string;
}) {
  const admin = createAdminClient();
  const worker = getWorkerDefinition(CALL_INTAKE_ROLE_ID)!;
  const now = new Date().toISOString();
  const { data: expiredRuns, error: expirationError } = await admin.from("role_lab_runs")
    .update({ status: "expired", completed_at: now })
    .eq("location_id", input.locationId)
    .eq("role_id", CALL_INTAKE_ROLE_ID)
    .eq("mode", "provider_backed")
    .eq("status", "awaiting_provider_event")
    .lt("expires_at", now)
    .select("id");
  if (expirationError) throw expirationError;
  if (expiredRuns?.length) {
    const { error: expiredEventError } = await admin.from("role_lab_events").insert(
      expiredRuns.map((run) => ({
        run_id: run.id,
        sequence_number: 2,
        event_type: "test.expired",
        status: "blocked",
        title: "Live-test window expired",
        detail: "No matching provider call arrived during the 30-minute test window.",
        evidence: { expired_at: now }
      }))
    );
    if (expiredEventError) throw expiredEventError;
  }
  const { data: existing } = await admin.from("role_lab_runs")
    .select("id")
    .eq("location_id", input.locationId)
    .eq("role_id", CALL_INTAKE_ROLE_ID)
    .eq("mode", "provider_backed")
    .eq("status", "awaiting_provider_event")
    .maybeSingle();
  if (existing) return { runId: existing.id, existing: true };

  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const { data: run, error } = await admin.from("role_lab_runs").insert({
    organization_id: input.organizationId,
    location_id: input.locationId,
    profile_revision_id: input.profileRevisionId,
    package_id: worker.packageId,
    role_id: worker.roleId,
    agent_id: worker.agentId,
    runtime_component: worker.runtimeComponent,
    model: getVoiceRuntimeDependencies().modelPolicy.selectedCandidate.model,
    prompt_version: worker.promptVersion,
    owner_team: worker.defaultOwnerTeam,
    deployment_version: process.env.VERCEL_GIT_COMMIT_SHA || process.env.DEPLOYMENT_VERSION || null,
    mode: "provider_backed",
    scenario: "real_missed_call",
    status: "awaiting_provider_event",
    expected_result: {
      original_number_missed_call: true,
      active_profile_revision: input.profileRevisionId,
      transcript_persisted: true,
      standard_boundary_preserved: true
    },
    actual_result: {},
    provider_status: { configured: providerConfigured(), waiting_for_real_call: true },
    entitlement_evidence: { package_id: "standard", exact_location_checked: true },
    created_by: input.createdBy,
    expires_at: expiresAt
  }).select("id").single();
  if (error) throw error;
  const { error: eventError } = await admin.from("role_lab_events").insert({
    run_id: run.id,
    sequence_number: 1,
    event_type: "test.awaiting_provider_event",
    status: "info",
    title: "Waiting for a real missed call",
    detail: "Call the business's original number and allow the reviewed no-answer route to forward naturally.",
    evidence: { expires_at: expiresAt }
  });
  if (eventError) throw eventError;
  return { runId: run.id, existing: false };
}

export async function runRoleLabScenarioAction(
  _previous: RoleLabActionState,
  formData: FormData
): Promise<RoleLabActionState> {
  try {
    const user = await requireRoleLabAdmin();
    const locationId = String(formData.get("location_id") ?? "");
    const scenario = String(formData.get("scenario") ?? "") as CallIntakeScenario;
    if (!locationId) return { message: "Select a location.", error: true };
    if (!CALL_INTAKE_SCENARIOS.some((item) => item.id === scenario)) {
      return { message: "Select a supported scenario.", error: true };
    }
    const admin = createAdminClient();
    const context = await getStandardCallIntakeContext(admin, locationId);
    if (!context) return { message: "Location not found.", error: true };
    if (scenario === "real_missed_call") {
      if (!providerConfigured()) return { message: "Vapi configuration is incomplete; this remains an external verification gate.", error: true };
      if (!context.readiness.standardEntitled || !context.readiness.profileActive || !context.readiness.routingVerified || !context.revisionRow) {
        return { message: "This location is not ready for a provider-backed missed-call test.", error: true };
      }
      const result = await createProviderBackedRun({
        organizationId: context.organizationId,
        locationId: context.locationId,
        profileRevisionId: context.revisionRow.id,
        createdBy: user.id
      });
      revalidatePath("/admin/role-lab");
      return { message: result.existing ? "An active provider-backed test is already waiting." : "Provider-backed test armed for 30 minutes.", error: false, runId: result.runId };
    }

    let assistantConfig: Record<string, unknown> | null = null;
    if (context.revisionRow && context.planCode) {
      const revision = mapRevision(context.revisionRow as unknown as Record<string, unknown>);
      const packageId = planSlugFromCode(context.planCode);
      if (packageId === "standard" || packageId === "pro") {
        const effectiveCapabilities = scenario === "standard_entitlement_boundary"
          ? ["answer_call", "take_message", "capture_lead", "notify_team", "answer_faq", "human_handoff", "scheduling"]
          : getEffectiveVoiceCapabilities({
              packageId,
              subscriptionStatus: context.subscription?.status,
              entitlements: context.subscription?.entitlements as Record<string, unknown> | null
            });
        try {
          const runtimeConfig = compileVoiceRuntimeConfig({
            revision,
            profileRevisionId: context.revisionRow.id,
            packageId,
            effectiveCapabilities,
            ...getVoiceRuntimeDependencies()
          });
          assistantConfig = projectVoiceRuntimeToVapi(runtimeConfig);
        } catch {
          assistantConfig = null;
        }
      }
    }
    const outcome = evaluateCallIntakeScenario({ scenario, readiness: context.readiness, assistantConfig });
    const worker = getWorkerDefinition(CALL_INTAKE_ROLE_ID)!;
    const { data: run, error: runError } = await admin.from("role_lab_runs").insert({
      organization_id: context.organizationId,
      location_id: context.locationId,
      profile_revision_id: context.revisionRow?.id ?? null,
      package_id: worker.packageId,
      role_id: worker.roleId,
      agent_id: worker.agentId,
      runtime_component: worker.runtimeComponent,
      model: getVoiceRuntimeDependencies().modelPolicy.selectedCandidate.model,
      prompt_version: worker.promptVersion,
      owner_team: worker.defaultOwnerTeam,
      deployment_version: process.env.VERCEL_GIT_COMMIT_SHA || process.env.DEPLOYMENT_VERSION || null,
      mode: "synthetic",
      scenario,
      status: outcome.passed ? "passed" : "failed",
      expected_result: outcome.expected as Json,
      actual_result: outcome.actual as Json,
      entitlement_evidence: {
        exact_location_checked: true,
        plan_code: context.planCode,
        standard_entitled: context.readiness.standardEntitled,
        service_id: context.service?.id ?? null
      },
      provider_status: { provider_call_made: false, configured: providerConfigured() },
      failure_category: outcome.passed ? null : "configuration",
      failure_summary: outcome.passed ? null : "One or more safe-runtime preconditions failed.",
      created_by: user.id,
      started_at: new Date().toISOString(),
      completed_at: new Date().toISOString()
    }).select("id").single();
    if (runError) throw runError;
    const { error: eventError } = await admin.from("role_lab_events").insert(
      outcome.events.map((event, index) => ({
        run_id: run.id,
        sequence_number: index + 1,
        event_type: event.eventType,
        status: event.status,
        title: event.title,
        detail: event.detail,
        evidence: (event.evidence ?? {}) as Json
      }))
    );
    if (eventError) throw eventError;
    await admin.from("audit_logs").insert({
      organization_id: context.organizationId,
      location_id: context.locationId,
      actor_user_id: user.id,
      action: "role_lab.call_intake_scenario_run",
      entity_type: "role_lab_run",
      entity_id: run.id,
      metadata: { scenario, passed: outcome.passed }
    });
    revalidatePath("/admin/role-lab");
    return { message: outcome.passed ? "Scenario passed." : "Scenario failed. Inspect the evidence timeline.", error: !outcome.passed, runId: run.id };
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Role Lab run failed.", error: true };
  }
}

export async function beginCustomerCallIntakeTestAction(
  _previous: RoleLabActionState,
  _formData: FormData
): Promise<RoleLabActionState> {
  try {
    const workspace = await getCurrentWorkspace();
    if (!canEditProfile(workspace.current.role)) return { message: "An owner, admin, or manager must start this test.", error: true };
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { message: "Authentication required.", error: true };
    const admin = createAdminClient();
    const context = await getStandardCallIntakeContext(admin, workspace.current.locationId);
    if (!context || !context.readiness.standardEntitled) return { message: "Call Intake Specialist is not included for this location.", error: true };
    if (!providerConfigured()) return { message: "CapriLinks is still completing the provider connection for this test.", error: true };
    if (!context.readiness.profileActive || !context.readiness.routingVerified || !context.revisionRow) {
      return { message: "Finish the approved profile and missed-call routing checks before starting a live test.", error: true };
    }
    const result = await createProviderBackedRun({
      organizationId: context.organizationId,
      locationId: context.locationId,
      profileRevisionId: context.revisionRow.id,
      createdBy: user.id
    });
    revalidatePath("/my-ai-workers");
    revalidatePath("/my-ai-workers/call-intake-specialist");
    return { message: result.existing ? "Your current test is still waiting for the call." : "Test ready. Call your normal business number within 30 minutes and let it ring through the missed-call route.", error: false, runId: result.runId };
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Could not start the test.", error: true };
  }
}

export async function cancelRoleLabRunAction(formData: FormData) {
  const user = await requireRoleLabAdmin();
  const runId = String(formData.get("run_id") ?? "");
  if (!runId) return;
  const admin = createAdminClient();
  const { data: run, error } = await admin.from("role_lab_runs")
    .update({ status: "cancelled", completed_at: new Date().toISOString() })
    .eq("id", runId)
    .in("status", ["created", "awaiting_provider_event", "running"])
    .select("organization_id,location_id")
    .maybeSingle();
  if (error) throw error;
  if (run) await admin.from("audit_logs").insert({
    organization_id: run.organization_id,
    location_id: run.location_id,
    actor_user_id: user.id,
    action: "role_lab.run_cancelled",
    entity_type: "role_lab_run",
    entity_id: runId
  });
  revalidatePath("/admin/role-lab");
}

export async function reviewRoleLabRunAction(formData: FormData) {
  const user = await requireRoleLabAdmin();
  const runId = String(formData.get("run_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 2000);
  if (!runId || !["accepted", "rejected"].includes(decision)) return;
  const admin = createAdminClient();
  const { data: run, error } = await admin.from("role_lab_runs")
    .update({ reviewed_by: user.id, reviewer_decision: decision, reviewer_notes: notes || null })
    .eq("id", runId)
    .in("status", ["passed", "failed"])
    .select("organization_id,location_id")
    .maybeSingle();
  if (error) throw error;
  if (run) {
    const { data: lastEvent } = await admin.from("role_lab_events")
      .select("sequence_number")
      .eq("run_id", runId)
      .order("sequence_number", { ascending: false })
      .limit(1)
      .maybeSingle();
    await admin.from("role_lab_events").insert({
      run_id: runId,
      sequence_number: (lastEvent?.sequence_number ?? 0) + 1,
      event_type: "review.decision",
      status: decision === "accepted" ? "passed" : "blocked",
      title: decision === "accepted" ? "Evidence accepted" : "Evidence rejected",
      detail: notes || "No reviewer notes supplied.",
      evidence: { reviewer_id: user.id, decision }
    });
    await admin.from("audit_logs").insert({
      organization_id: run.organization_id,
      location_id: run.location_id,
      actor_user_id: user.id,
      action: "role_lab.run_reviewed",
      entity_type: "role_lab_run",
      entity_id: runId,
      metadata: { decision, notes: notes || null }
    });
  }
  revalidatePath("/admin/role-lab");
}

export async function replayRoleLabRunAction(formData: FormData): Promise<void> {
  await requireRoleLabAdmin();
  const runId = String(formData.get("run_id") ?? "");
  if (!runId) return;
  const admin = createAdminClient();
  const { data: run, error } = await admin.from("role_lab_runs")
    .select("location_id,scenario,mode,status")
    .eq("id", runId)
    .maybeSingle();
  if (error) throw error;
  if (!run || run.mode !== "synthetic" || !["passed", "failed", "cancelled", "expired"].includes(run.status)) return;
  const replay = new FormData();
  replay.set("location_id", run.location_id);
  replay.set("scenario", run.scenario);
  await runRoleLabScenarioAction({ message: "", error: false }, replay);
}
