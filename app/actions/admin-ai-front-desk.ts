"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { answerQuestionSafely, type AnswerEngineResult } from "@/lib/ai-front-desk/answer-engine";

export type AdminAiFrontDeskActionState = { message: string; error: boolean };
export const adminAiFrontDeskActionInitialState: AdminAiFrontDeskActionState = { message: "", error: false };

export type AiFrontDeskTestActionState = {
  message: string;
  error: boolean;
  result: AnswerEngineResult | null;
};
export const aiFrontDeskTestActionInitialState: AiFrontDeskTestActionState = { message: "", error: false, result: null };

// Admin-triggered refresh for a specific location. The RPC itself re-checks
// platform role (or organization change_settings) — this action never
// trusts the admin page's capability gate alone.
export async function adminRefreshKnowledgeSourcesAction(
  _previousState: AdminAiFrontDeskActionState,
  formData: FormData
): Promise<AdminAiFrontDeskActionState> {
  const locationId = String(formData.get("location_id") ?? "");
  if (!locationId) return { message: "Location is required.", error: true };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("generate_ai_knowledge_sources", {
    target_location_id: locationId
  });
  if (error) return { message: error.message, error: true };

  const result = data as { status?: string } | null;
  if (result?.status === "no_approved_revision") {
    return { message: "This location has no approved Business AI Profile revision yet.", error: true };
  }

  revalidatePath("/admin/ai-front-desk");
  return { message: "Knowledge sources refreshed.", error: false };
}

// Admin test harness: runs a sample question through the safe answer engine
// (noop provider, source-grounded, never external) for an arbitrary location.
// Re-checks ai_front_desk_manage via the session client before touching the
// admin/service-role client — the page's own capability gate is not trusted
// alone. Every run is audited (mirrors the audit_logs pattern used by every
// other admin mutation in this codebase).
export async function runAiFrontDeskTestAction(
  _previousState: AiFrontDeskTestActionState,
  formData: FormData
): Promise<AiFrontDeskTestActionState> {
  const locationId = String(formData.get("location_id") ?? "");
  const question = String(formData.get("question") ?? "").trim();
  if (!locationId) return { message: "Select a location.", error: true, result: null };
  if (!question) return { message: "Enter a sample question.", error: true, result: null };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { message: "Authentication required.", error: true, result: null };

  const { data: allowed, error: capabilityError } = await supabase.rpc("has_admin_capability", {
    required_capability: "ai_front_desk_manage"
  });
  if (capabilityError || !allowed) {
    return { message: "AI Front Desk management access is required.", error: true, result: null };
  }

  const admin = createAdminClient();
  const { data: location, error: locationError } = await admin
    .from("locations")
    .select("id,organization_id")
    .eq("id", locationId)
    .maybeSingle();
  if (locationError) return { message: locationError.message, error: true, result: null };
  if (!location) return { message: "Location not found.", error: true, result: null };

  let result: AnswerEngineResult;
  try {
    result = await answerQuestionSafely(admin, {
      organizationId: location.organization_id,
      locationId: location.id,
      question
    });
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Test run failed.", error: true, result: null };
  }

  try {
    await admin.from("audit_logs").insert({
      organization_id: location.organization_id,
      location_id: location.id,
      actor_user_id: user.id,
      action: "ai_front_desk.test_run",
      entity_type: "location",
      entity_id: location.id,
      metadata: {
        question: result.question,
        matched_source_type: result.matchedSourceType,
        confidence: result.confidence,
        escalate: result.escalate,
        escalation_reasons: result.escalationReasons,
        fallback_category: result.fallbackCategory,
        sources_used: result.sourcesUsed,
        provider_name: result.providerName
      }
    });
  } catch {
    // Audit failure must never hide a completed test result from the admin.
  }

  return { message: "Test run complete.", error: false, result };
}
