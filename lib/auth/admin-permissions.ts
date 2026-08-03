export type PlatformRole = "platform_admin" | "operations" | "support" | "billing_admin" | "analyst";

export type AdminCapability =
  | "profile_review"
  | "profile_review_agent_manage"
  | "activation_manage"
  | "tenant_directory_view"
  | "subscription_manage"
  | "billing_manage"
  | "support_manage"
  | "reliability_manage"
  | "communication_manage"
  | "ai_front_desk_manage"
  | "role_lab_manage"
  | "platform_health_view"
  | "customer_health_view"
  | "analytics_view";

export const adminCapabilityRoles: Record<AdminCapability, readonly PlatformRole[]> = {
  profile_review: ["platform_admin", "operations"],
  // Deliberately narrower than most other capabilities below: no support,
  // billing_admin, or analyst access. Profile Review Agent findings are
  // advisory-only and internal; only platform_admin/operations may view or
  // act on them per the approved Phase 5 authorization.
  profile_review_agent_manage: ["platform_admin", "operations"],
  activation_manage: ["platform_admin", "operations"],
  tenant_directory_view: ["platform_admin", "operations", "support", "billing_admin"],
  subscription_manage: ["platform_admin", "operations", "billing_admin"],
  billing_manage: ["platform_admin", "billing_admin", "operations"],
  support_manage: ["platform_admin", "operations", "support"],
  reliability_manage: ["platform_admin", "operations", "support"],
  communication_manage: ["platform_admin", "operations", "support"],
  ai_front_desk_manage: ["platform_admin", "operations", "support"],
  role_lab_manage: ["platform_admin", "operations", "support"],
  platform_health_view: ["platform_admin", "operations", "support", "analyst"],
  customer_health_view: ["platform_admin", "operations", "support", "analyst"],
  analytics_view: ["platform_admin", "operations", "analyst"]
};

const adminRouteCapabilities: Array<[prefix: string, capability: AdminCapability]> = [
  ["/admin/business-profiles", "profile_review"],
  ["/admin/profile-review-agent", "profile_review_agent_manage"],
  ["/admin/activations", "activation_manage"],
  ["/admin/subscriptions", "subscription_manage"],
  ["/admin/billing", "billing_manage"],
  ["/admin/support", "support_manage"],
  ["/admin/reliability-reviews", "reliability_manage"],
  ["/admin/communications", "communication_manage"],
  ["/admin/ai-front-desk", "ai_front_desk_manage"],
  ["/admin/workers", "role_lab_manage"],
  ["/admin/role-lab", "role_lab_manage"],
  ["/admin/platform-health", "platform_health_view"],
  ["/admin/customer-health", "customer_health_view"],
  ["/admin/analytics", "analytics_view"],
  ["/admin/organizations", "tenant_directory_view"],
  ["/admin/locations", "tenant_directory_view"],
  ["/admin/users", "tenant_directory_view"]
];

export const adminNavigation = [
  { href: "/admin/business-profiles", label: "Profile Reviews", capability: "profile_review" as const },
  { href: "/admin/profile-review-agent", label: "Profile Review Agent", capability: "profile_review_agent_manage" as const },
  { href: "/admin/activations", label: "Activations", capability: "activation_manage" as const },
  { href: "/admin/organizations", label: "Organizations", capability: "tenant_directory_view" as const },
  { href: "/admin/locations", label: "Locations", capability: "tenant_directory_view" as const },
  { href: "/admin/users", label: "Users", capability: "tenant_directory_view" as const },
  { href: "/admin/subscriptions", label: "Subscriptions", capability: "subscription_manage" as const },
  { href: "/admin/billing", label: "Billing", capability: "billing_manage" as const },
  { href: "/admin/support", label: "Support", capability: "support_manage" as const },
  { href: "/admin/reliability-reviews", label: "Reliability", capability: "reliability_manage" as const },
  { href: "/admin/communications", label: "Communications", capability: "communication_manage" as const },
  { href: "/admin/ai-front-desk", label: "AI Front Desk", capability: "ai_front_desk_manage" as const },
  { href: "/admin/workers", label: "AI Workers", capability: "role_lab_manage" as const },
  { href: "/admin/role-lab", label: "Role Lab", capability: "role_lab_manage" as const },
  { href: "/admin/platform-health", label: "Platform Health", capability: "platform_health_view" as const },
  { href: "/admin/customer-health", label: "Customer Health", capability: "customer_health_view" as const },
  { href: "/admin/analytics", label: "Analytics", capability: "analytics_view" as const }
];

export function getRequiredAdminCapability(pathname: string): AdminCapability | null {
  return adminRouteCapabilities.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))?.[1] ?? null;
}

export function platformRolesForAdminCapability(capability: AdminCapability) {
  return [...adminCapabilityRoles[capability]];
}

export function hasAdminCapability(roles: readonly PlatformRole[], capability: AdminCapability) {
  return roles.some((role) => adminCapabilityRoles[capability].includes(role));
}

export function getAdminLandingPath(roles: readonly PlatformRole[]) {
  return adminNavigation.find((item) => hasAdminCapability(roles, item.capability))?.href ?? "/forbidden";
}
