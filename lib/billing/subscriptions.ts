import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { createBillingNotifications } from "./notifications";
import { createBillingEmails } from "./email-notifications";
import type {
  ActivatedServiceType,
  BillingInterval,
  BillingSubscription,
  CreateSubscriptionResult,
  ActivationResult,
  GracePeriodSuspensionResult
} from "./types";

export async function getOrgSubscriptions(orgId: string): Promise<BillingSubscription[]> {
  try {
    const supabase = createAdminClient();

    // select("*") preserves the literal type so TypeScript can infer column shapes
    const { data: subs, error } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false });

    if (error || !subs) return [];

    // Collect distinct plan IDs then fetch in a single round-trip
    const planIds = [
      ...new Set(subs.map((s) => s.billing_plan_id).filter(Boolean) as string[])
    ];

    const planMap = new Map<string, Record<string, unknown>>();
    if (planIds.length > 0) {
      const { data: plans } = await supabase
        .from("billing_plans")
        .select("*")
        .in("id", planIds);
      if (plans) {
        for (const plan of plans) {
          planMap.set(plan.id, plan as unknown as Record<string, unknown>);
        }
      }
    }

    return subs.map((row) => {
      const plan = row.billing_plan_id ? (planMap.get(row.billing_plan_id) ?? null) : null;
      return {
        id:                row.id,
        organizationId:    row.organization_id,
        locationId:        row.location_id,
        scope:             row.scope as BillingSubscription["scope"],
        planCode:          row.plan_code,
        billingPlanId:     row.billing_plan_id,
        status:            row.status as BillingSubscription["status"],
        entitlements:      (row.entitlements as Record<string, boolean>) ?? {},
        currentPeriodStart: row.current_period_start,
        currentPeriodEnd:  row.current_period_end,
        activatedAt:       row.activated_at,
        gracePeriodEndsAt: row.grace_period_ends_at,
        plan: plan
          ? {
              planCode:            plan.plan_code as string,
              package:             plan.package as ActivatedServiceType,
              name:                plan.name as string,
              billingInterval:     plan.billing_interval as BillingInterval,
              recurringPriceCents: plan.recurring_price_cents as number
            }
          : null
      };
    });
  } catch {
    return [];
  }
}

export async function createPendingSubscription(
  planId: string,
  locationId?: string
): Promise<CreateSubscriptionResult> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("create_pending_subscription", {
    p_plan_id:     planId,
    p_location_id: locationId ?? null
  });
  if (error) throw new Error(error.message);
  const result = data as Record<string, string>;
  return {
    subscriptionId: result.subscription_id,
    planCode:       result.plan_code,
    status:         result.status as CreateSubscriptionResult["status"]
  };
}

export async function approveSubscriptionActivation(
  subscriptionId: string
): Promise<ActivationResult> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("approve_subscription_activation", {
    p_subscription_id: subscriptionId
  });
  if (error) throw new Error(error.message);
  const result = data as Record<string, string>;
  return {
    subscriptionId: result.subscription_id,
    status:         result.status as ActivationResult["status"],
    activatedAt:    result.activated_at,
    periodEnd:      result.period_end
  };
}

export async function confirmSubscriptionPayment(
  subscriptionId: string
): Promise<{ subscriptionId: string; status: string }> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("confirm_subscription_payment", {
    p_subscription_id:   subscriptionId,
    p_payment_method_id: null
  });
  if (error) throw new Error(error.message);
  const result = data as Record<string, string>;
  return { subscriptionId: result.subscription_id, status: result.status };
}

export async function reactivateSubscription(
  subscriptionId: string
): Promise<{ subscriptionId: string; status: string }> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("reactivate_subscription", {
    p_subscription_id:   subscriptionId,
    p_payment_method_id: null
  });
  if (error) throw new Error(error.message);
  const result = data as Record<string, string>;
  return { subscriptionId: result.subscription_id, status: result.status };
}

// Suspends all subscriptions whose grace period has expired.
// Designed to be called by the billing cron once per day.
export async function suspendExpiredGracePeriods(): Promise<GracePeriodSuspensionResult> {
  const result: GracePeriodSuspensionResult = { suspended: 0, errors: 0 };
  const supabase = createAdminClient();
  const { data: candidates, error } = await supabase.rpc(
    "get_grace_period_expired_subscriptions"
  );
  if (error) throw new Error(error.message);
  if (!candidates) throw new Error("Grace-period candidate lookup returned no result");

  const rows = candidates as Array<{ subscription_id: string }>;
  const outcomes = await Promise.allSettled(
    rows.map(async (row) => {
      const { error: suspendError } = await supabase.rpc("suspend_subscription", {
        p_subscription_id: row.subscription_id
      });
      if (suspendError) throw new Error(suspendError.message);
      result.suspended += 1;
      // Notify customer: access suspended due to unresolved payment
      await createBillingNotifications(row.subscription_id, "suspended");
      await createBillingEmails(row.subscription_id, "suspended");
    })
  );
  result.errors = outcomes.filter((outcome) => outcome.status === "rejected").length;
  if (result.errors > 0) {
    throw new Error(`Failed to suspend ${result.errors} expired subscription(s)`);
  }
  return result;
}
