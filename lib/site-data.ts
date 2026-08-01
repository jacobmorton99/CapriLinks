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
  selfServe: boolean;
  commercialStatus: "managed_release" | "not_for_general_purchase" | "contract_defined";
  availabilityHeadline: string;
  availabilityDetail: string;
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
    description: "A founding managed AI Receptionist release. Standard's canonical roster has two roles, but only the AI Receptionist is currently available.",
    publicFraming:
      "Standard's canonical roster contains the AI Receptionist and AI Customer Care Representative. The AI Receptionist is currently available through managed activation. Customer Care is planned and not currently available.",
    bestFor:
      "Businesses that want the current managed AI Receptionist service and understand that Customer Care remains a planned roster role.",
    helpsWith:
      "A verified inbound phone path, approved question handling, intake detail capture, and saved call records through the AI Receptionist.",
    outcome:
      "The customer purchases the current managed AI Receptionist service, not two operating Worker runtimes. External business actions remain with the team.",
    features: [
      "Canonical roster: AI Receptionist and AI Customer Care Representative",
      "Current release: AI Receptionist through managed activation",
      "AI Customer Care Representative is planned and not currently available",
      "Verified inbound phone intake using approved business information",
      "No connected booking, transfer, lead-creation, or staff-notification tools"
    ],
    callerRole: "AI Receptionist",
    workerRoles: getWorkerDefinitionsForPackage("standard").map((worker) => worker.publicTitle),
    workers: getWorkerDefinitionsForPackage("standard"),
    selfServe: true,
    commercialStatus: "managed_release",
    availabilityHeadline: "1 Worker currently available · 1 Worker planned",
    availabilityDetail: "AI Receptionist is currently available through managed activation. AI Customer Care Representative is planned and not currently available.",
    recommendationTag: "Managed AI Receptionist release",
    recommendationWhy:
      "Choose Standard only for the current managed AI Receptionist service. Customer Care remains part of the canonical roster but is not an operating runtime today."
  },
  {
    slug: "pro",
    name: "Pro",
    setup: "General purchase unavailable",
    monthly: "Not currently available",
    description: "A future five-Worker virtual front-office roster. Only the AI Receptionist is currently available; four Workers are planned.",
    publicFraming:
      "Pro preserves the canonical five-Worker roster: the two Standard roles plus Follow-Up, Office Manager, and Dispatcher. Only the AI Receptionist is currently available through managed activation. The other four Workers are planned, and Pro is not currently available for general purchase.",
    bestFor:
      "Businesses evaluating the future five-role operating model and willing to register interest while Pro remains unavailable for general purchase.",
    helpsWith:
      "Defining future ownership for customer care, pending conversations, digital administration, and service coordination without representing those planned Workers as operational.",
    outcome:
      "The Pro roster documents a future operating model; it does not provide four additional production Worker runtimes today.",
    features: [
      "Canonical roster: all five Workers",
      "1 Worker currently available: AI Receptionist",
      "4 Workers planned: Customer Care, Follow-Up, Office Manager, and Dispatcher",
      "No additional production Worker runtime is offered today",
      "Pro is not currently available for general purchase"
    ],
    callerRole: "AI Receptionist",
    workerRoles: getWorkerDefinitionsForPackage("pro").map((worker) => worker.publicTitle),
    workers: getWorkerDefinitionsForPackage("pro"),
    selfServe: false,
    commercialStatus: "not_for_general_purchase",
    availabilityHeadline: "1 Worker currently available · 4 Workers planned",
    availabilityDetail: "AI Receptionist is the only currently available Worker. Customer Care, Follow-Up, Office Manager, and Dispatcher are planned. Pro is not currently available for general purchase.",
    recommendationTag: "Not currently available",
    recommendationWhy:
      "Register interest in Pro if the future five-role ownership model fits your needs. General purchase and the four planned runtimes are not available today."
  },
  {
    slug: "enterprise",
    name: "Enterprise",
    setup: "Custom",
    monthly: "Contact Sales",
    description: "The custom commercial path for centralized, multi-location, or integration-heavy operations.",
    publicFraming:
      "Enterprise is a contract-defined path. Canonical roster ownership, production availability, integrations, activation, and pricing are scoped and confirmed in writing; no roster role is represented as operational by default.",
    bestFor:
      "Organizations that need centralized cross-location governance, custom integrations, or nonstandard operating requirements — not simply larger organizations or multi-location businesses by default.",
    helpsWith:
      "Defining requirements for centralized governance, location coverage, reporting, integrations, and implementation before any capability is commercially promised.",
    outcome:
      "A written scope distinguishes canonical roster roles, production availability, and customer-specific activation before purchase.",
    features: [
      "Canonical roster based on the five-Worker model",
      "Worker availability confirmed in the written scope",
      "Location governance, reporting, and integrations defined before purchase",
      "Customer activation confirmed only after implementation and verification",
      "Scoped and quoted — no fixed public feature commitment"
    ],
    callerRole: "AI Receptionist",
    workerRoles: getWorkerDefinitionsForPackage("enterprise").map((worker) => worker.publicTitle),
    workers: getWorkerDefinitionsForPackage("enterprise"),
    // Enterprise is a scoped commercial engagement, not self-serve checkout — a
    // multi-location or corporate customer is never required to land here. Standard
    // remains the current managed release; Pro stays unavailable for general purchase.
    selfServe: false,
    commercialStatus: "contract_defined",
    availabilityHeadline: "Contract-defined roster and availability",
    availabilityDetail: "Enterprise responsibilities, availability, integrations, and commercial terms are defined only in a confirmed engagement.",
    recommendationTag: "Centralized or custom operations",
    recommendationWhy:
      "Choose Enterprise when the organization needs centralized, custom, cross-location, or integration-heavy capabilities — not merely because it is a corporation or has multiple locations."
  }
];

export function getPricingPlan(slug: PlanSlug): ProductPlan | undefined {
  return pricingPlans.find((plan) => plan.slug === slug);
}
import { getWorkerDefinitionsForPackage } from "@/lib/workers/registry";
