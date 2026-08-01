import type { PlanSlug } from "@/lib/site-data";

export type WorkerRuntimeType = "vapi_dynamic_voice" | "server_workflow" | "human_assisted_workflow";
export type WorkerBuildStatus = "ready_for_testing" | "not_started";
export type WorkerOwnerTeam = "voice_platform" | "customer_operations" | "revenue_operations" | "business_operations";

/**
 * One concrete, plain-language operational requirement for a Worker.
 * `verified: true` means this has been directly confirmed against the current
 * implementation (not aspirational) — flip it back to false the moment the
 * underlying code no longer makes it true. This is deliberately separate from
 * "proven live," which is never a static claim — see provenLive in
 * lib/workers/queries.ts, computed fresh from real role_lab_runs data on
 * every admin page load.
 */
export type OperationalCheck = {
  label: string;
  verified: boolean;
};

export type WorkerDefinition = {
  packageId: PlanSlug;
  roleId: string;
  publicTitle: string;
  plainDescription: string;
  roleOrder: number;
  callerFacing: boolean;
  runtimeType: WorkerRuntimeType;
  runtimeComponent: string;
  agentId: string | null;
  modelPolicy: "configured_by_runtime" | "deterministic_only" | "human_approval_required";
  promptVersion: string | null;
  allowedTools: readonly string[];
  prohibitedCapabilities: readonly string[];
  defaultOwnerTeam: WorkerOwnerTeam;
  /**
   * Internal build-status tracking only (admin surfaces — /admin/workers,
   * /admin/role-lab). Per the 2026-07-31 customer-facing website doctrine
   * (docs/caprilinks-worker-capability-matrix-2026-07-31.md), this field must
   * never drive customer-facing copy, labels, or UI. Customer-facing surfaces
   * present the canonical roster as CapriLinks' complete product; only
   * publicClaim/responsibilities/limitations below may reach that audience.
   */
  currentStatus: WorkerBuildStatus;
  requiredSetup: readonly string[];
  testRoute: string;
  completionRequirements: readonly OperationalCheck[];
  /** The approved, customer-facing claim the website/portal may make about this Worker. */
  publicClaim: string;
  /**
   * Whether this entry is one of the five founder-locked canonical customer-facing Workers
   * (docs/caprilinks-phase0-reconciliation-2026-07.md §3) or a legacy internal capability
   * identifier kept only so real, tested, database-keyed code (Role Lab runs, incident
   * tracking, the /my-ai-workers customer routes) does not break. Legacy entries are never
   * shown in public package rosters — see getWorkerDefinitionsForPackage.
   */
  isCanonical: boolean;
  /**
   * One short "owns X" statement naming the area of the business this Worker is
   * responsible for. Canonical Workers only — legacy entries are never rendered
   * publicly so they carry no ownership statement.
   */
  ownershipStatement?: string;
  /**
   * The focused list of responsibilities CapriLinks presents for this Worker as
   * part of the complete product. Canonical Workers only.
   */
  responsibilities?: readonly string[];
  /**
   * Accuracy-rule boundaries only — concrete things this Worker does not do
   * (unsupported integrations, autonomous actions requiring human approval,
   * scope outside its role). Never an implementation-status or rollout
   * disclosure. Canonical Workers only.
   */
  limitations?: readonly string[];
};

export const CALL_INTAKE_ROLE_ID = "standard.call_intake_specialist";

const STANDARD_PROHIBITIONS = [
  "live_answering",
  "faq_answering",
  "pricing_commitment",
  "diagnosis",
  "scheduling",
  "transfer_call",
  "lead_creation",
  "team_notification"
] as const;

/**
 * Approved public Worker catalog. This is presentation and ownership truth;
 * runtime access still comes from exact location-scoped subscriptions and
 * activated services. Only the Call Intake Specialist / canonical AI Receptionist
 * has active build work — see currentStatus, an internal-only field never
 * surfaced in customer-facing copy.
 *
 * Canonical Worker structure locked 2026-07-27 (docs/caprilinks-phase0-reconciliation-2026-07.md),
 * superseding the eleven-role model locked 2026-07-14
 * (docs/caprilinks-worker-naming-authority-2026-07.md). Public presentation of the
 * canonical roster (ownershipStatement/publicClaim/responsibilities/limitations)
 * follows the 2026-07-31 customer-facing website doctrine: the website presents
 * CapriLinks as one complete product, not a build-progress dashboard — see
 * docs/caprilinks-worker-capability-matrix-2026-07-31.md for the evidence backing
 * each claim and currentStatus for real internal build state. Legacy entries below
 * are retained, unrenamed, because lib/workers/queries.ts keys real
 * role_lab_runs/incident data to their exact roleId, and
 * app/(customer)/(product)/my-ai-workers/call-intake-specialist/page.tsx keys off
 * standard.call_intake_specialist by exact string. Do not delete or rename a legacy
 * roleId without first migrating those consumers.
 */
