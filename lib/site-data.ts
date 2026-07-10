export const solutionItems = [
  {
    slug: "communication-hub",
    title: "Missed Call & Message Handling",
    description: "Capture calls, texts, forms, and messages so no customer request goes unnoticed when your team is busy.",
    helps: "Busy teams that need every customer request organized, routed, and easy to follow up on.",
    capabilities: ["Missed call follow-up", "Message organization", "Request capture", "Team notifications"],
    profileConnection: "Uses your approved business hours, service details, contact preferences, and handoff rules.",
    tiers: ["Standard", "Pro", "Pro+"]
  },
  {
    slug: "ai-front-desk",
    title: "After-Hours & Lead Requests",
    description: "Give new customers a faster first response when your team is in the field, off hours, or unavailable.",
    helps: "Businesses that miss revenue when the phone is busy, after-hours, or the team is short-staffed.",
    capabilities: ["After-hours intake", "Lead capture", "Urgent escalations", "Appointment requests"],
    profileConnection: "Uses reviewed business details so answers and routing stay consistent before activation.",
    tiers: ["Pro", "Pro+"]
  },
  {
    slug: "ai-business-operations",
    title: "Follow-Up & Team Handoffs",
    description: "Turn customer conversations into clear next steps, reminders, assignments, and status updates for your team.",
    helps: "Teams that need cleaner follow-up without adding another complicated workflow tool.",
    capabilities: ["Follow-up reminders", "Lead next steps", "Team assignments", "Operational alerts"],
    profileConnection: "Uses setup rules to decide what should become a task, notification, or review item.",
    tiers: ["Pro+"]
  }
];

export const industryItems = [
  {
    slug: "restoration",
    title: "Restoration",
    description: "Respond quickly to urgent water, fire, mold, and storm requests while keeping the team informed.",
    useCases: ["Emergency intake", "Job detail capture", "Team dispatch alerts", "Insurance follow-up"]
  },
  {
    slug: "hvac",
    title: "HVAC",
    description: "Capture service calls and equipment inquiries faster so no request sits unanswered during peak season.",
    useCases: ["Service call intake", "After-hours emergencies", "Estimate requests", "Team dispatch"]
  },
  {
    slug: "plumbing",
    title: "Plumbing",
    description: "Handle urgent calls and new service requests without missing a lead while the team is already on a job.",
    useCases: ["Emergency call capture", "Service scheduling", "Lead follow-up", "Team notifications"]
  },
  {
    slug: "roofing",
    title: "Roofing",
    description: "Capture storm damage calls, estimate requests, and insurance inquiries before they go to a competitor.",
    useCases: ["Storm damage intake", "Estimate follow-up", "Insurance coordination", "Lead routing"]
  },
  {
    slug: "electrical",
    title: "Electrical",
    description: "Respond to service calls, permit questions, and upgrade requests without adding office overhead.",
    useCases: ["Service request intake", "After-hours emergencies", "Job follow-up", "Team alerts"]
  },
  {
    slug: "cleaning-services",
    title: "Cleaning Services",
    description: "Organize new booking requests, recurring customer questions, and team scheduling follow-up.",
    useCases: ["Booking requests", "Quote follow-up", "Customer communications", "Scheduling reminders"]
  },
  {
    slug: "landscaping",
    title: "Landscaping",
    description: "Capture seasonal service requests, estimates, and maintenance inquiries when the crew is in the field.",
    useCases: ["Estimate requests", "Service inquiries", "After-hours lead capture", "Team scheduling"]
  },
  {
    slug: "pest-control",
    title: "Pest Control",
    description: "Handle new service calls and recurring customer questions without letting urgent requests wait.",
    useCases: ["Service call intake", "Urgent request routing", "Customer follow-up", "Appointment coordination"]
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
    useCases: ["Quote requests", "Emergency routing", "Photo collection", "Service reminders"]
  },
  {
    slug: "mobile-service-teams",
    title: "Mobile Service Teams",
    description: "Keep field teams informed and customers updated when the office is not always reachable.",
    useCases: ["Field team alerts", "Customer updates", "Job assignment", "After-hours intake"]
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
    description: "How faster first response, routing, scheduling, and escalation support a busy team."
  },
  {
    slug: "ai-business-operations-guide",
    title: "Follow-Up Organization Guide",
    description: "How routine conversations become tasks, lead updates, and reminders."
  }
];

export const pricingPlans = [
  {
    name: "Standard",
    setup: "$0 setup",
    monthly: "$399/mo",
    description: "For businesses that need missed requests captured and routed without extra complexity.",
    features: ["Missed call follow-up", "Lead capture", "Missed-text follow-up", "Team notifications", "Managed setup"],
    selfServe: true
  },
  {
    name: "Pro",
    setup: "$299 setup",
    monthly: "$599/mo",
    description: "For teams that need stronger lead follow-up, scheduling support, and clear handoffs.",
    features: ["All of Standard", "AI Front Desk customer question handling", "Scheduling requests", "Lead routing", "Escalation support"],
    selfServe: true
  },
  {
    name: "Pro+",
    setup: "$799 setup",
    monthly: "$1,499/mo",
    description: "For growing businesses with more locations, more handoffs, and higher support needs.",
    features: ["All of Pro", "Task organization", "Operational reporting", "Priority support", "Advanced routing rules"],
    // Pro+ involves multi-location/custom routing scoping, so it's contact-gated
    // before payment — not self-serve checkout. This does not change how it's
    // reviewed after payment: the same managed review/activation pipeline
    // applies to every tier (see docs/customer-activation-checklist.md).
    selfServe: false
  }
];
