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

// Returns the effective access level for an organization.
// Uses React cache() so multiple server components in the same render pass
// share one DB round-trip.
export const getCustomerAccess = cache(
  async (organizationId: string): Promise<CustomerAccess> => {
    try {
      const supabase = createAdminClient();
      const { data: subs } = await supabase
        .from("subscriptions")
        .select("status, grace_period_ends_at")
        .eq("organization_id", organizationId);

      if (!subs || subs.length === 0) {
        return { level: "no_subscription", gracePeriodEndsAt: null, isTrialing: false };
      }

      // Find the subscription with the best access priority
      const best = subs.reduce((prev, curr) => {
        const prevScore = ACCESS_PRIORITY[prev.status] ?? -1;
        const currScore = ACCESS_PRIORITY[curr.status] ?? -1;
        return currScore > prevScore ? curr : prev;
      });

      const bestStatus = best.status as string;
      const isTrialing  = bestStatus === "trialing";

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
      // On DB failure, fail open for trialing/active customers to avoid
      // locking out users during an outage. Products themselves will
      // return empty data; the gate is a UX guardrail, not a security boundary.
      return { level: "active", gracePeriodEndsAt: null, isTrialing: false };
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
