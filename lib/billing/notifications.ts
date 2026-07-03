import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

export type BillingNotificationEvent =
  | "payment_confirmed"
  | "activation_approved"
  | "past_due"
  | "suspended"
  | "reactivated";

interface NotificationContent {
  title: string;
  detail: string;
  actionUrl: string;
  requiresReview: boolean;
}

const CONTENT: Record<BillingNotificationEvent, NotificationContent> = {
  payment_confirmed: {
    title: "Payment Confirmed",
    detail:
      "Your payment has been received and confirmed. Your subscription is now under activation review — you will be notified as soon as access is granted.",
    actionUrl: "/billing",
    requiresReview: false
  },
  activation_approved: {
    title: "Subscription Activated",
    detail:
      "Your subscription is now active and product access has been unlocked. Head to your dashboard to get started.",
    actionUrl: "/billing",
    requiresReview: false
  },
  past_due: {
    title: "Payment Past Due",
    detail:
      "A payment issue has been flagged on your account. Your access continues during the 7-day grace period. Contact the billing team to resolve this before service is affected.",
    actionUrl: "/billing",
    requiresReview: true
  },
  suspended: {
    title: "Account Suspended",
    detail:
      "Your subscription has been suspended due to an unresolved payment. Product access is now restricted. Contact the billing team to restore your access.",
    actionUrl: "/billing",
    requiresReview: true
  },
  reactivated: {
    title: "Access Restored",
    detail:
      "Your subscription has been reactivated and product access has been fully restored. Welcome back.",
    actionUrl: "/billing",
    requiresReview: false
  }
};

// Creates in-app notifications for a billing lifecycle event.
// For location-scoped subscriptions, one notification is created for the location.
// For org-scoped subscriptions (no location_id), a notification is created for
// every location in the org so it appears in each workspace's notification feed.
// Never throws — notification failure must not interrupt the billing operation.
export async function createBillingNotifications(
  subscriptionId: string,
  event: BillingNotificationEvent
): Promise<void> {
  try {
    const supabase = createAdminClient();
    const content = CONTENT[event];

    const { data: sub, error: subError } = await supabase
      .from("subscriptions")
      .select("organization_id, location_id, scope")
      .eq("id", subscriptionId)
      .single();

    if (subError || !sub) return;

    let locationIds: string[];

    if (sub.location_id) {
      locationIds = [sub.location_id];
    } else {
      // Org-scoped subscription: fan out to every location in the org
      const { data: locs } = await supabase
        .from("locations")
        .select("id")
        .eq("organization_id", sub.organization_id);
      locationIds = (locs ?? []).map((l) => l.id);
    }

    if (locationIds.length === 0) return;

    await Promise.allSettled(
      locationIds.map((locationId) =>
        supabase.from("notifications").insert({
          organization_id:   sub.organization_id,
          location_id:       locationId,
          type:              "billing" as const,
          title:             content.title,
          detail:            content.detail,
          action_url:        content.actionUrl,
          requires_review:   content.requiresReview,
          deduplication_key: `billing:${event}:${subscriptionId}:${locationId}`
        })
      )
    );
  } catch {
    // Notification failure must never interrupt the billing state transition
  }
}
