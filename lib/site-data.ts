import { getWorkerDefinitionsForPackage } from "@/lib/workers/registry";

// Solution slugs and copy predate the 2026-07-27 package reconciliation and describe
// capability areas, not entitlements. The tier labels below identify the relevant public
// roster while each entry states whether the underlying behavior is verified or planned.
export const solutionItems = [
  {
    slug: "communication-hub",
    title: "Phone Intake Records",
    description: "Capture a verified inbound phone conversation, transcript, summary, and structured intake record for human review.",
    helps: "Busy teams that need approved caller context preserved without claiming an unconnected next action.",
    capabilities: ["Verified inbound phone intake", "Transcript and summary storage", "Structured call-intake record", "Human review boundary"],
    profileConnection: "Uses the active, approved business profile and verified phone path.",
    tiers: ["Standard", "Pro"]
  },
  {
    slug: "ai-front-desk",
    title: "Approved Live Phone Answers",
    description: "Give callers a prompt response on a verified inbound phone path using active, approved business information.",
    helps: "Businesses that need supported questions and intake handled without booking, transfer, or service promises.",
    capabilities: ["Approved question handling", "Service and location intake", "Urgency and qualification detail capture", "Escalation to human review"],
    profileConnection: "Uses reviewed business details so answers and intake stay consistent before activation.",
    tiers: ["Standard", "Pro"]
  },
  {
    slug: "ai-business-operations",
    title: "Defined Pro Worker Roles",
    description: "See who will own follow-up, digital administration, and service coordination without presenting planned Workers as active.",
    helps: "Teams evaluating the complete five-role virtual front-office model with transparent implementation status.",
    capabilities: ["Follow-Up ownership — planned", "Office Manager ownership — planned", "Dispatcher ownership — planned", "No production action claim"],
    profileConnection: "Future activation would require reviewed rules, a supported runtime, tests, and approval for each role.",
    tiers: ["Pro"]
  }
];

export const industryItems = [
  {
    slug: "restoration",
    title: "Restoration",
    description: "Capture urgent water, fire, mold, and storm requests with clear context for the team.",
    useCases: ["Urgent intake", "Job detail capture", "Human escalation", "Insurance-related intake"]
  },
  {
    slug: "hvac",
    title: "HVAC",
    description: "Capture service calls and equipment inquiries faster so no request sits unanswered during peak season.",
    useCases: ["Service call intake", "After-hours urgency capture", "Estimate requests", "Human escalation"]
  },
  {
    slug: "plumbing",
    title: "Plumbing",
    description: "Handle urgent calls and new service requests without missing a lead while the team is already on a job.",
    useCases: ["Urgent call capture", "Callback details", "Service details", "Human review"]
  },
  {
    slug: "roofing",
    title: "Roofing",
    description: "Capture storm damage calls, estimate requests, and insurance-related intake for human follow-up.",
    useCases: ["Storm damage intake", "Estimate requests", "Insurance-related intake", "Human review"]
  },
  {
    slug: "electrical",
    title: "Electrical",
    description: "Respond to service calls, permit questions, and upgrade requests without adding office overhead.",
    useCases: ["Service request intake", "After-hours urgency capture", "Approved questions", "Human review"]
  },
  {
    slug: "cleaning-services",
    title: "Cleaning Services",
    description: "Organize service requests, approved customer questions, and the details a team needs for follow-up.",
    useCases: ["Service requests", "Quote follow-up", "Approved questions", "Team handoff"]
  },
  {
    slug: "landscaping",
    title: "Landscaping",
    description: "Capture seasonal service requests, estimates, and maintenance inquiries when the crew is in the field.",
    useCases: ["Estimate requests", "Service inquiries", "After-hours intake records", "Human review"]
  },
  {
    slug: "pest-control",
    title: "Pest Control",
    description: "Handle new service calls and recurring customer questions without letting urgent requests wait.",
    useCases: ["Service call intake", "Urgency capture", "Service-detail capture", "Appointment-request capture"]
  },
  {
    slug: "property-services",
    title: "Property Services",
    description: "Capture maintenance requests, supported tenant questions, and property-related service-call details for human review.",
    useCases: ["Maintenance intake", "Supported tenant questions", "Property details", "Urgency capture"]
  },
  {
    slug: "home-services",
    title: "Home Services",
    description: "Capture new service requests, approved qualification details, and the context a person needs for the next step.",
    useCases: ["Quote requests", "Urgent intake", "Service details", "Saved call context"]
  },
  {
    slug: "mobile-service-teams",
    title: "Mobile Service Teams",
    description: "Capture after-hours requests and preserve the details for a field team to review when the office is not always reachable.",
    useCases: ["Request summaries", "Service details", "Urgency capture", "After-hours intake"]
  }
];

