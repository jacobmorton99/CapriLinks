import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { BillingPlan } from "./types";

function mapPlan(row: Record<string, unknown>): BillingPlan {
  return {
    id:                   row.id as string,
    planCode:             row.plan_code as string,
    package:              row.package as BillingPlan["package"],
    name:                 row.name as string,
    billingInterval:      row.billing_interval as BillingPlan["billingInterval"],
    scope:                row.scope as BillingPlan["scope"],
    activationFeeCents:   (row.activation_fee_cents as number) ?? 0,
    recurringPriceCents:  (row.recurring_price_cents as number) ?? 0,
    entitlementsTemplate: (row.entitlements_template as Record<string, boolean>) ?? {},
    locationLimit:        (row.location_limit as number | null) ?? null,
    seatLimit:            (row.seat_limit as number | null) ?? null,
    sortOrder:            (row.sort_order as number) ?? 0
  };
}

export async function getBillingPlans(): Promise<BillingPlan[]> {
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc("get_billing_plans");
    if (error || !data) return [];
    return (data as Record<string, unknown>[]).map(mapPlan);
  } catch {
    return [];
  }
}

export async function getPlanByCode(planCode: string): Promise<BillingPlan | null> {
  const plans = await getBillingPlans();
  return plans.find((p) => p.planCode === planCode) ?? null;
}

export async function getPlanById(planId: string): Promise<BillingPlan | null> {
  const plans = await getBillingPlans();
  return plans.find((p) => p.id === planId) ?? null;
}
