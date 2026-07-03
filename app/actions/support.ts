"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspace } from "@/lib/workspace";
import { sendSupportAcknowledgement } from "@/lib/email/senders";
import { buildAppUrl } from "@/lib/email/links";

export type SupportActionState = { message: string; error: boolean };

const initialState: SupportActionState = { message: "", error: false };
export { initialState as supportActionInitialState };

export async function createSupportTicketAction(
  _previousState: SupportActionState,
  formData: FormData
): Promise<SupportActionState> {
  const subject     = String(formData.get("subject") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  if (!subject || !description) {
    return { message: "Subject and description are required.", error: true };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { message: "You must be signed in to submit a support request.", error: true };

  const { current } = await getCurrentWorkspace();

  const { data: ticket, error } = await supabase
    .from("support_tickets")
    .insert({
      organization_id:   current.organizationId,
      location_id:       current.locationId,
      requester_user_id: user.id,
      subject,
      description
    })
    .select("id")
    .single();

  if (error || !ticket) {
    return { message: error?.message ?? "Failed to submit support request.", error: true };
  }

  try {
    if (user.email) {
      await sendSupportAcknowledgement({
        ticketId:       ticket.id,
        recipientEmail: user.email,
        ticketSubject:  subject,
        statusUrl:      buildAppUrl("/support"),
        organizationId: current.organizationId
      });
    }
  } catch {
    // Email failure must never block ticket creation
  }

  revalidatePath("/support");
  return { message: "Support request submitted. We'll be in touch shortly.", error: false };
}