export const resourceItems = [
  {
    slug: "business-ai-profile-guide",
    title: "Setup Readiness Guide",
    description: "What to prepare before the verified inbound phone experience is reviewed and activated."
  },
  {
    slug: "managed-activation-guide",
    title: "Managed Activation Guide",
    description: "What happens from account setup to go-live, including review and testing."
  },
  {
    slug: "communication-hub-guide",
    title: "Customer Communication Guide",
    description: "How teams organize customer conversations and follow-up from one inbox."
  },
  {
    slug: "ai-front-desk-guide",
    title: "Lead Response Guide",
    description: "How approved live intake and qualification details are captured for human review."
  },
  {
    slug: "ai-business-operations-guide",
    title: "Follow-Up Organization Guide",
    description: "How Pro defines planned follow-up, administration, and dispatch ownership without presenting those Workers as active."
  }
];

/**
 * "pro_plus" is retained only because lib/workers/registry.ts still carries legacy
 * pro_plus.* Worker entries (real database/route coupling — see that file's header).
 * It is not part of the public catalog below. Canonical public packages, locked
 * 2026-07-27, are standard / pro / enterprise — see
 * docs/caprilinks-phase0-reconciliation-2026-07.md §2.
 */
export type PlanSlug = "standard" | "pro" | "pro_plus" | "enterprise";

export type ProductPlan = {
  slug: PlanSlug;
  name: "Standard" | "Pro" | "Enterprise";
  setup: string;
  monthly: string;
  monthlyPrefix?: string;
  description: string;
  publicFraming: string;
  bestFor: string;
  helpsWith: string;
  outcome: string;
  features: string[];
  callerRole: "AI Receptionist";
  workerRoles: string[];
  workers: ReturnType<typeof getWorkerDefinitionsForPackage>;
  selfServe: boolean;
  recommendationTag: string;
  recommendationWhy: string;
};

/**
 * Public presentation data only. Runtime access remains database-entitlement driven.
 *
 * Package structure locked 2026-07-27 (docs/caprilinks-phase0-reconciliation-2026-07.md §2),
 * superseding the Standard($399)/Pro($599)/Pro+($1,499) model. All prices, setup fees, and
 * Public usage and overage values remain order-level terms until product and legal publish
 * a final commercial allowance; see lib/customer-journey.ts.
 */
