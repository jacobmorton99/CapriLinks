import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

export const WORKSPACE_COOKIE = "bacc_location_id";

type OrganizationRole = Database["public"]["Enums"]["organization_role"];

export type WorkspaceOption = {
  organizationId: string;
  organizationName: string;
  locationId: string;
  locationName: string;
  role: OrganizationRole;
  planCode: string | null;
};

export async function getAccessibleWorkspaces(): Promise<WorkspaceOption[]> {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return [];

  const { data: memberships, error: membershipError } = await supabase
    .from("organization_memberships")
    .select("organization_id,role")
    .eq("user_id", authData.user.id)
    .eq("status", "active");
  if (membershipError) throw membershipError;
  if (!memberships?.length) return [];

  const organizationIds = memberships.map((membership) => membership.organization_id);
  const [{ data: organizations, error: organizationError }, { data: locations, error: locationError }, { data: locationMemberships, error: locationMembershipError }] =
    await Promise.all([
      supabase.from("organizations").select("id,name").in("id", organizationIds),
      supabase.from("locations").select("id,organization_id,name").in("organization_id", organizationIds).eq("is_active", true),
      supabase.from("location_memberships").select("location_id").eq("user_id", authData.user.id)
    ]);

  if (organizationError) throw organizationError;
  if (locationError) throw locationError;
  if (locationMembershipError) throw locationMembershipError;

  const organizationNames = new Map((organizations ?? []).map((organization) => [organization.id, organization.name]));
  const membershipRoles = new Map(memberships.map((membership) => [membership.organization_id, membership.role]));
  const scopedLocationIds = new Set((locationMemberships ?? []).map((membership) => membership.location_id));
  const accessibleLocations = (locations ?? []).filter((location) => {
    const role = membershipRoles.get(location.organization_id);
    return role === "owner" || role === "admin" || scopedLocationIds.has(location.id);
  });
  const planCodes = new Map(
    await Promise.all(
      accessibleLocations.map(async (location) => {
        const { data, error } = await supabase.rpc("resolve_location_package_identity", {
          target_organization_id: location.organization_id,
          target_location_id: location.id
        });
        if (error) throw error;
        return [location.id, data?.[0]?.plan_code ?? null] as const;
      })
    )
  );

  return accessibleLocations
    .map((location) => ({
      organizationId: location.organization_id,
      organizationName: organizationNames.get(location.organization_id) ?? "Organization",
      locationId: location.id,
      locationName: location.name,
      role: membershipRoles.get(location.organization_id) ?? "staff",
      planCode: planCodes.get(location.id) ?? null
    }))
    .sort((a, b) => `${a.organizationName}-${a.locationName}`.localeCompare(`${b.organizationName}-${b.locationName}`));
}

export async function getCurrentWorkspace(): Promise<{ workspaces: WorkspaceOption[]; current: WorkspaceOption }>;
export async function getCurrentWorkspace(options: { required: false }): Promise<{ workspaces: WorkspaceOption[]; current: WorkspaceOption | null }>;
export async function getCurrentWorkspace({ required = true }: { required?: boolean } = {}): Promise<{ workspaces: WorkspaceOption[]; current: WorkspaceOption | null }> {
  const workspaces = await getAccessibleWorkspaces();
  if (!workspaces.length) {
    if (required) redirect("/onboarding");
    return { workspaces, current: null };
  }

  const cookieStore = await cookies();
  const selectedLocationId = cookieStore.get(WORKSPACE_COOKIE)?.value;
  const current = workspaces.find((workspace) => workspace.locationId === selectedLocationId) ?? workspaces[0];
  return { workspaces, current };
}

export function canEditProfile(role: OrganizationRole) {
  return role === "owner" || role === "admin" || role === "manager";
}
