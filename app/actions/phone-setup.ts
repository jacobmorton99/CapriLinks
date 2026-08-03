"use server";

import { revalidatePath } from "next/cache";

import { getPhoneEnvironment } from "@/lib/phone-setup/catalog.mjs";
import { createClient } from "@/lib/supabase/server";
import { canEditProfile, getCurrentWorkspace } from "@/lib/workspace";

export type PhoneSetupActionState = { message: string; error: boolean };

export async function savePhoneRoutingSelectionAction(
  _previousState: PhoneSetupActionState,
  formData: FormData
): Promise<PhoneSetupActionState> {
  const { current } = await getCurrentWorkspace();
  if (!canEditProfile(current.role)) {
    return { message: "An owner, admin, or manager must update phone setup.", error: true };
  }

  const environmentType = String(formData.get("environment_type") ?? "");
  if (!getPhoneEnvironment(environmentType)) {
    return { message: "Choose the phone environment used by this location.", error: true };
  }

  const providerChoice = String(formData.get("provider_choice") ?? "unsure");
  const enteredProviderName = String(formData.get("provider_name") ?? "").trim();
  let providerSlug: string | null = null;
  let providerName: string | null = null;

  if (providerChoice === "ringcentral") {
    if (environmentType !== "cloud_phone") {
      return { message: "RingCentral belongs to the cloud business phone path.", error: true };
    }
    providerSlug = "ringcentral";
    providerName = "RingCentral";
  } else if (providerChoice === "other") {
    if (!enteredProviderName) {
      return { message: "Enter the carrier or phone-system name, or choose Not sure.", error: true };
    }
    providerSlug = "other";
    providerName = enteredProviderName.slice(0, 120);
  } else if (providerChoice !== "unsure") {
    return { message: "Choose a supported provider option.", error: true };
  }

  const notes = String(formData.get("customer_notes") ?? "").trim().slice(0, 1000) || null;
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_phone_routing_setup_selection", {
    target_location_id: current.locationId,
    selected_environment_type: environmentType,
    selected_provider_slug: providerSlug,
    selected_provider_name: providerName,
    notes
  });
  if (error) return { message: error.message, error: true };

  revalidatePath("/activation");
  return {
    message: "Phone environment saved. CapriLinks will review the provider path and prepare versioned instructions.",
    error: false
  };
}
