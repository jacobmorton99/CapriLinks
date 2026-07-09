import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";
import { answerQuestionSafely } from "./answer-engine";
import { getSmsOutboundMode, parseSmsTestAllowlist } from "@/lib/communications/outbound-policy.mjs";

export type InboundAnswerReason =
  | "sent"
  | "consent_keyword"
  | "not_entitled"
  | "no_approved_profile"
  | "escalated"
  | "fallback"
  | "answer_engine_error"
  | "queue_failed";

export type InboundAnswerOutcome = { handled: boolean; reason: InboundAnswerReason };

async function logAiDecision(
  supabase: SupabaseClient<Database>,
  params: {
    organizationId: string;
    locationId: string;
    conversationId: string;
    outcome: InboundAnswerOutcome;
    confidence?: number;
    escalate?: boolean;
    escalationReasons?: string[];
    fallbackCategory?: string | null;
    providerName?: string;
    error?: string;
  }
): Promise<void> {
  try {
    await supabase.from("audit_logs").insert({
      organization_id: params.organizationId,
      location_id: params.locationId,
      actor_user_id: null,
      action: "ai_front_desk.inbound_decision",
      entity_type: "conversation",
      entity_id: params.conversationId,
      metadata: {
        handled: params.outcome.handled,
        reason: params.outcome.reason,
        confidence: params.confidence ?? null,
        escalate: params.escalate ?? null,
        escalation_reasons: params.escalationReasons ?? null,
        fallback_category: params.fallbackCategory ?? null,
        provider_name: params.providerName ?? null,
        error: params.error ?? null
      }
    });
  } catch {
    // Audit failure must never hide/break the inbound SMS flow it's logging.
  }
}

// Routes an inbound SMS to the AI Front Desk answer engine for Pro-tier
// locations only, and only when it's safe to. Every branch is deliberately
// conservative: STOP/START bypasses this entirely before it's ever called,
// Standard-tier locations never reach the answer engine (entitlement check
// happens first and returns early), and anything the engine itself flags as
// low-confidence, unsupported, or needing a human results in no AI reply —
// the existing Standard-style notification/human-handling path is what
// takes over in every one of those cases, unchanged. Never throws — every
// failure here must leave normal inbound SMS processing intact.
export async function maybeAnswerInboundSmsWithAi(
  supabase: SupabaseClient<Database>,
  params: {
    conversationId: string;
    organizationId: string;
    locationId: string;
    messageBody: string;
    isConsentKeyword: boolean;
  }
): Promise<InboundAnswerOutcome> {
  // STOP/START/compliance keywords never reach the AI — checked before
  // anything else, including the entitlement lookup.
  if (params.isConsentKeyword) {
    return { handled: false, reason: "consent_keyword" };
  }

  const { data: eligible, error: entitlementError } = await supabase.rpc("check_entitlement", {
    p_org_id: params.organizationId,
    p_package: "ai_front_desk",
    p_location_id: params.locationId
  });
  if (entitlementError || eligible !== true) {
    // Standard-tier (or any non-entitled) location: the answer engine is
    // never invoked. This is the enforcement point for "Standard does not
    // call the answer engine."
    return { handled: false, reason: "not_entitled" };
  }

  let result: Awaited<ReturnType<typeof answerQuestionSafely>>;
  try {
    result = await answerQuestionSafely(supabase, {
      organizationId: params.organizationId,
      locationId: params.locationId,
      question: params.messageBody
    });
  } catch (error) {
    const outcome: InboundAnswerOutcome = { handled: false, reason: "answer_engine_error" };
    await logAiDecision(supabase, {
      organizationId: params.organizationId,
      locationId: params.locationId,
      conversationId: params.conversationId,
      outcome,
      error: error instanceof Error ? error.message : "Answer engine failed"
    });
    return outcome;
  }

  const safeToSend = !result.fallbackCategory && !result.escalate;

  if (!safeToSend) {
    const outcome: InboundAnswerOutcome = { handled: false, reason: result.escalate ? "escalated" : "fallback" };
    await logAiDecision(supabase, {
      organizationId: params.organizationId,
      locationId: params.locationId,
      conversationId: params.conversationId,
      outcome,
      confidence: result.confidence,
      escalate: result.escalate,
      escalationReasons: result.escalationReasons,
      fallbackCategory: result.fallbackCategory,
      providerName: result.providerName
    });
    return outcome;
  }

  const { data: profile } = await supabase
    .from("business_ai_profiles")
    .select("id,approved_revision_id")
    .eq("location_id", params.locationId)
    .maybeSingle();

  if (!profile?.approved_revision_id) {
    const noProfileOutcome: InboundAnswerOutcome = { handled: false, reason: "no_approved_profile" };
    await logAiDecision(supabase, {
      organizationId: params.organizationId,
      locationId: params.locationId,
      conversationId: params.conversationId,
      outcome: noProfileOutcome,
      confidence: result.confidence,
      providerName: result.providerName
    });
    return noProfileOutcome;
  }

  try {
    await supabase.rpc("queue_ai_sms_reply", {
      target_conversation_id: params.conversationId,
      message_body: result.answer,
      business_ai_profile_id: profile.id,
      profile_revision_id: profile.approved_revision_id,
      confidence: result.confidence,
      provider_name: result.providerName,
      outbound_mode: getSmsOutboundMode(),
      allowed_recipients: parseSmsTestAllowlist()
    });
  } catch (error) {
    const failedOutcome: InboundAnswerOutcome = { handled: false, reason: "queue_failed" };
    await logAiDecision(supabase, {
      organizationId: params.organizationId,
      locationId: params.locationId,
      conversationId: params.conversationId,
      outcome: failedOutcome,
      confidence: result.confidence,
      providerName: result.providerName,
      error: error instanceof Error ? error.message : "Failed to queue AI reply"
    });
    return failedOutcome;
  }

  const sentOutcome: InboundAnswerOutcome = { handled: true, reason: "sent" };
  await logAiDecision(supabase, {
    organizationId: params.organizationId,
    locationId: params.locationId,
    conversationId: params.conversationId,
    outcome: sentOutcome,
    confidence: result.confidence,
    escalate: result.escalate,
    providerName: result.providerName
  });
  return sentOutcome;
}
