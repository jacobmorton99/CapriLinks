import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { mapRevision } from "@/lib/profile";
import { getProfilePrescreenProvider } from "@/lib/profile-prescreen/providers/registry";
import { runPrescreen, shouldRunPrescreen } from "@/lib/profile-prescreen/orchestrator.mjs";
import { buildSystemPrompt, buildUserPrompt } from "@/lib/profile-prescreen/prompt.mjs";
import { serializeRevisionForPrescreen, buildServiceSearchText } from "@/lib/profile-prescreen/serialize.mjs";
import { RULES_VERSION, UNIVERSAL_RULES, detectRelevantVerticals, buildVerticalGuidance } from "@/lib/profile-prescreen/vertical-rules.mjs";

// Best-effort, advisory-only AI pre-screen of a just-submitted profile
// revision. Call this AFTER submit_business_ai_profile_revision has already
// succeeded — a failure or timeout in here must never affect submission,
// confirmation, notification, or the review queue, so every failure mode is
// swallowed. Silent mode: the result is persisted on the revision but
// nothing reads or renders ai_prescreen yet (see docs/known-issues.md).
export async function runProfilePrescreen(revisionId: string): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: row, error } = await admin
      .from("business_ai_profile_revisions")
      .select("*")
      .eq("id", revisionId)
      .single();
    if (error || !row) return;

    if (!shouldRunPrescreen(row.ai_prescreen)) return;

    const revision = mapRevision(row as unknown as Record<string, unknown>);
    const provider = getProfilePrescreenProvider();

    const verticalKeys = detectRelevantVerticals(buildServiceSearchText(revision));
    const request = {
      organizationId: row.organization_id,
      systemPrompt: buildSystemPrompt(),
      userPrompt: buildUserPrompt({
        universalRules: UNIVERSAL_RULES,
        verticalGuidance: buildVerticalGuidance(verticalKeys),
        profileSummary: serializeRevisionForPrescreen(revision)
      })
    };

    const result = await runPrescreen({ provider, request, rulesVersion: RULES_VERSION });

    await admin
      .from("business_ai_profile_revisions")
      .update({ ai_prescreen: result })
      .eq("id", revisionId);
  } catch {
    // Never block or affect the submission flow on pre-screen failure.
  }
}
