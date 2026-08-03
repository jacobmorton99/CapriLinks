// Machine-readable siblings of docs/vertical-review-templates.md, for the
// AI-Guided Profile Setup feature (see plan: snug-mixing-sutherland.md,
// Phase 1). Mirrors lib/profile-prescreen/vertical-rules.mjs's shape
// (versioned data, keyword-based detection) deliberately, since that
// pattern is already proven in this codebase.
//
// ============================================================================
// GUIDANCE, NOT FACT — READ BEFORE USING THIS MODULE ANYWHERE
// ============================================================================
// Everything in VERTICAL_TEMPLATES is a starting point for what to ASK a
// business or SUGGEST they consider — never a claim about what any specific
// business actually offers, charges, or promises. A template's
// `expectedServices` listing "Mold remediation" does not mean a given
// restoration company does mold work; it means "ask whether they do."
//
// This module must never be:
//   - inserted into ai_knowledge_sources (that table is real, reviewed,
//     runtime-consumed knowledge — this is neither),
//   - written into business_ai_profile_revisions without the business
//     explicitly confirming each fact through the (not-yet-built)
//     confirmation UI,
//   - treated as authoritative by the live answer engine, directly or
//     indirectly.
// Phase 1 ships zero integration points into any of the above — this file
// is data + pure functions only, imported by nothing in the app yet. See
// tests/profile-setup-vertical-templates.test.mjs's isolation test, which
// fails if that ever silently changes without a deliberate decision.
// ============================================================================

import { createHash } from "node:crypto";
import { validateVerticalTemplateSet } from "./template-schema.mjs";

export const TEMPLATE_VERSION = "profile-setup-templates-v1";

// The three locked internal outreach verticals (see growth-bottlenecks
// memory / docs/vertical-review-templates.md's own scope). Do not add a
// fourth vertical here without also adding it to that source doc first —
// see the drift-prevention strategy below.
export const LOCKED_VERTICALS = ["restoration", "hvac", "plumbing"];

// ─── DRIFT PREVENTION ──────────────────────────────────────────────────────────
// docs/vertical-review-templates.md is the human-authored source of truth;
// this file is its structured sibling. To stop the two from silently
// drifting apart, SOURCE_DOC_HASH pins the exact content of that doc as of
// the last time these templates were reviewed against it. A test
// (tests/profile-setup-vertical-templates.test.mjs) re-hashes the real file
// on every run and fails loudly if it no longer matches — forcing a human
// to look at what changed and consciously update both the templates below
// and this hash together, rather than the doc quietly moving on alone.
export const SOURCE_DOC_PATH = "docs/vertical-review-templates.md";
export const SOURCE_DOC_HASH = "effd8d5c28ed0185471943921ef7dd61dcab97a8307466e2f5ead0932e9f141e";

// Normalizes line endings before hashing so a CRLF checkout (common on
// Windows, depending on git's core.autocrlf) and an LF checkout (CI,
// Vercel, most Linux/macOS setups) of the identical content produce the
// identical hash. Without this, the drift-detection test could fail purely
// from a checkout/editor line-ending difference — a false alarm that looks
// exactly like a real content change and wastes a reviewer's time chasing
// nothing.
export function hashSourceDocContent(content) {
  const normalized = String(content).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  return createHash("sha256").update(normalized, "utf8").digest("hex");
}

// ─── TEMPLATES ─────────────────────────────────────────────────────────────────

