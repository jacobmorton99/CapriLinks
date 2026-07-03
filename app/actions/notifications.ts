"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspace } from "@/lib/workspace";

export type NotificationActionState = { message: string; error: boolean };

export async function markNotificationReviewedAction(
  _prev: NotificationActionState,
  formData: FormData
): Promise<NotificationActionState> {
  const notificationId = String(formData.get("notification_id") ?? "").trim();
  if (!notificationId) return { message: "Notification ID is missing.", error: true };

  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_notification_reviewed", {
    target_notification_id: notificationId
  });
  if (error) return { message: error.message, error: true };

  revalidatePath("/notifications");
  return { message: "Marked as reviewed.", error: false };
}

export async function markAllNotificationsReviewedAction(
  _prev: NotificationActionState,
  _formData: FormData
): Promise<NotificationActionState> {
  const { current } = await getCurrentWorkspace();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mark_all_notifications_reviewed", {
    target_location_id: current.locationId
  });
  if (error) return { message: error.message, error: true };

  revalidatePath("/notifications");
  return { message: `${data ?? 0} notification${data === 1 ? "" : "s"} marked as reviewed.`, error: false };
}
