// Solution slugs and copy predate the 2026-07-27 package reconciliation and describe
// capabilities, not packages — tiers below updated to the current Standard/Pro/Enterprise
// structure (docs/caprilinks-phase0-reconciliation-2026-07.md §2). All three capabilities
// now live inside Standard's AI Receptionist responsibility or Pro's follow-through Workers;
// none is Enterprise-exclusive, so Enterprise inherits all three via "everything in Pro."
export const solutionItems = [
  {
    slug: "communication-hub",
    title: "Missed Call & Message Handling",
    description: "Capture missed calls and supported messages so customer requests stay visible when your team is busy.",
    helps: "Busy teams that need customer requests organized, routed, and easier to follow up on.",
    capabilities: ["Missed-call intake", "Message organization", "Request capture", "Team notifications"],
    profileConnection: "Uses your approved business hours, service details, contact preferences, and handoff rules.",
    tiers: ["Standard", "Pro", "Enterprise"]
  },
  {
    slug: "ai-front-desk",
    title: "Live Answering & Lead Requests",
    description: "Give new customers a prompt, live response when your team is in the field, off hours, or unavailable.",
    helps: "Businesses that miss revenue when the phone is busy, after-hours, or the team is short-staffed.",
    capabilities: ["Live approved intake", "Lead capture", "Urgency capture", "Human handoff support"],
    profileConnection: "Uses reviewed business details so answers and routing stay consistent before activation.",
    tiers: ["Standard", "Pro", "Enterprise"]
  },
  {
    slug: "ai-business-operations",
    title: "Follow-Up & Team Handoffs",
    description: "Scope approved follow-up, reminders, tasks, updates, and handoffs after a customer conversation.",
    helps: "Teams that need cleaner follow-up without adding another complicated workflow tool.",
    capabilities: ["Approved reminders", "Lead next steps", "Coordinated tasks", "Scoped updates"],
    profileConnection: "Uses setup rules to decide what should become a task, notification, or review item.",
    tiers: ["Pro", "Enterprise"]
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
    useCases: ["Urgent call capture", "Callback requests", "Lead follow-up", "Team notifications"]
  },
  {
    slug: "roofing",
    title: "Roofing",
    description: "Capture storm damage calls, estimate requests, and insurance-related intake for human follow-up.",
    useCases: ["Storm damage intake", "Estimate follow-up", "Insurance-related intake", "Lead routing"]
  },
  {
    slug: "electrical",
    title: "Electrical",
    description: "Respond to service calls, permit questions, and upgrade requests without adding office overhead.",
    useCases: ["Service request intake", "After-hours urgency capture", "Job follow-up", "Team alerts"]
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
    useCases: ["Estimate requests", "Service inquiries", "After-hours lead capture", "Team handoff"]
  },
  {
    slug: "pest-control",
    title: "Pest Control",
    description: "Handle new service calls and recurring customer questions without letting urgent requests wait.",
    useCases: ["Service call intake", "Urgent request routing", "Customer follow-up context", "Appointment-request capture"]
  },
  {
    slug: "property-services",
    title: "Property Services",
    description: "Handle maintenance requests, tenant inquiries, and property-related service calls from one organized system.",
    useCases: ["Maintenance intake", "Tenant communications", "Vendor coordination", "Urgent escalations"]
  },
  {
    slug: "home-services",
    title: "Home Services",
    description: "Capture new jobs, qualify requests, collect details, and keep technicians moving.",
    useCases: ["Quote requests", "Urgent intake", "Service details", "Approved reminders"]
  },
  {
    slug: "mobile-service-teams",
    title: "Mobile Service Teams",
    description: "Capture after-hours requests and keep field teams informed when the office is not always reachable.",
    useCases: ["Field team alerts", "Request summaries", "Lead routing", "After-hours intake"]
  }
];

