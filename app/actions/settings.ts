"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspace } from "@/lib/workspace";

export type SettingsActionState = { message: string; error: boolean };
export const settingsActionInitialState: SettingsActionState = { message: "", error: false };

export async function updateOrganizationAction(
  _prev: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  const { current } = await getCurrentWorkspace();
  const orgName = String(formData.get("org_name") ?? "").trim();
  const legalName = String(formData.get("legal_name") ?? "").trim();
  const websiteUrl = String(formData.get("website_url") ?? "").trim();

  if (!orgName) return { message: "Organization name is required.", error: true };

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_organization", {
    target_organization_id: current.organizationId,
    target_location_id: current.locationId,
    org_name: orgName,
    org_legal_name: legalName || null,
    org_website_url: websiteUrl || null,
    clear_legal_name: !legalName,
    clear_website_url: !websiteUrl
  });
  if (error) return { message: error.message, error: true };

  revalidatePath("/settings");
  return { message: "Organization settings saved.", error: false };
}

export async function updateLocationAction(
  _prev: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  const { current } = await getCurrentWorkspace();
  const locName = String(formData.get("loc_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const addressLine1 = String(formData.get("address_line_1") ?? "").trim();
  const addressLine2 = String(formData.get("address_line_2") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const region = String(formData.get("region") ?? "").trim();
  const postalCode = String(formData.get("postal_code") ?? "").trim();
  const country = String(formData.get("country") ?? "").trim();
  const timezone = String(formData.get("timezone") ?? "").trim();

  if (!locName) return { message: "Location name is required.", error: true };

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_location", {
    target_location_id: current.locationId,
    loc_name: locName,
    loc_phone: phone || null,
    loc_address_line_1: addressLine1 || null,
    loc_address_line_2: addressLine2 || null,
    loc_city: city || null,
    loc_region: region || null,
    loc_postal_code: postalCode || null,
    loc_country: country || null,
    loc_timezone: timezone || null,
    clear_phone: !phone,
    clear_address: !addressLine1 && !city && !region && !postalCode
  });
  if (error) return { message: error.message, error: true };

  revalidatePath("/settings");
  return { message: "Location settings saved.", error: false };
}
