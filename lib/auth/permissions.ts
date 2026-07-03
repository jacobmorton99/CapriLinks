import type { MemberRole } from "@/lib/types";

export type OrganizationCapability =
  | "reply_to_communications"
  | "assign_conversations"
  | "manage_leads"
  | "manage_tasks"
  | "invite_users"
  | "change_settings";

const roleRank: Record<MemberRole, number> = {
  owner: 4,
  admin: 3,
  manager: 2,
  staff: 1
};

export function canManageOrganization(role: MemberRole) {
  return role === "owner" || role === "admin";
}

export function canManageLocation(role: MemberRole) {
  return roleRank[role] >= roleRank.manager;
}

export function canEditBusinessAIProfile(role: MemberRole) {
  return roleRank[role] >= roleRank.manager;
}

export function canViewBilling(role: MemberRole) {
  return role === "owner" || role === "admin";
}

export function canUseCustomerDashboard(role: MemberRole) {
  return roleRank[role] >= roleRank.staff;
}

const organizationCapabilityRoles: Record<OrganizationCapability, readonly MemberRole[]> = {
  reply_to_communications: ["owner", "admin", "manager", "staff"],
  assign_conversations: ["owner", "admin", "manager"],
  manage_leads: ["owner", "admin", "manager", "staff"],
  manage_tasks: ["owner", "admin", "manager", "staff"],
  invite_users: ["owner", "admin"],
  change_settings: ["owner", "admin"]
};

export function hasOrganizationCapability(role: MemberRole, capability: OrganizationCapability) {
  return organizationCapabilityRoles[capability].includes(role);
}

export const canReplyToCommunications = (role: MemberRole) => hasOrganizationCapability(role, "reply_to_communications");
export const canAssignConversations = (role: MemberRole) => hasOrganizationCapability(role, "assign_conversations");
export const canManageLeads = (role: MemberRole) => hasOrganizationCapability(role, "manage_leads");
export const canManageTasks = (role: MemberRole) => hasOrganizationCapability(role, "manage_tasks");
export const canInviteUsers = (role: MemberRole) => hasOrganizationCapability(role, "invite_users");
export const canChangeSettings = (role: MemberRole) => hasOrganizationCapability(role, "change_settings");
