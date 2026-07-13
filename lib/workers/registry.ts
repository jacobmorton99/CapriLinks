import type { PlanSlug } from "@/lib/site-data";

export type WorkerRuntimeType = "vapi_dynamic_voice" | "server_workflow" | "human_assisted_workflow";
export type WorkerBuildStatus = "ready_for_testing" | "not_started";
export type WorkerOwnerTeam = "voice_platform" | "customer_operations" | "revenue_operations" | "business_operations";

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
  completionRequirements: readonly string[];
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
 * activated services. Only the Call Intake Specialist has active build work.
 */
export const workerRegistry = [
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
      "Real call reaches CapriLinks only after the business does not answer",
      "The active approved profile revision is used",
      "No Pro-only behavior is offered",
      "Transcript and call-intake evidence are persisted",
      "Customer and admin proof surfaces show the same run"
    ]
  },
  {
    packageId: "standard",
    roleId: "standard.customer_response_specialist",
    publicTitle: "Customer Response Specialist",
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
    completionRequirements: []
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
    completionRequirements: []
  },
  ...[
    ["pro.ai_receptionist", "AI Receptionist", 1, true],
    ["pro.customer_service_representative", "Customer Service Representative", 2, false],
    ["pro.lead_specialist", "Lead Specialist", 3, false],
    ["pro.dispatcher", "Dispatcher", 4, false]
  ].map(([roleId, publicTitle, roleOrder, callerFacing]) => ({
    packageId: "pro" as const,
    roleId: String(roleId),
    publicTitle: String(publicTitle),
    plainDescription: "Planned Pro Worker. Runtime implementation has not started.",
    roleOrder: Number(roleOrder),
    callerFacing: Boolean(callerFacing),
    runtimeType: "server_workflow" as const,
    runtimeComponent: "unimplemented.pro",
    agentId: null,
    modelPolicy: "configured_by_runtime" as const,
    promptVersion: null,
    allowedTools: [],
    prohibitedCapabilities: ["production_execution"],
    defaultOwnerTeam: "customer_operations" as const,
    currentStatus: "not_started" as const,
    requiredSetup: [],
    testRoute: "/admin/role-lab",
    completionRequirements: []
  })),
  ...[
    ["pro_plus.scheduling_coordinator", "Scheduling Coordinator", 1],
    ["pro_plus.follow_up_specialist", "Follow-Up Specialist", 2],
    ["pro_plus.crm_specialist", "CRM Specialist", 3],
    ["pro_plus.operations_coordinator", "Operations Coordinator", 4]
  ].map(([roleId, publicTitle, roleOrder]) => ({
    packageId: "pro_plus" as const,
    roleId: String(roleId),
    publicTitle: String(publicTitle),
    plainDescription: "Planned Pro+ Worker. Runtime implementation has not started.",
    roleOrder: Number(roleOrder),
    callerFacing: false,
    runtimeType: "human_assisted_workflow" as const,
    runtimeComponent: "unimplemented.pro_plus",
    agentId: null,
    modelPolicy: "human_approval_required" as const,
    promptVersion: null,
    allowedTools: [],
    prohibitedCapabilities: ["production_execution", "irreversible_action_without_approval"],
    defaultOwnerTeam: "business_operations" as const,
    currentStatus: "not_started" as const,
    requiredSetup: [],
    testRoute: "/admin/role-lab",
    completionRequirements: []
  }))
] as const satisfies readonly WorkerDefinition[];

export function getWorkerDefinition(roleId: string) {
  return workerRegistry.find((worker) => worker.roleId === roleId) ?? null;
}

export function getWorkerDefinitionsForPackage(packageId: PlanSlug) {
  return workerRegistry
    .filter((worker) => worker.packageId === packageId)
    .sort((a, b) => a.roleOrder - b.roleOrder);
}

export function getImplementedWorkers() {
  return workerRegistry.filter((worker) => worker.currentStatus !== "not_started");
}
