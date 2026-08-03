import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import { mapRevision } from "@/lib/profile";
import { planSlugFromCode } from "@/lib/package-identity";
import {
  getEffectiveVoiceCapabilities,
  MANDATORY_INTAKE_VOICE_CAPABILITIES
} from "@/lib/ai-voice/capabilities.mjs";
import {
  compileFallbackVoiceRuntimeConfig,
  compileVoiceRuntimeConfig,
  computeVoiceRuntimeFingerprint
} from "@/lib/ai-voice/config-compiler.mjs";
import { resolveVoiceModelPolicy } from "@/lib/ai-voice/model-policy.mjs";
import {
  resolveVoiceTransportCompatibility,
  VOICE_RUNTIME_CONFIG_VERSION
} from "@/lib/ai-voice/runtime-contract.mjs";
import type { VoiceRuntimeContract } from "@/lib/ai-voice/runtime-contract.mjs";
import { projectVoiceRuntimeToVapi } from "@/lib/ai-voice/vapi-projection.mjs";
import { AI_RECEPTIONIST_WORKER_ID } from "@/lib/workers/identity.mjs";

export function getVoiceRuntimeDependencies(environment = process.env) {
  const compatibility = resolveVoiceTransportCompatibility(environment);
  return {
    modelPolicy: resolveVoiceModelPolicy({ environment }),
    speech: {
      voice: compatibility.voice,
      transcriber: compatibility.transcriber
    },
    legacyTemplateVersion: compatibility.legacyTemplateVersion
  };
}

export type AssistantRequestParams = {
  providerKey: string;
  providerAccountReference: string;
  externalEventId: string;
  providerCallId: string;
  fromAddress: string;
  toAddress: string;
  payloadDigest: string;
  sanitizedPayload: Record<string, unknown>;
};

export type AssistantRequestOutcome =
  | { kind: "assistant"; body: { assistant: Record<string, unknown> } }
  | { kind: "unavailable"; reason: string }
  | { kind: "fallback"; reason: string };

// Handles one Vapi assistant-request: resolves tenant + entitlement (via the
// resolve_voice_assistant_request RPC, mirroring ingest_missed_call's
// tenant-resolution shape), fetches/compiles the transient assistant config,
// and always returns a typed outcome. Authorization/routing/configuration
// failures fail closed; only transient/internal failures may use the minimal
// fallback assistant. Nothing is thrown across the webhook boundary.
export async function handleVapiAssistantRequest(params: AssistantRequestParams): Promise<AssistantRequestOutcome> {
  const requestStartedAt = Date.now();
  let protectedBoundaryResolved = false;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("resolve_worker_voice_assistant_request", {
      provider_key: params.providerKey,
      provider_account_reference: params.providerAccountReference,
      external_event_id: params.externalEventId,
      provider_call_id: params.providerCallId,
      from_address: params.fromAddress,
      to_address: params.toAddress,
      payload_digest: params.payloadDigest,
      sanitized_payload: params.sanitizedPayload as unknown as Json
    });
    if (error) return { kind: "unavailable", reason: `rpc_error:${error.message}` };

    const resolution = data as {
      resolved: boolean;
      reason?: string;
      duplicate?: boolean;
      call_session_id?: string;
      organization_id?: string;
      location_id?: string;
      approved_revision_id?: string | null;
      subscription_plan_code?: string | null;
      subscription_status?: string | null;
      subscription_entitlements?: Record<string, unknown>;
      role_lab_run_id?: string | null;
    };
    if (!resolution.resolved) return { kind: "unavailable", reason: resolution.reason ?? "unresolved" };
    if (!resolution.organization_id || !resolution.location_id) return { kind: "unavailable", reason: "missing_tenant_context" };
    if (!resolution.approved_revision_id) return { kind: "unavailable", reason: "no_approved_profile" };
    if (!resolution.subscription_plan_code) return { kind: "unavailable", reason: "missing_plan_code" };
    const planCode = resolution.subscription_plan_code;
    const packageId = planSlugFromCode(planCode);
    if (packageId !== "standard" && packageId !== "pro") {
      return { kind: "unavailable", reason: "unsupported_package" };
    }

    const effectiveCapabilities = getEffectiveVoiceCapabilities({
      packageId,
      subscriptionStatus: resolution.subscription_status,
      entitlements: resolution.subscription_entitlements
    });
    if (!effectiveCapabilities.length) return { kind: "unavailable", reason: "no_voice_capabilities" };
    if (!MANDATORY_INTAKE_VOICE_CAPABILITIES.every((capability) => effectiveCapabilities.includes(capability))) {
      return { kind: "unavailable", reason: "mandatory_intake_capability_missing" };
    }
    protectedBoundaryResolved = true;

    const { data: revisionRow, error: revisionError } = await admin
      .from("business_ai_profile_revisions")
      .select("*")
      .eq("id", resolution.approved_revision_id)
      .single();
    if (revisionError || !revisionRow) return { kind: "fallback", reason: "profile_fetch_failed" };

    const { data: endpointRow } = await admin
      .from("communication_endpoints")
      .select("capabilities")
      .eq("channel", "phone")
      .eq("provider_key", params.providerKey)
      .eq("normalized_address", params.toAddress)
      .eq("status", "active")
      .maybeSingle();
    const endpointCapabilities = (endpointRow?.capabilities ?? {}) as Record<string, unknown>;
    const transferDestination = typeof endpointCapabilities.transfer_destination === "string"
      ? endpointCapabilities.transfer_destination
      : null;

    const revision = mapRevision(revisionRow as unknown as Record<string, unknown>);
    const runtimeDependencies = getVoiceRuntimeDependencies();
    const fingerprint = computeVoiceRuntimeFingerprint({
      profileRevisionId: resolution.approved_revision_id,
      packageId,
      subscriptionStatus: resolution.subscription_status,
      effectiveCapabilities,
      transferDestination,
      configVersion: VOICE_RUNTIME_CONFIG_VERSION,
      modelPolicyId: runtimeDependencies.modelPolicy.modelPolicyId,
      modelPolicyVersion: runtimeDependencies.modelPolicy.modelPolicyVersion,
      selectedProvider: runtimeDependencies.modelPolicy.selectedCandidate.provider,
      selectedModel: runtimeDependencies.modelPolicy.selectedCandidate.model,
      modelSelectionSource: runtimeDependencies.modelPolicy.selectionSource,
      providerOverrideSource: runtimeDependencies.modelPolicy.compatibilityEvidence.providerSource,
      modelOverrideSource: runtimeDependencies.modelPolicy.compatibilityEvidence.modelSource,
      legacyTemplateVersion: runtimeDependencies.legacyTemplateVersion
    });

    const { data: cached } = await admin
      .from("voice_assistant_configs")
      .select("compiled_config,fingerprint")
      .eq("location_id", resolution.location_id!)
      .maybeSingle();

    let runtimeConfig: VoiceRuntimeContract;
    if (cached && cached.fingerprint === fingerprint) {
      runtimeConfig = cached.compiled_config as unknown as VoiceRuntimeContract;
    } else {
      try {
        runtimeConfig = compileVoiceRuntimeConfig({
          revision,
          profileRevisionId: resolution.approved_revision_id,
          packageId,
          effectiveCapabilities,
          ...runtimeDependencies
        });
      } catch {
        return { kind: "unavailable", reason: "assistant_config_invalid" };
      }
      await admin
        .from("voice_assistant_configs")
        .upsert(
          {
            organization_id: resolution.organization_id!,
            location_id: resolution.location_id!,
            fingerprint,
            compiled_config: runtimeConfig as unknown as Json,
            compiled_at: new Date().toISOString()
          },
          { onConflict: "location_id" }
        );
    }

    const assistantProjection = projectVoiceRuntimeToVapi(runtimeConfig);

    if (resolution.call_session_id) {
      const voiceModel = runtimeDependencies.modelPolicy.selectedCandidate.model;
      await admin
        .from("call_sessions")
        .update({
          assistant_config_fingerprint: fingerprint,
          effective_capabilities: effectiveCapabilities,
          status: "in_progress",
          package_id: packageId,
          // Provider-backed Role Lab reporting still keys its synthetic
          // boundary evidence to the legacy resolver-assigned role_id. Keep
          // that compatibility value only for linked lab sessions; ordinary
          // Standard and Pro calls store the canonical Worker identity.
          ...(resolution.role_lab_run_id ? {} : { role_id: AI_RECEPTIONIST_WORKER_ID }),
          agent_id: "voice.dynamic.ai_receptionist",
          runtime_component: "voice.inbound_call",
          model: voiceModel,
          prompt_version: VOICE_RUNTIME_CONFIG_VERSION,
          owner_team: "voice_platform",
          deployment_version: process.env.VERCEL_GIT_COMMIT_SHA || process.env.DEPLOYMENT_VERSION || null,
          webhook_authenticated: true,
          assistant_request_latency_ms: Math.max(0, Date.now() - requestStartedAt)
        })
        .eq("id", resolution.call_session_id);
    }

    return { kind: "assistant", body: { assistant: assistantProjection } };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown_error";
    return protectedBoundaryResolved ? { kind: "fallback", reason } : { kind: "unavailable", reason };
  }
}