export const workerRegistry = [
  // ---------------------------------------------------------------------
  // Canonical Workers (isCanonical: true) — the five founder-locked
  // customer-facing roles. getWorkerDefinitionsForPackage serves these.
  // ---------------------------------------------------------------------
  {
    packageId: "standard",
    roleId: "standard.ai_receptionist",
    publicTitle: "AI Receptionist",
    plainDescription:
      "Serves as the front desk for the business, understands why the customer is reaching out, provides approved information, gathers the necessary details, and directs the conversation toward the appropriate next step.",
    roleOrder: 1,
    callerFacing: true,
    runtimeType: "vapi_dynamic_voice",
    runtimeComponent: "communications.vapi.inbound_call",
    agentId: "vapi.dynamic.call_intake",
    modelPolicy: "configured_by_runtime",
    promptVersion: "call-intake-v1",
    allowedTools: [],
    // Real today: the live Vapi runtime this Worker inherits still enforces the narrower
    // missed-call-only boundary. The canonical responsibility above is the target; the
    // compiler rewrite that lifts these prohibitions to match it is Phase 2 work
    // (docs/caprilinks-phase0-reconciliation-2026-07.md §9), not part of this reconciliation.
    prohibitedCapabilities: STANDARD_PROHIBITIONS,
    defaultOwnerTeam: "voice_platform",
    currentStatus: "ready_for_testing",
    requiredSetup: ["approved_profile", "active_standard_service", "verified_missed_call_route"],
    testRoute: "/admin/role-lab",
    completionRequirements: [
      { label: "Only answers after the business misses the call", verified: true },
      { label: "Uses the current approved profile", verified: true },
      { label: "Stays inside today's boundaries (no FAQs, pricing, scheduling) pending Phase 2 compiler work", verified: true },
      { label: "Saves the transcript and call details", verified: true },
      { label: "Admin and customer see the same call record", verified: true },
      { label: "Live answering, qualification, booking, and transfer (canonical scope)", verified: false }
    ],
    publicClaim:
      "Serves as the front desk for the business, understands why the customer is reaching out, provides approved information, gathers the necessary details, and directs the conversation toward the appropriate next step.",
    isCanonical: true,
    ownershipStatement: "Owns first contact and intake.",
    responsibilities: [
      "Answers a verified inbound phone path with the approved greeting",
      "Uses the active, approved business profile for supported questions",
      "Captures callback, service, location, urgency, and qualification details",
      "Saves the transcript, summary, and call-intake record"
    ],
    limitations: [
      "No external action tools are connected, so it does not transfer calls, book appointments, create leads, or notify staff on its own",
      "Pricing, availability, diagnoses, commitments, and exceptions stay with an authorized person"
    ]
  },
  {
    packageId: "standard",
    roleId: "standard.ai_customer_care_representative",
    publicTitle: "AI Customer Care Representative",
    plainDescription:
      "Supports customers after the initial interaction by helping them understand services, policies, requests, and next steps while preserving context and escalating matters that require the team.",
    roleOrder: 2,
    callerFacing: false,
    runtimeType: "server_workflow",
    runtimeComponent: "unimplemented.customer_care",
    agentId: null,
    modelPolicy: "deterministic_only",
    promptVersion: null,
    allowedTools: [],
    prohibitedCapabilities: ["production_execution"],
    defaultOwnerTeam: "customer_operations",
    currentStatus: "not_started",
    requiredSetup: [],
    testRoute: "/admin/role-lab",
    completionRequirements: [],
    publicClaim:
      "Supports customers after the initial interaction by helping them understand services, policies, requests, and next steps while preserving context and escalating matters that require the team.",
    isCanonical: true,
    ownershipStatement: "Owns customer questions and routine resolution.",
    responsibilities: [
      "Answers approved questions about services, policies, and next steps",
      "Uses the same call and intake context captured by the AI Receptionist",
      "Escalates matters that need a person on your team"
    ],
    limitations: [
      "Does not make pricing, contract, refund, or exception decisions — those stay with an authorized person",
      "Operates within the same approved business profile and setup rules as the rest of your package"
    ]
  },
  {
    packageId: "pro",
    roleId: "pro.ai_follow_up_representative",
    publicTitle: "AI Follow-Up Representative",
    plainDescription:
      "Keeps leads, customers, estimates, requests, and pending decisions from being forgotten by maintaining organized follow-through until there is a clear outcome or team handoff.",
    roleOrder: 1,
    callerFacing: false,
    runtimeType: "human_assisted_workflow",
    runtimeComponent: "unimplemented.follow_up",
    agentId: null,
    modelPolicy: "human_approval_required",
    promptVersion: null,
    allowedTools: [],
    prohibitedCapabilities: ["production_execution", "irreversible_action_without_approval"],
    defaultOwnerTeam: "business_operations",
    currentStatus: "not_started",
    requiredSetup: [],
    testRoute: "/admin/role-lab",
    completionRequirements: [],
    publicClaim:
      "Keeps leads, customers, estimates, requests, and pending decisions from being forgotten by maintaining organized follow-through until there is a clear outcome or team handoff.",
    isCanonical: true,
    ownershipStatement: "Owns conversations still waiting for an outcome.",
    responsibilities: [
      "Tracks open conversations, estimates, and requests until they reach an outcome",
      "Sends approved follow-up and reminders within your configured rules",
      "Hands off to your team when a decision or exception is needed"
    ],
    limitations: [
      "Does not make unsupervised commitments, refunds, or contract changes",
      "Follow-up cadence and channels are configured within your approved setup"
    ]
  },
  {
    packageId: "pro",
    roleId: "pro.ai_office_manager",
    publicTitle: "AI Office Manager",
    plainDescription:
      "Coordinates the tasks, records, approvals, reminders, and internal handoffs created by customer activity so important responsibilities do not disappear between people or systems.",
    roleOrder: 2,
    callerFacing: false,
    runtimeType: "human_assisted_workflow",
    runtimeComponent: "unimplemented.office_manager",
    agentId: null,
    modelPolicy: "human_approval_required",
    promptVersion: null,
    allowedTools: [],
    prohibitedCapabilities: ["production_execution", "irreversible_action_without_approval"],
    defaultOwnerTeam: "business_operations",
    currentStatus: "not_started",
    requiredSetup: [],
    testRoute: "/admin/role-lab",
    completionRequirements: [],
    publicClaim:
      "Coordinates the tasks, records, approvals, reminders, and internal handoffs created by customer activity so important responsibilities do not disappear between people or systems.",
    isCanonical: true,
    ownershipStatement: "Owns the administrative flow behind the business.",
    responsibilities: [
      "Organizes tasks, records, and reminders generated by customer activity",
      "Routes approvals and handoffs to the right person on your team",
      "Keeps a consistent record of what happened and what's next"
    ],
    limitations: [
      "Digital coordination only — does not manage a physical office, staff, payroll, purchasing, or vendors",
      "Approvals affecting customers or contracts stay with an authorized person"
    ]
  },
  {
    packageId: "pro",
    roleId: "pro.ai_dispatcher",
    publicTitle: "AI Dispatcher",
    plainDescription:
      "Organizes service requests, assignment details, urgency, scheduling context, updates, and escalations so approved work continues toward the right person and next step.",
    roleOrder: 3,
    callerFacing: false,
    runtimeType: "human_assisted_workflow",
    runtimeComponent: "unimplemented.dispatcher",
    agentId: null,
    // Elevated from the legacy pro.dispatcher's configured_by_runtime policy: this Worker's
    // canonical scope explicitly includes emergency escalation, which falls under the
    // never-invent-safety-guidance hard constraint (project_context memory / vertical
    // review templates). Emergency-adjacent actions require human approval, same as Pro's
    // other back-office Workers, not the looser policy dispatch previously had.
    modelPolicy: "human_approval_required",
    promptVersion: null,
    allowedTools: [],
    prohibitedCapabilities: ["production_execution", "irreversible_action_without_approval"],
    defaultOwnerTeam: "customer_operations",
    currentStatus: "not_started",
    requiredSetup: [],
    testRoute: "/admin/role-lab",
    completionRequirements: [],
    publicClaim:
      "Organizes service requests, assignment details, urgency, scheduling context, updates, and escalations so approved work continues toward the right person and next step.",
    isCanonical: true,
    ownershipStatement: "Owns the movement of service work.",
    responsibilities: [
      "Organizes service requests by urgency, location, and scheduling context",
      "Prepares assignment details for the right person on your team",
      "Tracks status updates and escalates exceptions"
    ],
    // Explicit per the Worker/package clarity requirements: do not claim
    // capabilities this Worker does not have.
    limitations: [
      "Does not track technicians in real time, optimize routes, or access live field capacity",
      "Does not integrate with field-service or fleet-management systems unless separately approved",
      "Assignment decisions require human approval, not automatic dispatch"
    ]
  },

  // ---------------------------------------------------------------------
  // Legacy internal capability identifiers (isCanonical: false).
  // Retained unrenamed for real database/route coupling — see file header.
  // Superseded as public-facing identities by the canonical Workers above;
  // mapping recorded in docs/caprilinks-phase0-reconciliation-2026-07.md §3.1.
  // ---------------------------------------------------------------------
  {
    packageId: "standard",
    roleId: CALL_INTAKE_ROLE_ID,
    publicTitle: "Call Intake Specialist",
    plainDescription: "Answers only after your team misses a call and records the essentials for a useful callback.",
    roleOrder: 1,
    callerFacing: true,
    runtimeType: "vapi_dynamic_voice",
    runtimeComponent: "communications.vapi.inbound_call",
    agentId: "vapi.dynamic.call_intake",
    modelPolicy: "configured_by_runtime",
    promptVersion: "call-intake-v1",
    allowedTools: [],
    prohibitedCapabilities: STANDARD_PROHIBITIONS,
    defaultOwnerTeam: "voice_platform",
    currentStatus: "ready_for_testing",
    requiredSetup: ["approved_profile", "active_standard_service", "verified_missed_call_route"],
    testRoute: "/admin/role-lab",
    completionRequirements: [
      { label: "Only answers after the business misses the call", verified: true },
      { label: "Uses the current approved profile", verified: true },
      { label: "Stays inside Standard's boundaries (no FAQs, pricing, scheduling)", verified: true },
      { label: "Saves the transcript and call details", verified: true },
      { label: "Admin and customer see the same call record", verified: true }
    ],
    publicClaim: "Answers after your team misses the call and captures the callback essentials, as part of your managed setup.",
    isCanonical: false
  },
  {
    packageId: "standard",
    roleId: "standard.customer_response_specialist",
    publicTitle: "Customer Response Coordinator",
    plainDescription: "Sends the approved acknowledgment and keeps the customer informed after intake.",
    roleOrder: 2,
    callerFacing: false,
    runtimeType: "server_workflow",
    runtimeComponent: "unimplemented.customer_response",
    agentId: null,
    modelPolicy: "deterministic_only",
    promptVersion: null,
    allowedTools: [],
    prohibitedCapabilities: ["production_execution"],
    defaultOwnerTeam: "customer_operations",
    currentStatus: "not_started",
    requiredSetup: [],
    testRoute: "/admin/role-lab",
    completionRequirements: [],
    publicClaim: "Sends the approved acknowledgment and keeps the customer informed after intake — part of the Standard roster.",
    isCanonical: false
  },
  {
    packageId: "standard",
    roleId: "standard.lead_coordinator",
    publicTitle: "Lead Coordinator",
    plainDescription: "Turns approved intake into organized lead context for the team.",
    roleOrder: 3,
    callerFacing: false,
    runtimeType: "server_workflow",
    runtimeComponent: "unimplemented.lead_coordination",
    agentId: null,
    modelPolicy: "deterministic_only",
    promptVersion: null,
    allowedTools: [],
    prohibitedCapabilities: ["production_execution"],
    defaultOwnerTeam: "revenue_operations",
    currentStatus: "not_started",
    requiredSetup: [],
    testRoute: "/admin/role-lab",
    completionRequirements: [],
    publicClaim: "Turns approved intake into organized lead context for the team — part of the Standard roster.",
    isCanonical: false
  },
  {
    packageId: "pro",
    roleId: "pro.ai_receptionist",
    publicTitle: "AI Receptionist",
    plainDescription: "Legacy Pro-scoped entry, superseded by the canonical standard.ai_receptionist entry above.",
    roleOrder: 4,
    callerFacing: true,
    runtimeType: "server_workflow",
    runtimeComponent: "unimplemented.pro",
    agentId: null,
    modelPolicy: "configured_by_runtime",
    promptVersion: null,
    allowedTools: [],
    prohibitedCapabilities: ["production_execution"],
    defaultOwnerTeam: "customer_operations",
    currentStatus: "not_started",
    requiredSetup: [],
    testRoute: "/admin/role-lab",
    completionRequirements: [],
    publicClaim:
      "Answers live or under approved overflow rules, answers approved questions, and moves the caller to the right next step, as part of your managed setup. Handoff is described as support only.",
    isCanonical: false
  },
  {
    packageId: "pro",
    roleId: "pro.customer_service_representative",
    publicTitle: "Customer Service Representative",
    plainDescription: "Legacy Pro-scoped entry, superseded by the canonical AI Customer Care Representative entry above.",
    roleOrder: 5,
    callerFacing: false,
    runtimeType: "server_workflow",
    runtimeComponent: "unimplemented.pro",
    agentId: null,
    modelPolicy: "configured_by_runtime",
    promptVersion: null,
    allowedTools: [],
    prohibitedCapabilities: ["production_execution"],
    defaultOwnerTeam: "customer_operations",
    currentStatus: "not_started",
    requiredSetup: [],
    testRoute: "/admin/role-lab",
    completionRequirements: [],
    publicClaim: "Approved customer questions may already be answered through your messaging channel.",
    isCanonical: false
  },
  {
    packageId: "pro",
    roleId: "pro.lead_specialist",
    publicTitle: "Lead Specialist",
    plainDescription: "Legacy Pro-scoped entry, superseded by the canonical AI Follow-Up Representative entry above.",
    roleOrder: 6,
    callerFacing: false,
    runtimeType: "server_workflow",
    runtimeComponent: "unimplemented.pro",
    agentId: null,
    modelPolicy: "configured_by_runtime",
    promptVersion: null,
    allowedTools: [],
    prohibitedCapabilities: ["production_execution"],
    defaultOwnerTeam: "customer_operations",
    currentStatus: "not_started",
    requiredSetup: [],
    testRoute: "/admin/role-lab",
    completionRequirements: [],
    publicClaim: "Assesses lead fit — part of the Pro roster.",
    isCanonical: false
  },
  {
    packageId: "pro",
    roleId: "pro.dispatcher",
    publicTitle: "Dispatcher",
    plainDescription: "Legacy Pro-scoped entry, superseded by the canonical AI Dispatcher entry above.",
    roleOrder: 7,
    callerFacing: false,
    runtimeType: "server_workflow",
    runtimeComponent: "unimplemented.pro",
    agentId: null,
    modelPolicy: "configured_by_runtime",
    promptVersion: null,
    allowedTools: [],
    prohibitedCapabilities: ["production_execution"],
    defaultOwnerTeam: "customer_operations",
    currentStatus: "not_started",
    requiredSetup: [],
    testRoute: "/admin/role-lab",
    completionRequirements: [],
    publicClaim: "Routes work to the right person or location — part of the Pro roster.",
    isCanonical: false
  },
  {
    packageId: "pro_plus",
    roleId: "pro_plus.scheduling_coordinator",
    publicTitle: "Scheduling Coordinator",
    plainDescription: "Legacy Pro+-scoped entry, superseded by the canonical AI Dispatcher entry above.",
    roleOrder: 8,
    callerFacing: false,
    runtimeType: "human_assisted_workflow",
    runtimeComponent: "unimplemented.pro_plus",
    agentId: null,
    modelPolicy: "human_approval_required",
    promptVersion: null,
    allowedTools: [],
    prohibitedCapabilities: ["production_execution", "irreversible_action_without_approval"],
    defaultOwnerTeam: "business_operations",
    currentStatus: "not_started",
    requiredSetup: [],
    testRoute: "/admin/role-lab",
    completionRequirements: [],
    publicClaim: "Can capture your preferred appointment time today; booking execution is planned.",
    isCanonical: false
  },
  {
    packageId: "pro_plus",
    roleId: "pro_plus.follow_up_specialist",
    publicTitle: "Follow-Up Coordinator",
    plainDescription: "Legacy Pro+-scoped entry, superseded by the canonical AI Follow-Up Representative entry above.",
    roleOrder: 9,
    callerFacing: false,
    runtimeType: "human_assisted_workflow",
    runtimeComponent: "unimplemented.pro_plus",
    agentId: null,
    modelPolicy: "human_approval_required",
    promptVersion: null,
    allowedTools: [],
    prohibitedCapabilities: ["production_execution", "irreversible_action_without_approval"],
    defaultOwnerTeam: "business_operations",
    currentStatus: "not_started",
    requiredSetup: [],
    testRoute: "/admin/role-lab",
    completionRequirements: [],
    publicClaim: "Continues approved follow-up after the conversation — part of the Pro+ roster.",
    isCanonical: false
  },
  {
    packageId: "pro_plus",
    roleId: "pro_plus.crm_specialist",
    publicTitle: "CRM Specialist",
    plainDescription: "Legacy Pro+-scoped entry, superseded by the canonical AI Office Manager entry above.",
    roleOrder: 10,
    callerFacing: false,
    runtimeType: "human_assisted_workflow",
    runtimeComponent: "unimplemented.pro_plus",
    agentId: null,
    modelPolicy: "human_approval_required",
    promptVersion: null,
    allowedTools: [],
    prohibitedCapabilities: ["production_execution", "irreversible_action_without_approval"],
    defaultOwnerTeam: "business_operations",
    currentStatus: "not_started",
    requiredSetup: [],
    testRoute: "/admin/role-lab",
    completionRequirements: [],
    publicClaim: "Approved CRM support within an agreed process — part of the Pro+ roster.",
    isCanonical: false
  },
  {
    packageId: "pro_plus",
    roleId: "pro_plus.operations_coordinator",
    publicTitle: "Workflow Coordinator",
    plainDescription: "Legacy Pro+-scoped entry, superseded by the canonical AI Office Manager entry above.",
    roleOrder: 11,
    callerFacing: false,
    runtimeType: "human_assisted_workflow",
    runtimeComponent: "unimplemented.pro_plus",
    agentId: null,
    modelPolicy: "human_approval_required",
    promptVersion: null,
    allowedTools: [],
    prohibitedCapabilities: ["production_execution", "irreversible_action_without_approval"],
    defaultOwnerTeam: "business_operations",
    currentStatus: "not_started",
    requiredSetup: [],
    testRoute: "/admin/role-lab",
    completionRequirements: [],
    publicClaim: "Moves approved work through systems end to end — part of the Pro+ roster.",
    isCanonical: false
  }
] as const satisfies readonly WorkerDefinition[];

