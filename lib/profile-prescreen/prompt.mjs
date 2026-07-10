// Builds the system/user prompt for the AI profile pre-screen. Pure string
// building, shared by every provider so the output contract (strict JSON,
// fixed flag shape) is defined in exactly one place.

export const OUTPUT_INSTRUCTIONS = `Respond with STRICT JSON only, no prose before or after, matching exactly this shape:
{"status": "clean" | "needs_review", "flags": [{"code": string, "field": string, "severity": "info" | "warning", "note": string, "evidence": string}]}
"status" must be "needs_review" whenever flags is non-empty, and "clean" only when flags is empty. "evidence" must quote the actual concerning text from the profile, not a paraphrase. Never include any other top-level fields, and never wrap the JSON in markdown code fences.`;

export function buildSystemPrompt() {
  return [
    "You are an internal quality-review assistant helping a human operator review a local service business's AI-answering profile before it goes live. You never approve, reject, or block anything yourself — a human always makes that decision. Your only job is to point out things worth a second look, so the human can review faster.",
    "Only flag things that are actually present in the profile content you are given. Never invent facts about the business, and never fabricate a flag just to have something to report.",
    OUTPUT_INSTRUCTIONS
  ].join("\n\n");
}

export function buildUserPrompt({ universalRules, verticalGuidance, profileSummary }) {
  return [
    `UNIVERSAL CHECKS\n${universalRules}`,
    `VERTICAL-SPECIFIC GUIDANCE\n${verticalGuidance}`,
    `BUSINESS AI PROFILE UNDER REVIEW\n${profileSummary}`
  ].join("\n\n---\n\n");
}
