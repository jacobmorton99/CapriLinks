export const solutionItems = [
  {
    slug: "communication-hub",
    title: "Missed Call & Message Handling",
    description: "Capture missed calls and supported messages so customer requests stay visible when your team is busy.",
    helps: "Busy teams that need every customer request organized, routed, and easy to follow up on.",
    capabilities: ["Missed-call intake", "Message organization", "Request capture", "Team notifications"],
    profileConnection: "Uses your approved business hours, service details, contact preferences, and handoff rules.",
    tiers: ["Standard", "Pro", "Pro+"]
  },
  {
    slug: "ai-front-desk",
    title: "After-Hours & Lead Requests",
    description: "Give new customers a faster first response when your team is in the field, off hours, or unavailable.",
    helps: "Businesses that miss revenue when the phone is busy, after-hours, or the team is short-staffed.",
    capabilities: ["Live approved intake", "Lead capture", "Urgency capture", "Human handoff support"],
    profileConnection: "Uses reviewed business details so answers and routing stay consistent before activation.",
    tiers: ["Pro", "Pro+"]
  },
  {
    slug: "ai-business-operations",
    title: "Follow-Up & Team Handoffs",
    description: "Scope approved follow-up, reminders, tasks, updates, and handoffs after a customer conversation.",
    helps: "Teams that need cleaner follow-up without adding another complicated workflow tool.",
    capabilities: ["Approved reminders", "Lead next steps", "Coordinated tasks", "Scoped updates"],
    profileConnection: "Uses setup rules to decide what should become a task, notification, or review item.",
    tiers: ["Pro+"]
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
    description: "How a scoped Pro+ process can define approved tasks, lead updates, and reminders."
  }
];

export type PlanSlug = "standard" | "pro" | "pro_plus";

export type ProductPlan = {
  slug: PlanSlug;
  name: "Standard" | "Pro" | "Pro+";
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
  selfServe: boolean;
  recommendationTag: string;
  recommendationWhy: string;
};

/** Public presentation data only. Runtime access remains database-entitlement driven. */
export const pricingPlans: ProductPlan[] = [
  {
    slug: "standard",
    name: "Standard",
    setup: "$0 setup",
    monthly: "$399/mo",
    description: "For businesses that need a dependable response after the team misses a call.",
    publicFraming:
      "Answers after the team misses the call, collects callback essentials, and creates an organized lead.",
    bestFor:
      "Service businesses that need missed calls turned into clear callback requests without adding a full live receptionist.",
    helpsWith:
      "Missed-call intake, callback details, basic urgency, organized lead context, and team notification.",
    outcome:
      "A caller knows the request was captured, and the team receives the essentials needed to call back.",
    features: [
      "Missed-call voice intake",
      "Name, callback number, and reason for calling",
      "Service, location, and basic urgency capture",
      "Organized lead and conversation history",
      "Team notification and managed activation"
    ],
    callerRole: "Call Intake Specialist",
    workerRoles: ["Call Intake Specialist", "Customer Response Specialist", "Lead Coordinator"],
    selfServe: true,
    recommendationTag: "Focused missed-call coverage",
    recommendationWhy:
      "Choose Standard when your team will handle the callback and needs CapriLinks to capture the essentials after an unanswered call."
  },
  {
    slug: "pro",
    name: "Pro",
    setup: "$299 setup",
    monthly: "$599/mo",
    description: "For teams that want an AI Receptionist to answer live and move each caller toward the right next step.",
    publicFraming:
      "Answers live as the AI Receptionist, handles approved questions and service intake, qualifies the opportunity, and routes the caller toward the right next step.",
    bestFor:
      "Busier service teams that need approved answers, deeper intake, qualification, and a clear human handoff.",
    helpsWith:
      "Live answering, approved business questions, service intake, urgency and fit, routing, and handoff.",
    outcome:
      "More callers receive an immediate, business-approved response and a clear path to the right person.",
    features: [
      "Everything in Standard",
      "Live AI Receptionist",
      "Approved question and service intake handling",
      "Deeper qualification, urgency, and fit",
      "Routing and human handoff support"
    ],
    callerRole: "AI Receptionist",
    workerRoles: [
      "AI Receptionist",
      "Customer Service Representative",
      "Lead Specialist",
      "Dispatcher"
    ],
    selfServe: true,
    recommendationTag: "Live conversation handling",
    recommendationWhy:
      "Choose Pro when callers need approved answers and qualification before your team takes over."
  },
  {
    slug: "pro_plus",
    name: "Pro+",
    setup: "$799 setup",
    monthly: "$1,499/mo",
    monthlyPrefix: "From",
    description: "For teams that need approved follow-through after the conversation, scoped around their operating process.",
    publicFraming:
      "Continues approved work after the conversation with follow-up, reminders, scheduling support, CRM support, updates, tasks, and coordinated handoffs.",
    bestFor:
      "Growing or multi-location teams with repeatable follow-up, scheduling, CRM, and handoff requirements.",
    helpsWith:
      "Approved follow-up, reminders, scheduling support, CRM support, task coordination, and repeatable handoffs.",
    outcome:
      "Customer conversations can continue into an agreed operating workflow while people retain approval over commitments.",
    features: [
      "Everything in Pro",
      "Approved follow-up and reminders",
      "Scheduling and CRM support",
      "Updates, tasks, and coordinated handoffs",
      "Scoped workflows and custom-integration review"
    ],
    callerRole: "AI Receptionist",
    workerRoles: [
      "Scheduling Coordinator",
      "Follow-Up Specialist",
      "CRM Specialist",
      "Operations Coordinator"
    ],
    // Pro+ involves multi-location/custom routing scoping, so it's contact-gated
    // before payment — not self-serve checkout. This does not change how it's
    // reviewed after payment: the same managed review/activation pipeline
    // applies to every tier (see docs/customer-activation-checklist.md).
    selfServe: false,
    recommendationTag: "Scoped operational follow-through",
    recommendationWhy:
      "Choose Pro+ when approved work must continue after the call and the exact workflow should be scoped with CapriLinks first."
  }
];

export function getPricingPlan(slug: PlanSlug) {
  return pricingPlans.find((plan) => plan.slug === slug)!;
}
