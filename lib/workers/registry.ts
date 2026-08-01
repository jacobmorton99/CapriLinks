import type { PlanSlug } from "@/lib/site-data";

export type WorkerRuntimeType = "vapi_dynamic_voice" | "server_workflow" | "human_assisted_workflow";
export type WorkerBuildStatus = "ready_for_testing" | "not_started";
export type WorkerOwnerTeam = "voice_platform" | "customer_operations" | "revenue_operations" | "business_operations";

/**
 * Customer-facing availability state, locked in docs/architecture/current/platform-consolidation-doctrine.md
 * ("Worker roster and availability"). Architecture defines which Workers belong to a package;
 * this field controls only what may truthfully be claimed as operational today. A Worker with
 * currentStatus "not_started" is never removed from its package's roster — it is labeled here instead.
 */
export type WorkerAvailabilityState =
  | "available_now"
  | "available_during_managed_activation"
  | "limited_or_preview"
  | "planned";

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
  currentStatus: WorkerBuildStatus;
  requiredSetup: readonly string[];
  testRoute: string;
  completionRequirements: readonly OperationalCheck[];
  /** Four-state customer-facing availability — see WorkerAvailabilityState. */
  availabilityState: WorkerAvailabilityState;
  /** The approved, bounded claim the website/portal may make about this Worker today. */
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
   * The focused list of responsibilities CapriLinks actually supports for this
   * Worker, phrased to match its current availabilityState/currentStatus —
   * never a description of the eventual target scope. Canonical Workers only.
   */
  responsibilities?: readonly string[];
  /**
   * Approval, configuration, provider, or human-involvement limitations a
   * customer should know before assuming this Worker acts autonomously.
   * Canonical Workers only.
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
 * has active build work.
 *
 * Canonical Worker structure locked 2026-07-27 (docs/caprilinks-phase0-reconciliation-2026-07.md),
 * superseding the eleven-role model locked 2026-07-14
 * (docs/caprilinks-worker-naming-authority-2026-07.md). Legacy entries below are retained,
 * unrenamed, because lib/workers/queries.ts keys real role_lab_runs/incident data to their
 * exact roleId, and app/(customer)/(product)/my-ai-workers/call-intake-specialist/page.tsx
 * keys off standard.call_intake_specialist by exact string. Do not delete or rename a legacy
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
      "Serves as the first point of contact on a verified inbound phone path, using approved business information to answer supported questions and capture the details a person needs for the next step.",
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
    availabilityState: "available_during_managed_activation",
    publicClaim: "Currently available through managed activation for a verified inbound phone path; it is activated for an individual customer only after configuration, testing, verification, and approval.",
    isCanonical: true,
    ownershipStatement: "Owns first contact and intake.",
    responsibilities: [
      "Answers a verified inbound phone path with the approved greeting",
      "Uses the active, approved business profile for supported questions",
      "Captures callback, service, location, urgency, and qualification details",
      "Saves the transcript, summary, and call-intake record"
    ],
    // Live answering, approved-question answering, booking, and transfer are
    // the canonical target scope (plainDescription above) but are not yet
    // active — the real Vapi runtime today only answers after a missed call
    // (STANDARD_PROHIBITIONS, completionRequirements). Do not advertise them
    // as current until the Phase 2 compiler work lands.
    limitations: [
      "Requires an eligible subscription, active service, approved profile, verified phone endpoint, and managed activation",
      "No external action tools are connected, so it does not transfer calls, book appointments, create leads, or notify staff",
      "Pricing, availability, diagnoses, commitments, and exceptions stay with an authorized person"
    ]
  },
  {
    packageId: "standard",
    roleId: "standard.ai_customer_care_representative",
    publicTitle: "AI Customer Care Representative",
    plainDescription:
      "Defines the Standard roster role for customer questions and routine resolution after first contact. Its dedicated production runtime is not built yet.",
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
    availabilityState: "planned",
    publicClaim: "Included in the Standard canonical roster, but planned and not currently available for production use.",
    isCanonical: true,
    ownershipStatement: "Owns customer questions and routine resolution.",
    responsibilities: [
      "Planned scope: approved customer questions and routine resolution after first contact"
    ],
    limitations: [
      "Planned — not currently available; no dedicated production runtime exists for this Worker today",
      "Package-roster inclusion does not mean this Worker can be activated for a customer",
      "Existing messaging infrastructure is not presented as proof that this Worker is operational"
    ]
  },
  {
    packageId: "pro",
    roleId: "pro.ai_follow_up_representative",
    publicTitle: "AI Follow-Up Representative",
    plainDescription:
      "Defines the Pro roster role for conversations and opportunities still waiting for an outcome. Its dedicated production runtime is not built yet.",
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
    availabilityState: "planned",
    publicClaim: "Included in the Pro canonical roster, but planned and not currently available for production outreach.",
    isCanonical: true,
    ownershipStatement: "Owns pending conversations and opportunities.",
    responsibilities: [
      "Planned scope: pending conversations and opportunities that still need an outcome"
    ],
    limitations: [
      "Planned — not currently available; no outreach or reactivation runtime exists for this Worker today",
      "Package-roster inclusion does not mean this Worker can be activated for a customer",
      "Any future outreach would require provider readiness, consent, communication preferences, limits, and stop rules"
    ]
  },
  {
    packageId: "pro",
    roleId: "pro.ai_office_manager",
    publicTitle: "AI Office Manager",
    plainDescription:
      "Defines the Pro roster role for digital administrative flow and internal handoffs. Its dedicated production runtime is not built yet.",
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
    availabilityState: "planned",
    publicClaim: "Included in the Pro canonical roster, but planned and not currently available for production administration.",
    isCanonical: true,
    ownershipStatement: "Owns digital administrative flow and internal handoffs.",
    responsibilities: [
      "Planned scope: digital administrative flow and internal handoffs"
    ],
    limitations: [
      "Planned — not currently available; no administrative Worker runtime exists today",
      "Package-roster inclusion does not mean this Worker can be activated for a customer",
      "The portal's staff-managed tasks and records are not AI Worker execution",
      "Digital scope only — it does not manage a physical office, employees, payroll, purchasing, facilities, or vendors"
    ]
  },
  {
    packageId: "pro",
    roleId: "pro.ai_dispatcher",
    publicTitle: "AI Dispatcher",
    plainDescription:
      "Defines the Pro roster role for approved work assignment and service coordination. Its dedicated production runtime is not built yet.",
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
    availabilityState: "planned",
    publicClaim: "Included in the Pro canonical roster, but planned and not currently available for production dispatch.",
    isCanonical: true,
    ownershipStatement: "Owns work assignment and service coordination.",
    responsibilities: [
      "Planned scope: approved work assignment and service coordination"
    ],
    // Explicit per the Worker/package clarity requirements: do not claim
    // capabilities this Worker does not have.
    limitations: [
      "Planned — not currently available; no dispatch Worker runtime exists today",
      "Package-roster inclusion does not mean this Worker can be activated for a customer",
      "Does not track technicians in real time, optimize routes, or access live field capacity",
      "Does not integrate with field-service or fleet-management systems",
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
    availabilityState: "available_during_managed_activation",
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
    availabilityState: "planned",
    publicClaim: "Sends the approved acknowledgment and keeps the customer informed after intake — part of the Standard roster, planned.",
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
    availabilityState: "planned",
    publicClaim: "Turns approved intake into organized lead context for the team — part of the Standard roster, planned.",
    isCanonical: false
  },
  {
    packageId: "pro",
    roleId: "pro.ai_receptionist",
    publicTitle: "AI Receptionist",
    plainDescription: "Planned Pro Worker. Runtime implementation has not started.",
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
    availabilityState: "available_during_managed_activation",
    publicClaim:
      "Answers live or under approved overflow rules, answers approved questions, and moves the caller to the right next step, as part of your managed setup. Handoff is described as support only.",
    isCanonical: false
  },
  {
    packageId: "pro",
    roleId: "pro.customer_service_representative",
    publicTitle: "Customer Service Representative",
    plainDescription: "Planned Pro Worker. Runtime implementation has not started.",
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
    availabilityState: "limited_or_preview",
    publicClaim: "Approved customer questions may already be answered through your messaging channel.",
    isCanonical: false
  },
  {
    packageId: "pro",
    roleId: "pro.lead_specialist",
    publicTitle: "Lead Specialist",
    plainDescription: "Planned Pro Worker. Runtime implementation has not started.",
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
    availabilityState: "planned",
    publicClaim: "Assesses lead fit — part of the Pro roster, planned.",
    isCanonical: false
  },
  {
    packageId: "pro",
    roleId: "pro.dispatcher",
    publicTitle: "Dispatcher",
    plainDescription: "Planned Pro Worker. Runtime implementation has not started.",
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
    availabilityState: "planned",
    publicClaim: "Routes work to the right person or location — part of the Pro roster, planned.",
    isCanonical: false
  },
  {
    packageId: "pro_plus",
    roleId: "pro_plus.scheduling_coordinator",
    publicTitle: "Scheduling Coordinator",
    plainDescription: "Planned Pro+ Worker. Runtime implementation has not started.",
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
    availabilityState: "limited_or_preview",
    publicClaim: "Can capture your preferred appointment time today; booking execution is planned.",
    isCanonical: false
  },
  {
    packageId: "pro_plus",
    roleId: "pro_plus.follow_up_specialist",
    publicTitle: "Follow-Up Coordinator",
    plainDescription: "Planned Pro+ Worker. Runtime implementation has not started.",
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
    availabilityState: "planned",
    publicClaim: "Continues approved follow-up after the conversation — part of the Pro+ roster, planned.",
    isCanonical: false
  },
  {
    packageId: "pro_plus",
    roleId: "pro_plus.crm_specialist",
    publicTitle: "CRM Specialist",
    plainDescription: "Planned Pro+ Worker. Runtime implementation has not started.",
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
    availabilityState: "planned",
    publicClaim: "Approved CRM support within an agreed process — part of the Pro+ roster, planned.",
    isCanonical: false
  },
  {
    packageId: "pro_plus",
    roleId: "pro_plus.operations_coordinator",
    publicTitle: "Workflow Coordinator",
    plainDescription: "Planned Pro+ Worker. Runtime implementation has not started.",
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
    availabilityState: "planned",
    publicClaim: "Moves approved work through systems end to end — part of the Pro+ roster, planned.",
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

const AVAILABILITY_LABELS: Record<WorkerAvailabilityState, string> = {
  available_now: "Available now",
  available_during_managed_activation: "Available through managed activation",
  limited_or_preview: "Limited or preview",
  planned: "Planned — not yet available"
};

export function getAvailabilityLabel(state: WorkerAvailabilityState): string {
  return AVAILABILITY_LABELS[state];
}
