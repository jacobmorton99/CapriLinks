import "server-only";

import { getPortalQueryContext } from "@/lib/portal/context";
import { canInviteUsers } from "@/lib/auth/permissions";

export async function getSettingsData() {
  const { supabase, workspace, workspaces } = await getPortalQueryContext();
  const [organizationResult, locationResult, membersResult, scopesResult, servicesResult, subscriptionResult] = await Promise.all([
    supabase.from("organizations").select("id,name,legal_name,billing_email,website_url").eq("id", workspace.organizationId).single(),
    supabase.from("locations").select("id,name,phone,address_line_1,address_line_2,city,region,postal_code,country,timezone,is_active,updated_at").eq("id", workspace.locationId).single(),
    supabase.rpc("list_organization_member_identities", { target_organization_id: workspace.organizationId }),
    supabase.from("location_memberships").select("user_id,location_id,role").eq("organization_id", workspace.organizationId),
    supabase.from("activated_services").select("id,service_type,status,activated_at").eq("location_id", workspace.locationId).order("service_type"),
    supabase.from("subscriptions").select("id,location_id,plan_code,status,scope,current_period_end,entitlements").eq("organization_id", workspace.organizationId).in("status", ["trialing", "active", "past_due", "paused"]).order("created_at", { ascending: false })
  ]);
  for (const result of [organizationResult, locationResult, membersResult, scopesResult, servicesResult, subscriptionResult]) {
    if (result.error) throw result.error;
  }
  if (!organizationResult.data) throw new Error("Organization not found for current workspace");
  if (!locationResult.data) throw new Error("Location not found for current workspace");

  // Pending/historical invitations require the invite_users capability at the database
  // layer. Members without that capability simply see an empty list rather than an error.
  const invitationsResult = canInviteUsers(workspace.role)
    ? await supabase.rpc("list_organization_invitations", { target_organization_id: workspace.organizationId })
    : { data: [], error: null };
  if (invitationsResult.error) throw invitationsResult.error;

  const locationNames = new Map(workspaces.map((item) => [item.locationId, item.locationName]));
  const scopesByUser = new Map<string, string[]>();
  for (const scope of scopesResult.data ?? []) {
    const scopes = scopesByUser.get(scope.user_id) ?? [];
    scopes.push(locationNames.get(scope.location_id) ?? scope.location_id);
    scopesByUser.set(scope.user_id, scopes);
  }

  return {
    workspace,
    organization: organizationResult.data,
    location: locationResult.data,
    locations: workspaces.filter((item) => item.organizationId === workspace.organizationId),
    canInvite: canInviteUsers(workspace.role),
    members: (membersResult.data ?? []).map((member) => ({
      ...member,
      locationNames: member.role === "owner" || member.role === "admin"
        ? ["All organization locations"]
        : scopesByUser.get(member.user_id) ?? []
    })),
    invitations: invitationsResult.data ?? [],
    services: servicesResult.data ?? [],
    subscription: (subscriptionResult.data ?? []).find((subscription) => subscription.location_id === workspace.locationId)
      ?? (subscriptionResult.data ?? []).find((subscription) => subscription.location_id === null)
      ?? null
  };
}
