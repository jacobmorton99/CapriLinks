import "server-only";

import { getPortalQueryContext } from "@/lib/portal/context";
import { computeDisplayHealth, summarizeKnowledgeReadiness } from "./knowledge-policy.mjs";
import type { AiKnowledgeSourceType, AiKnowledgeHealth } from "./knowledge-policy.mjs";

// Safe, customer-facing shape — deliberately omits content/metadata/origin/
// source_reference/profile_revision_id. Admins see the full row
// (lib/admin/ai-front-desk-queries.ts); customers only ever see this.
export type KnowledgeReadinessItem = {
  sourceType: AiKnowledgeSourceType;
  title: string;
  summary: string | null;
  health: AiKnowledgeHealth;
  lastReviewedAt: string | null;
};

// Customer-facing knowledge readiness for the current workspace location.
// Always reads the active, business_ai_profile-origin snapshot and overlays
// staleness against the profile's *current* approved_revision_id — never
// trusts the stored health column blindly.
export async function getKnowledgeReadiness(): Promise<{
  items: KnowledgeReadinessItem[];
  summary: ReturnType<typeof summarizeKnowledgeReadiness>;
}> {
  const { supabase, workspace } = await getPortalQueryContext();

  const [sourcesResult, profileResult] = await Promise.all([
    // metadata.item_count is an internal recompute input (not customer
    // content) — read here, but never included in the returned shape.
    supabase
      .from("ai_knowledge_sources")
      .select("source_type,title,summary,profile_revision_id,last_reviewed_at,metadata")
      .eq("location_id", workspace.locationId)
      .eq("status", "active")
      .eq("origin", "business_ai_profile"),
    supabase
      .from("business_ai_profiles")
      .select("approved_revision_id")
      .eq("location_id", workspace.locationId)
      .maybeSingle()
  ]);
  if (sourcesResult.error) throw sourcesResult.error;
  if (profileResult.error) throw profileResult.error;

  const approvedRevisionId = profileResult.data?.approved_revision_id ?? null;

  const items: KnowledgeReadinessItem[] = (sourcesResult.data ?? []).map((row) => {
    const metadata = (row.metadata ?? {}) as { item_count?: number };
    return {
      sourceType: row.source_type,
      title: row.title,
      summary: row.summary,
      health: computeDisplayHealth({
        sourceType: row.source_type,
        itemCount: metadata.item_count ?? 0,
        profileRevisionId: row.profile_revision_id,
        approvedRevisionId
      }),
      lastReviewedAt: row.last_reviewed_at
    };
  });

  return { items, summary: summarizeKnowledgeReadiness(items) };
}
