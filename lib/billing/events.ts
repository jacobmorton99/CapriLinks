import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { BillingEventType, SubscriptionStatus } from "./types";

export async function recordBillingEvent(params: {
  organizationId: string;
  subscriptionId?: string;
  eventType: BillingEventType;
  previousStatus?: SubscriptionStatus;
  newStatus?: SubscriptionStatus;
  actorUserId?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const supabase = createAdminClient();
    await supabase.from("billing_events").insert({
      organization_id:  params.organizationId,
      subscription_id:  params.subscriptionId ?? null,
      event_type:       params.eventType,
      previous_status:  params.previousStatus ?? null,
      new_status:       params.newStatus ?? null,
      actor_user_id:    params.actorUserId ?? null,
      metadata:         (params.metadata ?? {}) as never
    });
  } catch {
    // Billing event write failure must never interrupt the operation that triggered it
  }
}