export function getWorkerDefinition(roleId: string) {
  return workerRegistry.find((worker) => worker.roleId === roleId) ?? null;
}

/**
 * Package tiers are cumulative -- Pro is "everything in Standard, plus...",
 * and Enterprise is "everything in Pro" (docs/caprilinks-phase0-reconciliation-2026-07.md
 * §2/§3). No canonical Worker's own packageId is "enterprise"; it resolves
 * to the same tier as "pro" here so it inherits Pro's full roster.
 */
const PACKAGE_TIER_ORDER: Record<PlanSlug, number> = {
  standard: 1,
  pro: 2,
  pro_plus: 2,
  enterprise: 2
};

/**
 * Serves the five canonical customer-facing Workers only (isCanonical: true) —
 * this is what public package pages, the packages page, and pricing render.
 * Legacy entries stay queryable via workerRegistry/getWorkerDefinition directly
 * for admin/metrics/route consumers that still key off their exact roleId.
 *
 * Cumulative by package tier: "pro" and "enterprise" both include Standard's
 * two Workers plus Pro's own three, not just the Workers whose individual
 * packageId equals the requested package exactly.
 */
export function getWorkerDefinitionsForPackage(packageId: PlanSlug) {
  const requestedTier = PACKAGE_TIER_ORDER[packageId] ?? PACKAGE_TIER_ORDER.standard;
  return workerRegistry
    .filter(
      (worker) =>
        worker.isCanonical &&
        (PACKAGE_TIER_ORDER[worker.packageId] ?? PACKAGE_TIER_ORDER.standard) <= requestedTier
    )
    .sort((a, b) => {
      const tierA = PACKAGE_TIER_ORDER[a.packageId] ?? PACKAGE_TIER_ORDER.standard;
      const tierB = PACKAGE_TIER_ORDER[b.packageId] ?? PACKAGE_TIER_ORDER.standard;
      return tierA !== tierB ? tierA - tierB : a.roleOrder - b.roleOrder;
    });
}

export function getImplementedWorkers() {
  return workerRegistry.filter((worker) => worker.currentStatus !== "not_started");
}

/**
 * The three Workers Pro adds on top of Standard (Follow-Up, Office Manager,
 * Dispatcher). Used where a Pro package's roster display should say
 * "Everything in Standard, plus these three" rather than re-listing all five
 * Workers, two of which are identical to Standard's own roster.
 */
export function getProAddedWorkerDefinitions() {
  return getWorkerDefinitionsForPackage("pro").filter((worker) => worker.packageId !== "standard");
}