export const pricingPlans: ProductPlan[] = [
  {
    slug: "standard",
    name: "Standard",
    setup: "$299 setup",
    monthly: "$599/mo",
    description: "Your virtual front desk and customer care team, with two clearly defined Workers and honest availability for each.",
    publicFraming:
      "Standard includes the AI Receptionist for first contact and intake and the AI Customer Care Representative for questions and routine resolution. The Receptionist is available during managed activation; Customer Care is planned and not yet available.",
    bestFor:
      "Businesses that need a managed, approved inbound phone experience and want the Standard two-Worker front-office structure made explicit.",
    helpsWith:
      "Verified live phone answering, approved question handling, intake detail capture, and saved call records through the AI Receptionist.",
    outcome:
      "New callers can receive an approved live response and leave structured intake context; actions outside the call remain with your team.",
    features: [
      "2 included Workers",
      "AI Receptionist — available during managed activation",
      "AI Customer Care Representative — planned, not yet available",
      "Verified inbound phone answering and call-intake records",
      "No connected booking, transfer, lead-creation, or staff-notification tools"
    ],
    callerRole: "AI Receptionist",
    workerRoles: getWorkerDefinitionsForPackage("standard").map((worker) => worker.publicTitle),
    workers: getWorkerDefinitionsForPackage("standard"),
    selfServe: true,
    recommendationTag: "Managed phone intake",
    recommendationWhy:
      "Choose Standard for the two-role front-office model and the managed, verified AI Receptionist phone path; Customer Care remains planned."
  },
  {
    slug: "pro",
    name: "Pro",
    setup: "$799 setup",
    monthly: "$1,499/mo",
    description: "An expanded virtual front office with all five Workers across intake, care, follow-up, administration, and service coordination.",
    publicFraming:
      "Pro includes both Standard Workers and adds the AI Follow-Up Representative, AI Office Manager, and AI Dispatcher. The three Pro additions are planned and do not have production runtimes today.",
    bestFor:
      "Businesses choosing the five-role operating model with clear ownership boundaries and accepting that the added Pro Workers are not yet operational.",
    helpsWith:
      "Everything currently verified in Standard, plus a defined future roster for pending conversations, digital administration, and service-work coordination.",
    outcome:
      "Your package names who will own each front-office responsibility without presenting planned follow-up, office, or dispatch work as active automation.",
    features: [
      "Everything in Standard",
      "5 included Workers total",
      "AI Follow-Up Representative — planned, not yet available",
      "AI Office Manager — planned, not yet available",
      "AI Dispatcher — planned, not yet available"
    ],
    callerRole: "AI Receptionist",
    workerRoles: getWorkerDefinitionsForPackage("pro").map((worker) => worker.publicTitle),
    workers: getWorkerDefinitionsForPackage("pro"),
    selfServe: true,
    recommendationTag: "Five-role ownership model",
    recommendationWhy:
      "Choose Pro for the complete five-role ownership model, with the understanding that only the AI Receptionist has a verified production path today."
  },
  {
    slug: "enterprise",
    name: "Enterprise",
    setup: "Custom",
    monthly: "Contact Sales",
    description: "A contact-only custom commercial path with contract-defined Worker scope, pricing, and availability.",
    publicFraming:
      "Enterprise does not publish a fixed Worker roster or feature entitlement. Any responsibilities, integrations, commercial terms, and availability are defined in the confirmed engagement.",
    bestFor:
      "Organizations whose requirements cannot be represented safely by the published Standard or Pro packages and need a scoped conversation.",
    helpsWith:
      "Clarifying a custom operating requirement before any Worker responsibility or integration is promised.",
    outcome:
      "The customer receives a written, reviewed scope instead of relying on an unapproved public entitlement list.",
    features: [
      "Contract-defined Worker assignments",
      "Contract-defined availability and responsibilities",
      "Contract-defined integrations and commercial terms",
      "Contact-only path — no self-serve checkout",
      "No fixed public feature commitment"
    ],
    callerRole: "AI Receptionist",
    workerRoles: getWorkerDefinitionsForPackage("enterprise").map((worker) => worker.publicTitle),
    workers: getWorkerDefinitionsForPackage("enterprise"),
    // Enterprise is a scoped commercial engagement, not self-serve checkout — a
    // multi-location or corporate customer is never required to land here; Standard
    // and Pro remain available per location. See reconciliation doc §2.
    selfServe: false,
    recommendationTag: "Contract-defined scope",
    recommendationWhy:
      "Choose Enterprise when the organization needs a written custom scope; no Worker, integration, or availability is included until that scope is confirmed."
  }
];

export function getPricingPlan(slug: PlanSlug): ProductPlan | undefined {
  return pricingPlans.find((plan) => plan.slug === slug);
}
