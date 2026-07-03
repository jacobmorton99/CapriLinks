// Pure AI knowledge source health/priority logic — the canonical, tested
// decision layer. ai_knowledge_sources.health (set by the
// sync_ai_knowledge_sources SQL RPC) is only a generation-time snapshot; the
// UI always displays the value computed here, which additionally overlays
// staleness (something SQL can't precompute, since it depends on "now").
// Mirrors readiness-policy.mjs / outbound-policy.mjs.

export const KNOWLEDGE_SOURCE_TYPES = [
  "business_identity",
  "services",
  "hours",
  "service_area",
  "faqs",
  "policies",
  "staff_directory",
  "communication_rules",
  "escalation_rules",
  "lead_qualification_rules",
  "website_knowledge"
];

// Conflict resolution tier — lower number wins when more than one origin is
// active for the same (location, source_type). Only "business_ai_profile" is
// ever produced before Phase 5.5+.
export const KNOWLEDGE_ORIGIN_PRIORITY = {
  business_ai_profile: 10,
  manual: 20,
  website: 30,
  imported: 40
};

export function priorityForOrigin(origin) {
  return KNOWLEDGE_ORIGIN_PRIORITY[origin] ?? 999;
}

// Rule-list types: a single clear rule is a complete, usable instruction on
// its own, so they skip the "incomplete" tier entirely.
const RULE_LIST_TYPES = new Set(["escalation_rules", "lead_qualification_rules", "communication_rules"]);

export function computeContentHealth(sourceType, itemCount) {
  if (itemCount <= 0) return "missing";
  // Freeform, unvalidated customer input — never auto-promotes to "ready".
  if (sourceType === "website_knowledge") return "needs_review";
  if (RULE_LIST_TYPES.has(sourceType)) return "ready";
  const readyAt = sourceType === "business_identity" ? 3 : 2;
  return itemCount >= readyAt ? "ready" : "incomplete";
}

// A source generated from a revision that is no longer the organization's
// approved revision is stale, regardless of how complete its content was.
export function computeDisplayHealth({ sourceType, itemCount, profileRevisionId, approvedRevisionId }) {
  if (profileRevisionId && approvedRevisionId && profileRevisionId !== approvedRevisionId) return "stale";
  return computeContentHealth(sourceType, itemCount);
}

// Picks the highest-priority (lowest number) active source per source_type —
// the row the future answer engine should actually ground answers in.
export function resolveEffectiveSources(sources) {
  const bySourceType = new Map();
  for (const source of sources) {
    if (source.status !== "active") continue;
    const current = bySourceType.get(source.sourceType);
    if (!current || source.priority < current.priority) {
      bySourceType.set(source.sourceType, source);
    }
  }
  return [...bySourceType.values()];
}

export function summarizeKnowledgeReadiness(sources) {
  const counts = { missing: 0, incomplete: 0, needs_review: 0, ready: 0, stale: 0 };
  for (const source of sources) counts[source.health] = (counts[source.health] ?? 0) + 1;
  return {
    counts,
    total: sources.length,
    allReady: sources.length > 0 && sources.every((source) => source.health === "ready"),
    hasBlockingGaps: sources.some((source) => source.health === "missing" || source.health === "stale")
  };
}
