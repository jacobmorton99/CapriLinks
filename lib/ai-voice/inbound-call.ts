import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import { mapRevision } from "@/lib/profile";
import {
  getEffectiveVoiceCapabilities,
  MANDATORY_INTAKE_VOICE_CAPABILITIES
} from "@/lib/ai-voice/capabilities.mjs";
import { compileVapiAssistantConfig, computeAssistantConfigFingerprint } from "@/lib/ai-voice/config-compiler.mjs";
import type { MasterTemplateConfig } from "@/lib/ai-voice/config-compiler.d.mts";

// Safe degradation for transient/internal failures after routing and
// authorization have succeeded. Routing, entitlement, and required-config
// failures must return "unavailable" instead; answering those calls with a
// generic live assistant would bypass the pilot boundary.
const FALLBACK_ASSISTANT_CONFIG = {
  name: "CapriLinks Voice — Fallback",
  firstMessage: "Hi, thanks for calling. We're having a brief technical issue on our end — can I get your name and the best number to reach you, so someone can call you back shortly?",
  model: {
    provider: "openai",
    model: "gpt-4.1-mini",
    messages: [
      {
        role: "system",
        content: "You are a minimal fallback front-desk assistant. You have no business-specific information available right now. Your only job is to apologize briefly, collect the caller's name, phone number, and a short description of why they're calling, confirm it back to them, and end the call politely. Never guess at business details, hours, pricing, or availability."
      }
    ]
  }
};

export function getMasterTemplateConfig(): MasterTemplateConfig {
  return {
    modelProvider: process.env.VAPI_MASTER_MODEL_PROVIDER || "openai",
    model: process.env.VAPI_MASTER_MODEL || "gpt-4.1-mini",
    voiceProvider: process.env.VAPI_MASTER_VOICE_PROVIDER || "vapi",
    voiceId: process.env.VAPI_MASTER_VOICE_ID || "elliot",
    transcriberProvider: process.env.VAPI_MASTER_TRANSCRIBER_PROVIDER || "deepgram",
    transcriberModel: process.env.VAPI_MASTER_TRANSCRIBER_MODEL || "nova-3",
    transcriberLanguage: process.env.VAPI_MASTER_TRANSCRIBER_LANGUAGE || "multi",
    // Defaults to Jacob's real saved master assistant ID as the version
    // marker (21b4da6e-5d42-46c6-996e-1f19c9ac0038, "CapriLinks Front Desk
    // – Master Template") — bump VAPI_MASTER_TEMPLATE_VERSION explicitly
    // whenever that template's behavior changes in the Vapi dashboard, so
    // cached configs invalidate.
    templateVersion: process.env.VAPI_MASTER_TEMPLATE_VERSION || "21b4da6e-5d42-46c6-996e-1f19c9ac0038-v1"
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
  let protectedBoundaryResolved = false;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("resolve_voice_assistant_request", {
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
    };
    if (!resolution.resolved) return { kind: "unavailable", reason: resolution.reason ?? "unresolved" };
    if (!resolution.organization_id || !resolution.location_id) return { kind: "unavailable", reason: "missing_tenant_context" };
    if (!resolution.approved_revision_id) return { kind: "unavailable", reason: "no_approved_profile" };
    if (!resolution.subscription_plan_code) return { kind: "unavailable", reason: "missing_plan_code" };
    const planCode = resolution.subscription_plan_code;

    const effectiveCapabilities = getEffectiveVoiceCapabilities({
      planCode,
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
    const masterTemplate = getMasterTemplateConfig();
    const fingerprint = computeAssistantConfigFingerprint({
      profileRevisionId: resolution.approved_revision_id,
      planCode,
      subscriptionStatus: resolution.subscription_status,
      effectiveCapabilities,
      transferDestination,
      templateVersion: masterTemplate.templateVersion
    });

    const { data: cached } = await admin
      .from("voice_assistant_configs")
      .select("compiled_config,fingerprint")
      .eq("location_id", resolution.location_id!)
      .maybeSingle();

    let compiledConfig: Record<string, unknown>;
    if (cached && cached.fingerprint === fingerprint) {
      compiledConfig = cached.compiled_config as Record<string, unknown>;
    } else {
      try {
        compiledConfig = compileVapiAssistantConfig({ revision, planCode, effectiveCapabilities, transferDestination, masterTemplate });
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
            compiled_config: compiledConfig as unknown as Json,
            compiled_at: new Date().toISOString()
          },
          { onConflict: "location_id" }
        );
    }

    if (resolution.call_session_id) {
      await admin
        .from("call_sessions")
        .update({ assistant_config_fingerprint: fingerprint, effective_capabilities: effectiveCapabilities, status: "in_progress" })
        .eq("id", resolution.call_session_id);
    }

    return { kind: "assistant", body: { assistant: compiledConfig } };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown_error";
    return protectedBoundaryResolved ? { kind: "fallback", reason } : { kind: "unavailable", reason };
  }
}

export function getFallbackAssistantConfig() {
  return { assistant: FALLBACK_ASSISTANT_CONFIG };
}

// Minimal handler for non-"assistant-request" Vapi server messages (e.g.
// end-of-call-report, status-update). Deliberately thin for this pilot
// slice — just captures the raw event for later inspection via the same
// provider_events ledger idempotency mechanism SMS/missed-call already use,
// rather than building out full conversation/lead/notification wiring yet.
// That's phased in once the inbound assistant-request path is stable and
// verified against real call traffic (see the 2026-07-10 architecture
// review, section 12).
export async function processVapiCallEvent(params: {
  providerKey: string;
  providerAccountReference: string;
  externalEventId: string;
  eventType: string;
  payloadDigest: string;
  sanitizedPayload: Record<string, unknown>;
}): Promise<void> {
  try {
    const admin = createAdminClient();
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
