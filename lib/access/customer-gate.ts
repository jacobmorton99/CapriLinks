import "server-only";

import { cache } from "react";

import { createAdminClient } from "@/lib/supabase/admin";

export type AccessLevel =
  | "no_subscription"
  | "pending_payment"
  | "pending_activation"
  | "active"
  | "past_due"
  | "suspended"
  | "cancelled"
  | "expired";

export interface CustomerAccess {
  level: AccessLevel;
  gracePeriodEndsAt: string | null;
  isTrialing: boolean;
}

// Priority order — higher index = better access. Used to find the "best" status
// when an org has multiple subscriptions (e.g. one active, one pending).
const ACCESS_PRIORITY: Record<string, number> = {
  active:              7,
  trialing:            6,
  past_due:            5,
  pending_activation:  4,
  pending_payment:     3,
  paused:              2,
  suspended:           1,
  cancelled:           0,
  expired:             0
};

// Returns the effective access level for one location. Subscription rows are
// accepted only when their stored plan/scope agrees with the billing catalog
// and that scope explicitly covers this location. Legacy or ambiguous rows
// do not grant portal product access.
// Uses React cache() so multiple server components in the same render pass
// share the same reads.
export const getCustomerAccess = cache(
  async (organizationId: string, locationId: string): Promise<CustomerAccess> => {
    try {
      const supabase = createAdminClient();
      const { data: location, error: locationError } = await supabase
        .from("locations")
        .select("id")
        .eq("id", locationId)
        .eq("organization_id", organizationId)
        .maybeSingle();
      if (locationError || !location) {
        return { level: "no_subscription", gracePeriodEndsAt: null, isTrialing: false };
      }

      const { data: subs, error: subscriptionsError } = await supabase
        .from("subscriptions")
        .select("status, grace_period_ends_at, location_id, scope, plan_code, billing_plan_id")
        .eq("organization_id", organizationId);
      if (subscriptionsError) throw subscriptionsError;

      if (!subs || subs.length === 0) {
        return { level: "no_subscription", gracePeriodEndsAt: null, isTrialing: false };
      }

      const billingPlanIds = Array.from(new Set(subs.map((sub) => sub.billing_plan_id).filter((id): id is string => Boolean(id))));
      if (billingPlanIds.length === 0) {
        return { level: "no_subscription", gracePeriodEndsAt: null, isTrialing: false };
      }

      const { data: plans, error: plansError } = await supabase
        .from("billing_plans")
        .select("id, plan_code, scope, package")
        .in("id", billingPlanIds);
      if (plansError) throw plansError;

      const planById = new Map((plans ?? []).map((plan) => [plan.id, plan]));
      const applicableSubscriptions = subs.filter((subscription) => {
        if (!subscription.billing_plan_id) return false;
        const plan = planById.get(subscription.billing_plan_id);
        if (!plan || plan.plan_code !== subscription.plan_code || plan.scope !== subscription.scope) return false;
        if (subscription.scope === "organization" && plan.package === "ai_business_operations") return false;
        if (subscription.scope === "location") return subscription.location_id === locationId;
        return subscription.scope === "organization" && subscription.location_id === null;
      });

      if (applicableSubscriptions.length === 0) {
        return { level: "no_subscription", gracePeriodEndsAt: null, isTrialing: false };
      }

      // Find the subscription with the best access priority
      const accessScore = (subscription: (typeof applicableSubscriptions)[number]) => {
        if (
          subscription.status === "past_due" &&
          (!subscription.grace_period_ends_at || new Date(subscription.grace_period_ends_at).getTime() <= Date.now())
        ) {
          return ACCESS_PRIORITY.suspended;
        }
        return ACCESS_PRIORITY[subscription.status] ?? -1;
      };
      const best = applicableSubscriptions.reduce((prev, curr) => {
        const prevScore = accessScore(prev);
        const currScore = accessScore(curr);
        return currScore > prevScore ? curr : prev;
      });

      const bestStatus = best.status as string;
      const isTrialing  = bestStatus === "trialing";

      if (
        bestStatus === "past_due" &&
        (!best.grace_period_ends_at || new Date(best.grace_period_ends_at).getTime() <= Date.now())
      ) {
        return { level: "suspended", gracePeriodEndsAt: best.grace_period_ends_at ?? null, isTrialing: false };
      }

      // Trialing = legacy trial accounts with full access
      if (isTrialing) {
        return { level: "active", gracePeriodEndsAt: null, isTrialing: true };
      }

      // Map paused → suspended (same gate behaviour)
      const level: AccessLevel =
        bestStatus === "paused"
          ? "suspended"
          : ((bestStatus as AccessLevel) in ACCESS_PRIORITY
              ? (bestStatus as AccessLevel)
              : "no_subscription");

      return {
        level,
        gracePeriodEndsAt: best.grace_period_ends_at ?? null,
        isTrialing: false
      };
    } catch {
      // Unknown database state cannot prove this location has a valid package.
      // Fail closed; RLS remains authoritative for every downstream query too.
      return { level: "no_subscription", gracePeriodEndsAt: null, isTrialing: false };
    }
  }
);

export const isCustomerLocationLive = cache(
  async (organizationId: string, locationId: string): Promise<boolean> => {
    try {
      const supabase = createAdminClient();
      const { data, error } = await supabase
        .from("managed_activations")
        .select("status,active_profile_revision_id")
        .eq("organization_id", organizationId)
        .eq("location_id", locationId)
        .maybeSingle();
      if (error || !data) return false;
      return data.status === "live" && Boolean(data.active_profile_revision_id);
    } catch {
      return false;
    }
  }
);

export function canAccessProduct(access: CustomerAccess): boolean {
  return access.level === "active" || access.level === "past_due";
}

export type BlockedLevel = "suspended" | "cancelled" | "expired";

export function isBlocked(
  access: CustomerAccess
): access is CustomerAccess & { level: BlockedLevel } {
  return (["suspended", "cancelled", "expired"] as string[]).includes(access.level);
}
