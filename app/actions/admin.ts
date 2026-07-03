"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

import type { AdminActionState } from "./admin-types";
export type { AdminActionState } from "./admin-types";

export async function activateFromListAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const profileId = String(formData.get("profile_id") ?? "");
  if (!profileId) return { message: "Profile ID is required.", error: true };

  const supabase = await createClient();
  const { error } = await supabase.rpc("activate_business_ai_profile", { profile_id: profileId });
  if (error) return { message: error.message, error: true };

  revalidatePath("/admin/activations");
  revalidatePath("/activation");
  return { message: "Service marked live.", error: false };
}

export async function updateSupportTicketAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const ticketId = formData.get("ticket_id") as string | null;
  const newStatus = formData.get("new_status") as string | null;
  const resolutionNotes = (formData.get("resolution_notes") as string | null) || null;

  if (!ticketId || !newStatus) {
    return { message: "Ticket ID and status are required.", error: true };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_support_ticket", {
    target_ticket_id: ticketId,
    new_status: newStatus as never,
    resolution_notes: resolutionNotes
  });

  if (error) {
    return { message: error.message, error: true };
  }

  revalidatePath("/admin/support");
  return { message: "Ticket updated.", error: false };
}

export async function updateReliabilityEventAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const eventId = formData.get("event_id") as string | null;
  const newStatus = formData.get("new_status") as string | null;

  if (!eventId || !newStatus) {
    return { message: "Event ID and status are required.", error: true };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_reliability_event", {
    target_event_id: eventId,
    new_status: newStatus as never
  });

  if (error) {
    return { message: error.message, error: true };
  }

  revalidatePath("/admin/reliability-reviews");
  return { message: "Event updated.", error: false };
}
