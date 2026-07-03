import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

export async function getAdminBillingSubscriptions() {
  const supabase = createAdminClient();
  const [subsResult, orgsResult, locationsResult, plansResult] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("organizations").select("id,name"),
    supabase.from("locations").select("id,name"),
    supabase.from("billing_plans").select("id,name,billing_interval,activation_fee_cents,recurring_price_cents")
  ]);

  if (subsResult.error) throw subsResult.error;

  const orgNames = new Map((orgsResult.data ?? []).map((o) => [o.id, o.name]));
  const locNames = new Map((locationsResult.data ?? []).map((l) => [l.id, l.name]));
  const planMap  = new Map((plansResult.data ?? []).map((p) => [p.id, p]));

  return (subsResult.data ?? []).map((s) => {
    const plan = s.billing_plan_id ? (planMap.get(s.billing_plan_id) ?? null) : null;
    return {
      id:                  s.id,
      organizationName:    orgNames.get(s.organization_id) ?? s.organization_id,
      locationName:        s.location_id ? (locNames.get(s.location_id) ?? s.location_id) : null,
      planCode:            s.plan_code,
      planName:            plan?.name ?? null,
      billingInterval:     plan?.billing_interval ?? null,
      activationFeeCents:  plan?.activation_fee_cents ?? 0,
      recurringPriceCents: plan?.recurring_price_cents ?? 0,
      status:              s.status as string,
      scope:               s.scope,
      currentPeriodStart:  s.current_period_start,
      currentPeriodEnd:    s.current_period_end,
      paymentConfirmedAt:  s.payment_confirmed_at,
      activatedAt:         s.activated_at,
      gracePeriodEndsAt:   s.grace_period_ends_at,
      suspendedAt:         s.suspended_at,
      hasBillingPlan:      !!s.billing_plan_id,
      createdAt:           s.created_at
    };
  });
}

export type AdminBillingSubscription = Awaited<ReturnType<typeof getAdminBillingSubscriptions>>[number];

export async function getAdminBillingEvents(limit = 100) {
  const supabase = createAdminClient();
  const [eventsResult, orgsResult] = await Promise.all([
    supabase
      .from("billing_events")
      .select("id,organization_id,subscription_id,event_type,previous_status,new_status,actor_user_id,created_at")
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase.from("organizations").select("id,name")
  ]);

  if (eventsResult.error) throw eventsResult.error;

  const orgNames = new Map((orgsResult.data ?? []).map((o) => [o.id, o.name]));

  return (eventsResult.data ?? []).map((e) => ({
    id:               e.id,
    organizationName: orgNames.get(e.organization_id) ?? e.organization_id,
    subscriptionId:   e.subscription_id,
    eventType:        e.event_type as string,
    previousStatus:   e.previous_status as string | null,
    newStatus:        e.new_status as string | null,
    actorUserId:      e.actor_user_id,
    createdAt:        e.created_at
  }));
}

export type AdminBillingEvent = Awaited<ReturnType<typeof getAdminBillingEvents>>[number];
