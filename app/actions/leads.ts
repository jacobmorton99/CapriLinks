"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspace } from "@/lib/workspace";

export type LeadActionState = { message: string; error: boolean };

const initialState: LeadActionState = { message: "", error: false };
export { initialState as leadActionInitialState };

export async function createLeadAction(
  _prev: LeadActionState,
  formData: FormData
): Promise<LeadActionState> {
  const { current } = await getCurrentWorkspace();
  const name = String(formData.get("name") ?? "").trim();
  const source = String(formData.get("source") ?? "").trim();
  const stage = String(formData.get("stage") ?? "new");
  const estimatedValueRaw = String(formData.get("estimated_value") ?? "").trim();
  const nextStep = String(formData.get("next_step") ?? "").trim();

  if (!name) return { message: "Lead name is required.", error: true };
  if (!source) return { message: "Lead source is required.", error: true };

  const estimatedValue = estimatedValueRaw ? Number(estimatedValueRaw) : null;
  if (estimatedValueRaw && !Number.isFinite(estimatedValue)) {
    return { message: "Estimated value must be a number.", error: true };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_lead", {
    target_location_id: current.locationId,
    lead_name: name,
    lead_source: source,
    lead_stage: stage as "new" | "qualified" | "pending" | "scheduled" | "won" | "lost",
    lead_estimated_value: estimatedValue,
    lead_next_step: nextStep || null
  });
  if (error) return { message: error.message, error: true };

  revalidatePath("/leads");
  redirect("/leads?success=created");
}

export async function updateLeadAction(
  _prev: LeadActionState,
  formData: FormData
): Promise<LeadActionState> {
  const leadId = String(formData.get("lead_id") ?? "").trim();
  if (!leadId) return { message: "Lead ID is missing.", error: true };

  const name = String(formData.get("name") ?? "").trim();
  const source = String(formData.get("source") ?? "").trim();
  const stage = String(formData.get("stage") ?? "").trim();
  const estimatedValueRaw = String(formData.get("estimated_value") ?? "").trim();
  const nextStep = String(formData.get("next_step") ?? "").trim();
  const assignedToRaw = String(formData.get("assigned_to") ?? "").trim();
  const clearAssignment = formData.get("clear_assigned_to") === "true";

  const estimatedValue = estimatedValueRaw ? Number(estimatedValueRaw) : null;
  if (estimatedValueRaw && !Number.isFinite(estimatedValue)) {
    return { message: "Estimated value must be a number.", error: true };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_lead", {
    target_lead_id: leadId,
    lead_name: name || null,
    lead_source: source || null,
    lead_stage: (stage || null) as "new" | "qualified" | "pending" | "scheduled" | "won" | "lost" | null,
    lead_estimated_value: estimatedValue,
    lead_next_step: nextStep || null,
    lead_assigned_to: (assignedToRaw && !clearAssignment) ? assignedToRaw : null,
    clear_assigned_to: clearAssignment,
    clear_estimated_value: !estimatedValueRaw,
    clear_next_step: !nextStep
  });
  if (error) return { message: error.message, error: true };

  revalidatePath("/leads");
  revalidatePath(`/leads/${leadId}`);
  redirect(`/leads/${leadId}?success=updated`);
}