export function getFallbackAssistantConfig() {
  const dependencies = getVoiceRuntimeDependencies();
  const runtimeConfig = compileFallbackVoiceRuntimeConfig({ ...dependencies, packageId: "standard" });
  return { assistant: projectVoiceRuntimeToVapi(runtimeConfig) };
}

// Normalizes non-assistant Vapi events through the service-role database
// boundary. End-of-call reports persist this Worker's transcript/intake and
// conversation evidence. Lead and notification execution remain outside the
// Call Intake Specialist boundary.
export async function processVapiCallEvent(params: {
  providerKey: string;
  providerAccountReference: string;
  externalEventId: string;
  eventType: string;
  payloadDigest: string;
  sanitizedPayload: Record<string, unknown>;
  providerCallId?: string | null;
  transcript?: string | null;
  summary?: string | null;
  structuredData?: Record<string, unknown>;
  failureCategory?: "provider" | "application" | "model" | "tool" | "configuration" | null;
  failureSummary?: string | null;
}): Promise<void> {
  try {
    const admin = createAdminClient();
    if (params.providerCallId) {
      await admin.rpc("record_worker_voice_event", {
        provider_key: params.providerKey,
        provider_account_reference: params.providerAccountReference,
        external_event_id: params.externalEventId,
        provider_call_id: params.providerCallId,
        event_type: params.eventType,
        payload_digest: params.payloadDigest,
        sanitized_payload: params.sanitizedPayload as unknown as Json,
        transcript: params.transcript ?? undefined,
        summary: params.summary ?? undefined,
        structured_data: (params.structuredData ?? {}) as unknown as Json,
        failure_category: params.failureCategory ?? undefined,
        failure_summary: params.failureSummary ?? undefined
      });
      return;
    }
    await admin.from("provider_events").insert({
      provider_key: params.providerKey,
      provider_account_reference: params.providerAccountReference,
      external_event_id: params.externalEventId,
      event_category: "inbound",
      event_type: params.eventType,
      payload_digest: params.payloadDigest,
      payload: params.sanitizedPayload as unknown as Json,
      status: "pending"
    });
  } catch {
    // Never let call-event logging failures surface to the webhook caller.
  }
}
