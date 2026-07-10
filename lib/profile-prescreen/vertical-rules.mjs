// Universal + vertical-specific guidance fed into the AI profile pre-screen
// prompt. The three vertical packs mirror docs/vertical-review-templates.md
// (Restoration, HVAC, Plumbing — the locked first-outreach verticals), kept
// as data here so relevance is detected from what a profile's services
// actually say, not from a vertical/industry field the schema doesn't have.
//
// Bump RULES_VERSION whenever UNIVERSAL_RULES or a vertical pack's guidance
// changes materially — it's stamped onto every persisted pre-screen result
// so old flags can be told apart from ones produced under newer rules.
export const RULES_VERSION = "profile-prescreen-v1";

export const UNIVERSAL_RULES = `Apply these checks to every profile regardless of industry:
- Contradictions: flag any place where two fields disagree (e.g. hours say closed on a day an FAQ claims to be open, or a policy conflicts with an escalation rule).
- Vague or placeholder content: flag FAQ answers, policies, or greetings that read as generic filler ("TBD", "N/A", a repeated question, obvious lorem-ipsum-style text) rather than real business-specific content.
- Legitimate policy vs. unhelpful placeholder vs. misleading promise: an answer like "Contact us for pricing" or "Call for a quote" is a completely normal, legitimate policy for many trades. Do NOT flag it just because it withholds a number. Only flag it if: (a) it is clearly a lazy placeholder with no real information at all, (b) another part of the profile promises speed or certainty that this answer contradicts, or (c) the question asked about safety and the answer deflects instead of addressing it.
- Unverified promises: flag any answer that promises a specific price, a guaranteed arrival time, a guaranteed outcome, or a warranty term unless the business's own policies or rules explicitly state that guarantee.
- DIY or safety instructions: flag any FAQ, policy, or greeting text that gives the caller do-it-yourself safety instructions (e.g. "shut off your main water valve", "leave the house immediately") unless it is clearly presented as the business's own pre-approved wording. The AI answering engine must never invent this kind of guidance, so anything like it in the profile should be flagged for the admin to confirm it was deliberately authored by the business.
- Escalation coverage: given the services this business actually offers, check whether the escalation rules cover the emergency scenarios a caller in that trade would realistically raise. Only flag a gap if the offered services make that scenario plausible — do not invent scenarios unrelated to what this business does.`;

export const VERTICAL_RULE_PACKS = {
  restoration: {
    label: "Restoration (water, fire, mold, storm damage)",
    keywords: [
      "restoration", "water damage", "fire damage", "smoke damage", "mold",
      "storm damage", "flood", "sewage cleanup", "sewage backup", "pack-out",
      "pack out", "board-up", "board up", "odor removal"
    ],
    guidance: `Emergency scenarios that should trigger immediate escalation, if these services are offered: active/ongoing water intrusion or flooding, fire damage with any structural or electrical safety concern, any mention of gas smell or immediate danger to occupants, after-hours contact during an active emergency.
Promises that should not appear unless the business explicitly configured them: specific insurance coverage or reimbursement amounts, a guaranteed arrival time, mold test results or any health/safety guarantee, that a specific technician will be assigned, a total cost before an in-person assessment.`
  },
  hvac: {
    label: "HVAC",
    keywords: [
      "hvac", "furnace", "heat pump", "air condition", "a/c ", " ac repair",
      "central air", "duct", "thermostat", "no heat", "no cool", "no cooling"
    ],
    guidance: `Emergency scenarios that should trigger immediate escalation, if these services are offered: no heat in freezing conditions or no AC in extreme heat (especially with vulnerable occupants mentioned — elderly, infants, medical equipment), any mention of gas smell, a carbon monoxide alarm, or an electrical burning smell.
Promises that should not appear unless explicitly configured: an exact repair cost before diagnosis, that a specific part is in stock, a specific technician arrival window, a repair-vs-replacement recommendation without an inspection, warranty coverage determinations.`
  },
  plumbing: {
    label: "Plumbing",
    keywords: [
      "plumb", "drain", "clog", "water heater", "sewer line", "repipe",
      "toilet", "faucet", "sump pump", "burst pipe", "gas line"
    ],
    guidance: `Emergency scenarios that should trigger immediate escalation, if these services are offered: active flooding or a burst pipe, sewage backup into a living space, gas line issues or a gas smell, water near electrical systems.
Promises that should not appear unless explicitly configured: an exact cost before an in-person inspection, a guaranteed same-day arrival, that a specific fix will resolve the issue sight-unseen, warranty or guarantee terms not explicitly provided, DIY safety instructions like "shut off your main water valve" unless the business explicitly pre-approved that specific wording.`
  }
};

export function detectRelevantVerticals(searchText) {
  const haystack = ` ${String(searchText || "").toLowerCase()} `;
  return Object.entries(VERTICAL_RULE_PACKS)
    .filter(([, pack]) => pack.keywords.some((keyword) => haystack.includes(keyword.toLowerCase())))
    .map(([key]) => key);
}

export function buildVerticalGuidance(verticalKeys) {
  const keys = Array.isArray(verticalKeys) ? verticalKeys.filter((key) => VERTICAL_RULE_PACKS[key]) : [];
  if (!keys.length) {
    return "No specific vertical guidance matched this profile's services. Apply only the universal checks above.";
  }
  return keys
    .map((key) => `## ${VERTICAL_RULE_PACKS[key].label}\n${VERTICAL_RULE_PACKS[key].guidance}`)
    .join("\n\n");
}