export const resourceItems = [
  {
    slug: "business-ai-profile-guide",
    title: "Setup Readiness Guide",
    description: "What to prepare before customer requests, team alerts, and follow-up rules are activated."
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
    description: "How approved live intake, qualification, routing, and human handoff support a busy team."
  },
  {
    slug: "ai-business-operations-guide",
    title: "Follow-Up Organization Guide",
    description: "How a scoped Pro process can define approved tasks, lead updates, and reminders."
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
  callerRole: "Call Intake Specialist" | "AI Receptionist";
  workerRoles: string[];
  workers: ReturnType<typeof getWorkerDefinitionsForPackage>;
  /**
   * Internal commercial-control fields. `selfServe`/`commercialStatus` drive
   * which acquisition path (instant checkout vs. a contact/consultation flow)
   * a package uses — see app/actions/checkout.ts's isChargeableStandardPlan
   * equivalent gating. Per the 2026-07-31 customer-facing website doctrine,
   * neither field's value may be rendered as literal availability/readiness
   * copy; only the acquisition-path CTA it selects is customer-facing.
   */
  selfServe: boolean;
  commercialStatus: "managed_release" | "not_for_general_purchase" | "contract_defined";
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
    description: "Your virtual front desk and customer care team — the AI Receptionist and AI Customer Care Representative working together.",
    publicFraming:
      "Standard gives your business a dedicated front desk. The AI Receptionist handles first contact and intake, and the AI Customer Care Representative supports customers after that first conversation with questions and routine resolution.",
    bestFor:
      "Businesses that want a dependable, always-on front desk and customer care team without hiring for the role.",
    helpsWith:
      "Live phone answering, approved question handling, intake detail capture, and consistent customer care after the first conversation.",
    outcome:
      "Customers get an immediate, professional response and ongoing support — your team stays focused on the work itself.",
    // Outcome bullets only. The Workers themselves are listed once per page by
    // the shared roster component -- repeating them here produced the same
    // names three times on one card.
    features: [
      "Every call answered using your approved business information",
      "Caller details, service needs, and urgency captured on every conversation",
      "Customer questions handled consistently after that first contact",
      "Managed review and testing before anything goes live"
    ],
    callerRole: "AI Receptionist",
    workerRoles: getWorkerDefinitionsForPackage("standard").map((worker) => worker.publicTitle),
    workers: getWorkerDefinitionsForPackage("standard"),
    selfServe: true,
    commercialStatus: "managed_release",
    recommendationTag: "Complete front-desk team",
    recommendationWhy:
      "Choose Standard for a dedicated two-Worker front desk and customer care team handling first contact through routine resolution."
  },
  {
    slug: "pro",
    name: "Pro",
    setup: "$799 setup",
    monthly: "$1,499/mo",
    description: "Your complete virtual front office — five Workers covering intake, care, follow-up, administration, and service coordination.",
    publicFraming:
      "Pro includes everything in Standard plus the AI Follow-Up Representative, AI Office Manager, and AI Dispatcher — a full front-office team covering the customer relationship from first contact through completed work.",
    bestFor:
      "Growing businesses that want a complete operating team: front desk, customer care, follow-up, administration, and service coordination.",
    helpsWith:
      "Everything in Standard, plus organized follow-up on open conversations, coordinated administrative tasks and handoffs, and service dispatch and coordination.",
    outcome:
      "Nothing falls through the cracks — every stage from first contact to completed work has an owner.",
    features: [
      "Everything in Standard",
      "Open conversations tracked until they reach a clear outcome",
      "Tasks, records, approvals, and reminders kept moving between people",
      "Service requests organized by urgency, assignment, and next step"
    ],
    callerRole: "AI Receptionist",
    workerRoles: getWorkerDefinitionsForPackage("pro").map((worker) => worker.publicTitle),
    workers: getWorkerDefinitionsForPackage("pro"),
    selfServe: false,
    commercialStatus: "not_for_general_purchase",
    recommendationTag: "Complete five-role team",
    recommendationWhy:
      "Choose Pro for the complete five-Worker operating team, starting with a consultation to scope your setup."
  },
  {
    slug: "enterprise",
    name: "Enterprise",
    setup: "Custom",
    monthly: "Contact Sales",
    description: "A custom commercial path for centralized, multi-location, or integration-heavy operations.",
    publicFraming:
      "Enterprise scopes Worker responsibilities, integrations, and commercial terms to your organization's structure — centralized governance, custom integrations, and dedicated implementation.",
    bestFor:
      "Organizations that need centralized cross-location governance, custom integrations, or nonstandard operating requirements — not simply larger organizations or multi-location businesses by default.",
    helpsWith:
      "Centralized governance, location coverage, reporting, integrations, and dedicated implementation, scoped to your organization.",
    outcome:
      "A scoped, custom-implemented deployment built around how your organization actually operates.",
    // Enterprise scope is defined in a written engagement, so these describe
    // how the engagement works rather than implying an automatic Worker roster.
    features: [
      "Worker responsibilities scoped to your organization in writing",
      "Centralized governance and reporting across locations",
      "Custom integrations and dedicated implementation",
      "Terms and scope confirmed in writing before anything is charged"
    ],
    callerRole: "AI Receptionist",
    workerRoles: getWorkerDefinitionsForPackage("enterprise").map((worker) => worker.publicTitle),
    workers: getWorkerDefinitionsForPackage("enterprise"),
    // Enterprise is a scoped commercial engagement, not self-serve checkout — a
    // multi-location or corporate customer is never required to land here.
    selfServe: false,
    commercialStatus: "contract_defined",
    recommendationTag: "Centralized or custom operations",
    recommendationWhy:
      "Choose Enterprise when the organization needs centralized, custom, cross-location, or integration-heavy capabilities — not merely because it is a corporation or has multiple locations."
  }
];

export function getPricingPlan(slug: PlanSlug): ProductPlan | undefined {
  return pricingPlans.find((plan) => plan.slug === slug);
}
import { getWorkerDefinitionsForPackage } from "@/lib/workers/registry";