export const VERTICAL_TEMPLATES = {
  restoration: {
    key: "restoration",
    label: "Restoration (water, fire, mold, storm damage)",
    keywords: [
      "restoration", "water damage", "fire damage", "smoke damage", "mold",
      "storm damage", "flood", "sewage cleanup", "sewage backup", "pack-out",
      "pack out", "board-up", "board up", "odor removal"
    ],
    expectedServices: [
      "Water damage extraction and structural drying",
      "Fire and smoke damage restoration",
      "Mold remediation and testing",
      "Storm/wind damage repair and board-up",
      "Sewage cleanup",
      "Contents cleaning and pack-out/pack-back",
      "Odor removal",
      "Insurance claim documentation assistance"
    ],
    commonFaqs: [
      "Do you work directly with my insurance company?",
      "How fast can someone get here?",
      "Is the mold dangerous? Will you test for it?",
      "Do I need to leave my home while you work?",
      "How much is this going to cost?",
      "Do you offer 24/7 emergency response?"
    ],
    escalation: {
      scenarios: [
        "Active/ongoing water intrusion or flooding",
        "Fire damage with any safety concern (structural, electrical)",
        "Any mention of gas smell or immediate danger to occupants",
        "After-hours contact during an active emergency"
      ],
      questions: [
        "Do you offer true 24/7 emergency response, or business-hours-only?",
        "Should active flooding always be escalated immediately, regardless of hours?",
        "Should a gas smell or occupant safety concern always be escalated immediately?"
      ]
    },
    leadQualificationFields: [
      "Type of damage — water, fire, mold, or storm?",
      "Is the damage active/ongoing right now, or already stopped?",
      "Is anyone unsafe, displaced, or unable to stay in the property?",
      "Is insurance involved, and has a claim been filed?",
      "Residential or commercial property?",
      "Approximate size/scope of the affected area?",
      "When did the damage occur?"
    ],
    restrictedPromises: [
      "Specific insurance coverage or reimbursement amounts",
      "A guaranteed arrival time unless the business has explicitly configured one",
      "Mold test results, or any health/safety guarantee",
      "That a specific technician will be assigned",
      "A total cost before an in-person assessment"
    ],
    customizationPoints: [
      "Actual service area/radius",
      "Whether they offer true 24/7 emergency response, or business-hours-only",
      "Which damage types they actually handle — not every restoration company does all four (water/fire/mold/storm)",
      "Insurance direct-billing partners, if any",
      "Whether they quote a response-time expectation at all, or explicitly decline to promise one",
      "Brand tone — calm/reassuring vs. efficient/direct"
    ],
    reviewerChecklist: [
      "Emergency keywords (flooding, fire, gas smell, \"unsafe\") are configured to trigger immediate human notification, not standard queued follow-up",
      "Service area and damage-type list have been corrected from the template defaults to match this specific business",
      "24/7 emergency claim is only present if the business actually offers it",
      "No cost/insurance-coverage promises were left in from the template",
      "Ran a mock \"active flooding, after-hours\" test scenario end-to-end before approving go-live"
    ]
  },

  hvac: {
    key: "hvac",
    label: "HVAC",
    keywords: [
      "hvac", "furnace", "heat pump", "air condition", "a/c ", " ac repair",
      "central air", "duct", "thermostat", "no heat", "no cool", "no cooling"
    ],
    expectedServices: [
      "AC repair and installation",
      "Furnace repair and installation",
      "Heat pump service",
      "Duct cleaning and repair",
      "Thermostat installation",
      "Seasonal maintenance/tune-ups",
      "Emergency no-heat / no-cool calls",
      "Indoor air quality (filters, purifiers)"
    ],
    commonFaqs: [
      "How fast can you come out?",
      "Do you offer emergency or after-hours service?",
      "What's your service call fee?",
      "Do you install [specific brand]?",
      "Do you offer financing?",
      "Is my system still under warranty?"
    ],
    escalation: {
      scenarios: [
        "No heat in freezing conditions or no AC in extreme heat, especially with vulnerable occupants mentioned (elderly, infants, medical equipment)",
        "Any mention of gas smell, carbon monoxide alarm, or an electrical burning smell"
      ],
      questions: [
        "Do you offer true 24/7 emergency service, or business-hours-only?",
        "Should a gas smell or carbon monoxide alarm always be escalated immediately?",
        "Is there an after-hours surcharge callers should be told about?"
      ]
    },
    leadQualificationFields: [
      "System type — AC, furnace, or heat pump?",
      "Repair on an existing system, or a new install/quote request?",
      "Complete outage, or a partial/intermittent issue?",
      "Age of the system, if known?",
      "Is this a complete-loss-of-conditioning emergency?",
      "Residential or commercial property?",
      "Preferred contact method/timing?"
    ],
    restrictedPromises: [
      "An exact repair cost before diagnosis",
      "That a specific part is in stock",
      "A specific technician arrival window unless the business has configured one",
      "A repair-vs-replacement recommendation without an inspection",
      "Warranty coverage determinations"
    ],
    customizationPoints: [
      "Brands actually serviced/certified for",
      "Service area",
      "True emergency/after-hours availability, and any after-hours surcharge",
      "Diagnostic/service-call fee, if the business discloses one",
      "Financing options actually offered",
      "Maintenance plan details, if any"
    ],
    reviewerChecklist: [
      "Safety-emergency keywords (gas smell, CO alarm, burning smell) trigger immediate human escalation",
      "Service area and serviced brands match this specific business, not the template defaults",
      "24/7/emergency-service claim is only present if actually offered",
      "Service-call-fee disclosure matches actual policy (or is intentionally left out, by the business's choice)",
      "Ran a mock \"no heat, elderly resident, winter\" test scenario end-to-end before approving go-live"
    ]
  },

  plumbing: {
    key: "plumbing",
    label: "Plumbing",
    keywords: [
      "plumb", "drain", "clog", "water heater", "sewer line", "repipe",
      "toilet", "faucet", "sump pump", "burst pipe", "gas line"
    ],
    expectedServices: [
      "Leak repair",
      "Drain cleaning/clog removal",
      "Water heater repair and installation",
      "Sewer line service",
      "Pipe repair/repiping",
      "Toilet and faucet repair/installation",
      "Sump pump service",
      "Emergency burst pipe/flooding response",
      "Gas line service (only for businesses that actually offer it)"
    ],
    commonFaqs: [
      "How fast can you come out?",
      "Do you charge for an estimate/service call?",
      "Do you handle [specific issue]?",
      "Do you offer emergency or weekend service?",
      "What's your service call fee?",
      "Do you offer financing for larger repairs?"
    ],
    escalation: {
      scenarios: [
        "Active flooding or a burst pipe",
        "Sewage backup into a living space",
        "Gas line issues or a gas smell",
        "Water near electrical systems, or any other safety-related mention"
      ],
      questions: [
        "Do you offer true 24/7 emergency service, or business-hours-only?",
        "Should active flooding, a gas smell, or sewage backup always be escalated immediately?",
        "Do you offer gas line service at all? (Only relevant if yes.)"
      ]
    },
    leadQualificationFields: [
      "Nature of the issue — leak, clog, no hot water, installation, other?",
      "Is water actively running or flooding right now?",
      "Location of the issue — kitchen, bath, basement, yard, main line?",
      "Is this an emergency, or can it wait for a scheduled visit?",
      "Residential or commercial property?",
      "Preferred contact time, if not urgent?"
    ],
    restrictedPromises: [
      "An exact cost before an in-person inspection",
      "A guaranteed same-day arrival unless the business has configured one",
      "That a specific fix will resolve the issue sight-unseen",
      "Warranty or guarantee terms not explicitly provided by the business",
      "DIY safety instructions (e.g. \"shut off your main water valve\") unless the business has explicitly pre-approved that specific wording"
    ],
    customizationPoints: [
      "Actual service area",
      "True emergency/24-7 availability",
      "Service-call fee or estimate policy",
      "Specialty services actually offered (gas lines, sewer camera inspection, etc.) — do not assume every plumber offers every service in this list",
      "Financing/payment plan options"
    ],
    reviewerChecklist: [
      "Emergency keywords (flooding, burst pipe, sewage backup, gas) trigger immediate human escalation",
      "Any DIY safety guidance is either disabled entirely or uses wording the business has explicitly approved — never AI-invented safety advice",
      "Service area and hours match this specific business, not the template defaults",
      "Service-fee disclosure is accurate",
      "Ran a mock \"active burst pipe\" test scenario end-to-end before approving go-live"
    ]
  }
};

validateVerticalTemplateSet(VERTICAL_TEMPLATES);

// ─── DETECTION (routing signal only — see header) ─────────────────────────────
// Deterministic keyword matching, identical algorithm to
// lib/profile-prescreen/vertical-rules.mjs's detectRelevantVerticals, kept
// as a separate function/name here (not imported from that module) so this
// feature's detection logic can evolve independently of the pre-screen's —
// they serve different consumers (pre-screen reviews submitted content;
// this routes which template to suggest during setup) even though the
// algorithm starts out identical.
//
// Returns which vertical(s) a piece of text is LIKELY about — never a
// determination of what the business actually does. A caller must still
// let the business confirm or reject the suggested vertical.
export function detectLikelyVertical(searchText) {
  const haystack = ` ${String(searchText || "").toLowerCase()} `;
  return Object.entries(VERTICAL_TEMPLATES)
    .filter(([, template]) => template.keywords.some((keyword) => haystack.includes(keyword.toLowerCase())))
    .map(([key]) => key);
}

export function getVerticalTemplate(key) {
  return VERTICAL_TEMPLATES[key] ?? null;
}
