import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { buildAppUrl } from "@/lib/email/links";
import { getOrganizationRecipient } from "@/lib/email/recipients";
import {
  sendActivationApproved,
  sendPaymentConfirmed,
  sendPaymentPastDue,
  sendSubscriptionReactivated,
  sendSubscriptionSuspended
} from "@/lib/email/senders";
import type { BillingNotificationEvent } from "./notifications";

// Mirrors createBillingNotifications: resolves the billing contact email for a
// subscription's organization and dispatches the matching lifecycle email through
// the existing outbox. Never throws — email failure must never interrupt a billing
// state transition.
export async function createBillingEmails(
  subscriptionId: string,
  event: BillingNotificationEvent
): Promise<void> {
  try {
    const supabase = createAdminClient();

    const { data: sub, error: subError } = await supabase
      .from("subscriptions")
      .select("organization_id, location_id")
      .eq("id", subscriptionId)
      .single();
    if (subError || !sub) return;

    const recipient = await getOrganizationRecipient(sub.organization_id);
    if (!recipient) return;

    const { data: org } = await supabase
      .from("organizations")
      .select("name")
      .eq("id", sub.organization_id)
      .single();
    const organizationName = org?.name ?? "your organization";

    let locationName = "your location";
    if (sub.location_id) {
      const { data: location } = await supabase
        .from("locations")
        .select("name")
        .eq("id", sub.location_id)
        .single();
      locationName = location?.name ?? locationName;
    }

    const dashboardUrl = buildAppUrl("/billing");
    const eventParams = {
      eventId:          `${subscriptionId}:${event}`,
      recipientEmail:   recipient.email,
      organizationName,
      locationName,
      dashboardUrl,
      organizationId:   sub.organization_id,
      locationId:       sub.location_id ?? undefined
    };

    switch (event) {
      case "payment_confirmed":
        await sendPaymentConfirmed(eventParams);
        break;
      case "activation_approved":
        await sendActivationApproved({ ...eventParams, activationId: eventParams.eventId });
        break;
      case "past_due":
        await sendPaymentPastDue(eventParams);
        break;
      case "suspended":
        await sendSubscriptionSuspended(eventParams);
        break;
      case "reactivated":
        await sendSubscriptionReactivated(eventParams);
        break;
    }
  } catch {
    // Email failure must never interrupt the billing state transition
  }
}
