"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspace } from "@/lib/workspace";
import { canManageOrganization } from "@/lib/auth/permissions";

export type LocationActionState = { message: string; error: boolean };
export const locationActionInitialState: LocationActionState = { message: "", error: false };

export async function createLocationAction(
  _previousState: LocationActionState,
  formData: FormData
): Promise<LocationActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const timezone = String(formData.get("timezone") ?? "").trim();

  if (!name) return { message: "Location name is required.", error: true };

  const { current: workspace } = await getCurrentWorkspace();
  if (!canManageOrganization(workspace.role)) {
    return { message: "Owner or admin access is required to add a location.", error: true };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_organization_location", {
    target_organization_id: workspace.organizationId,
    location_name: name,
    location_timezone: timezone || null
  });
  if (error) return { message: error.message, error: true };

  revalidatePath("/settings");
  return { message: `${name} added. Switch workspace to start its Business AI Profile.`, error: false };
}
