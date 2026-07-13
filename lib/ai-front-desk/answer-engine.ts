import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";
import { getAiFrontDeskProvider } from "./providers/registry";
import { computeDisplayHealth, resolveEffectiveSources } from "./knowledge-policy.mjs";
import type { AiKnowledgeHealth, AiKnowledgeSourceType } from "./knowledge-policy.mjs";
import { classifyQuestionSourceType, evaluateQuestion } from "./answer-engine-policy.mjs";
import type { EscalationReason, FallbackCategory } from "./answer-engine-policy.mjs";

export type AnswerEngineSourceUsed = {
  sourceType: AiKnowledgeSourceType;
  title: string;
  health: AiKnowledgeHealth;
};

export type AnswerEngineResult = {
  question: string;
  organizationId: string;
  locationId: string;
  matchedSourceType: AiKnowledgeSourceType | null;
  answer: string;
  confidence: number;
  escalate: boolean;
  escalationReasons: EscalationReason[];
  fallbackCategory: FallbackCategory | null;
  sourcesUsed: AnswerEngineSourceUsed[];
  providerName: string;
  // Whether a live provider call was actually attempted for this question
  // (only ever true on the grounded, non-fallback path with a real provider
  // configured — see the call site below for why).
  providerInvoked: boolean;
  // A safe, generic failure message when a live provider call was attempted
  // and failed — never the raw error/response body.
  providerError: string | null;
};

// Provider-neutral, source-grounded answer engine. All scoring/fallback/
// escalation decisions live in answer-engine-policy.mjs (pure, unit-tested);
// this file only does I/O: resolve the effective knowledge source for the
// classified question type, then run the pure evaluation.
//
// Accepts a caller-supplied client so both the admin test harness
// (service-role, any location) and a future customer-facing path (session
// client, own location only) can reuse the exact same logic. Never assumes
// "current workspace" — locationId is always explicit.
//
// Reads only approved knowledge snapshots, then selects the exact current/live
// profile revision. A newer approved revision remains preparation-only until
// managed activation advances current_revision_id.
export async function answerQuestionSafely(
  supabase: SupabaseClient<Database>,
  input: { organizationId: string; locationId: string; question: string }
): Promise<AnswerEngineResult> {
  const matchedSourceType = classifyQuestionSourceType(input.question);

  const profileResult = await supabase
    .from("business_ai_profiles")
    .select("current_revision_id")
    .eq("location_id", input.locationId)
    .maybeSingle();
  if (profileResult.error) throw profileResult.error;
  const activeRevisionId = profileResult.data?.current_revision_id ?? null;
  const sourceResult = matchedSourceType && activeRevisionId
    ? await supabase
        .from("ai_knowledge_sources")
        .select("source_type,title,summary,status,priority,profile_revision_id,metadata")
        .eq("location_id", input.locationId)
        .eq("source_type", matchedSourceType)
    : { data: [], error: null };
  if (sourceResult.error) throw sourceResult.error;

  const candidates = (sourceResult.data ?? []).filter((row) => (
    row.profile_revision_id === activeRevisionId ||
    (row.profile_revision_id === null && row.status === "active")
  )).map((row) => {
    const metadata = (row.metadata ?? {}) as { item_count?: number };
    return {
      sourceType: row.source_type,
      // Approval archives the prior profile snapshot. It remains authoritative
      // while its exact revision is still current/live.
      status: row.profile_revision_id === activeRevisionId ? "active" : row.status,
      priority: row.priority,
      title: row.title,
      summary: row.summary,
      health: computeDisplayHealth({
        sourceType: row.source_type,
        itemCount: metadata.item_count ?? 0,
        profileRevisionId: row.profile_revision_id,
        approvedRevisionId: activeRevisionId
      })
    };
  });
  const effective = resolveEffectiveSources(candidates)[0] ?? null;

  const evaluated = evaluateQuestion({
    question: input.question,
    source: effective ? { title: effective.title, summary: effective.summary, health: effective.health } : null
  });

  // The provider is always resolved (registry -> noop when no live provider is
  // configured, otherwise OpenAI/Anthropic per Phase 5.4) so providerName is
  // always accurate. Its answer/confidence/escalate fields are NEVER trusted —
  // the engine's source-grounded, policy-driven evaluation above is the only
  // authoritative source for confidence, fallback, and escalation, always.
  //
  // A live provider is only ever *invoked* (a real network call made) when:
  //   1. the engine already decided this question is safely answerable
  //      (fallbackCategory === null — never on a fallback/escalation path,
  //      so a live model is never asked to handle something already judged
  //      unsafe, unsupported, or low-confidence), and
  //   2. a real provider (not noop) is configured — noop has nothing useful
  //      to add over the engine's own source-grounded template, so calling
  //      it here would only ever replace a good answer with a worse one.
  // On any provider failure (timeout, error, empty/oversized response), the
  // engine's own template answer is kept — the live call is strictly additive.
  const provider = getAiFrontDeskProvider();
  const canUseLiveProvider = !evaluated.fallbackCategory && effective !== null && provider.name !== "noop";

  let finalAnswer = evaluated.answer;
  let providerInvoked = false;
  let providerError: string | null = null;

  if (canUseLiveProvider) {
    providerInvoked = true;
    try {
      const providerResult = await provider.answerQuestion({
        question: input.question,
        organizationId: input.organizationId,
        locationId: input.locationId,
        groundingContext: effective
          ? { sourceType: effective.sourceType, title: effective.title, summary: effective.summary }
          : undefined
      });
      if (providerResult.answer.trim()) {
        finalAnswer = providerResult.answer.trim();
      }
    } catch (error) {
      providerError = error instanceof Error ? error.message : "Live provider request failed";
    }
  }

  return {
    question: input.question,
    organizationId: input.organizationId,
    locationId: input.locationId,
    matchedSourceType: evaluated.matchedSourceType,
    answer: finalAnswer,
    confidence: evaluated.confidence,
    escalate: evaluated.escalation.escalate,
    escalationReasons: evaluated.escalation.reasons,
    fallbackCategory: evaluated.fallbackCategory,
    sourcesUsed: effective ? [{ sourceType: effective.sourceType, title: effective.title, health: effective.health }] : [],
    providerName: provider.name,
    providerInvoked,
    providerError
  };
}
