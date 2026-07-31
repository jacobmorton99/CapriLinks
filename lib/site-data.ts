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
    description: "The managed AI front desk — approved live answering and intake for new customers, plus care for customers already on the books.",
    publicFraming:
      "Answers an approved inbound phone path, handles approved questions, collects and qualifies the request, supports configured booking or handoff, and notifies your team — then helps customers already in the business within the responsibilities approved during setup.",
    bestFor:
      "Businesses that serve customers and need dependable inbound response and intake for new contacts, plus approved support for customers already on the books.",
    helpsWith:
      "Approved live answering, service intake, qualification, configured booking or handoff, team notification, and post-booking customer care.",
    outcome:
      "New and existing customers receive a prompt, business-approved response instead of depending on an owner or technician to interrupt active work.",
    features: [
      "Live AI Receptionist for an approved inbound phone path",
      "Approved question answering and service intake",
      "Qualification, configured booking, and routing or transfer",
      "Lead and customer record creation, team notification",
      "AI Customer Care Representative for existing customers",
      "Additional messaging channels scoped separately"
    ],
    callerRole: "AI Receptionist",
    workerRoles: getWorkerDefinitionsForPackage("standard").map((worker) => worker.publicTitle),
    workers: getWorkerDefinitionsForPackage("standard"),
    selfServe: true,
    recommendationTag: "Full front-desk coverage",
    recommendationWhy:
      "Choose Standard when you need consistent inbound response and customer care without ongoing follow-up automation or CRM and dispatch coordination."
  },
  {
    slug: "pro",
    name: "Pro",
    setup: "$799 setup",
    monthly: "$1,499/mo",
    description: "The AI Operations Team — everything in Standard, plus follow-up, CRM, task, and dispatch coordination that keeps work moving after the conversation.",
    publicFraming:
      "Everything in Standard, plus configured follow-up and reactivation outreach, supported CRM and pipeline updates, task and reminder coordination, and approved dispatch and urgency routing.",
    bestFor:
      "Growing businesses that need leads and customer work actively moved forward after the first conversation through approved follow-up and connected operating paths.",
    helpsWith:
      "Lead and customer follow-up, reactivation, supported CRM updates, pipeline movement, task coordination, and approved dispatch routing.",
    outcome:
      "Customers and opportunities keep moving toward booking and completion instead of going quiet after the first conversation.",
    features: [
      "Everything in Standard",
      "AI Follow-Up Representative — reactivation, no-response and no-show recovery",
      "AI Office Manager — supported CRM updates, pipeline, tasks, reminders",
      "AI Dispatcher — approved urgency, routing, and escalation support",
      "Connections and actions verified during managed activation"
    ],
    callerRole: "AI Receptionist",
    workerRoles: getWorkerDefinitionsForPackage("pro").map((worker) => worker.publicTitle),
    workers: getWorkerDefinitionsForPackage("pro"),
    selfServe: true,
    recommendationTag: "Follow-through and operations",
    recommendationWhy:
      "Choose Pro when your team needs help moving leads, jobs, and follow-up forward — not just answering the front desk."
  },
  {
    slug: "enterprise",
    name: "Enterprise",
    setup: "Custom",
    monthly: "Contact Sales",
    description: "The custom commercial path for centralized, multi-location, or integration-heavy operations.",
    publicFraming:
      "Centralized multi-location management, custom Worker responsibilities, advanced integrations, consolidated billing and reporting, and dedicated implementation — scoped and quoted, not self-serve.",
    bestFor:
      "Organizations that need centralized cross-location governance, custom integrations, or nonstandard operating requirements — not simply larger organizations or multi-location businesses by default.",
    helpsWith:
      "Central corporate governance, shared knowledge with location overrides, cross-location analytics, consolidated billing, dedicated implementation, and custom reporting.",
    outcome:
      "Complex, multi-step, or multi-location operations get a scoped, custom-implemented deployment instead of forcing Standard or Pro to stretch beyond one location's configuration.",
    features: [
      "Everything in Pro, per location",
      "Centralized multi-location governance and reporting",
      "Custom Worker responsibilities and advanced integrations",
      "Consolidated billing and dedicated implementation",
      "Scoped and quoted — no fixed public feature commitment"
    ],
    callerRole: "AI Receptionist",
    workerRoles: getWorkerDefinitionsForPackage("enterprise").map((worker) => worker.publicTitle),
    workers: getWorkerDefinitionsForPackage("enterprise"),
    // Enterprise is a scoped commercial engagement, not self-serve checkout — a
    // multi-location or corporate customer is never required to land here; Standard
    // and Pro remain available per location. See reconciliation doc §2.
    selfServe: false,
    recommendationTag: "Centralized or custom operations",
    recommendationWhy:
      "Choose Enterprise when the organization needs centralized, custom, cross-location, or integration-heavy capabilities — not merely because it is a corporation or has multiple locations."
  }
];

export function getPricingPlan(slug: PlanSlug): ProductPlan | undefined {
  return pricingPlans.find((plan) => plan.slug === slug);
}
import { getWorkerDefinitionsForPackage } from "@/lib/workers/registry";
