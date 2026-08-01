"use server";

import { redirect } from "next/navigation";

import { createStripeCheckoutSession, isStripeCheckoutCatalogConfigured } from "@/lib/billing/stripe-checkout";
import { getPlanById } from "@/lib/billing/plans";
import { buildAppUrl } from "@/lib/email/links";
import { planSlugFromCode } from "@/lib/package-identity";
import { createClient } from "@/lib/supabase/server";

async function getChargeableStandardPlan(planId: string) {
  const plan = await getPlanById(planId);
  if (!plan) throw new Error("Billing plan is not available");
  if (planSlugFromCode(plan.planCode) !== "standard") {
    throw new Error("Only the current managed Standard AI Receptionist service is available for general checkout");
  }
  return plan;
}

async function createHostedCheckoutUrl(params: {
  planId: string;
  subscriptionId: string;
  organizationId: string;
  customerEmail?: string;
}) {
  const plan = await getChargeableStandardPlan(params.planId);

  return createStripeCheckoutSession({
    planCode: plan.planCode,
    activationFeeCents: plan.activationFeeCents,
    subscriptionId: params.subscriptionId,
    organizationId: params.organizationId,
    customerEmail: params.customerEmail,
    successUrl: buildAppUrl("/activation?payment=success"),
    cancelUrl: buildAppUrl("/billing?payment=cancelled")
  });
}

// Creates a pending_payment subscription in DB, then:
//   - If a real payment provider is configured: redirects to a hosted checkout session.
//   - Otherwise: stays in manual billing mode and redirects to /billing.
//
// This replaces selectPlanAction as the plan form action when the provider is live,
// but the underlying DB flow (create_pending_subscription RPC) is identical.
export async function beginCheckoutAction(formData: FormData): Promise<void> {
  const planId     = formData.get("planId") as string | null;
  const locationId = formData.get("locationId") as string | null;

  if (!planId) throw new Error("planId is required");

  // Validate the commercial package before creating any pending subscription.
  // This keeps Pro and every unknown/retired plan out of both manual and hosted checkout.
  await getChargeableStandardPlan(planId);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  let organizationId: string;
  if (locationId) {
    const { data: location } = await supabase
      .from("locations")
      .select("organization_id")
      .eq("id", locationId)
      .eq("is_active", true)
      .maybeSingle();
    if (!location) throw new Error("Active location access is required");

    const { data: membership } = await supabase
      .from("organization_memberships")
      .select("organization_id")
      .eq("organization_id", location.organization_id)
      .eq("user_id", user.id)
      .eq("status", "active")
      .in("role", ["owner", "admin"])
      .maybeSingle();
    if (!membership) throw new Error("Organization owner or admin access is required for this location");
    organizationId = membership.organization_id;
  } else {
    const { data: memberships } = await supabase
      .from("organization_memberships")
      .select("organization_id")
      .eq("user_id", user.id)
      .eq("status", "active")
      .in("role", ["owner", "admin"])
      .limit(2);
    if (memberships?.length !== 1) {
      throw new Error("Select an organization before creating an organization-scoped subscription");
    }
    organizationId = memberships[0].organization_id;
  }

  const { data, error } = await supabase.rpc("create_pending_subscription", {
    p_plan_id:     planId,
    p_location_id: locationId || null
  });
  if (error) throw new Error(error.message);

  const result = data as Record<string, string>;
  const subscriptionId = result.subscription_id;

  if (subscriptionId && isStripeCheckoutCatalogConfigured()) {
    let checkoutUrl: string | null = null;
    try {
      checkoutUrl = await createHostedCheckoutUrl({
        planId,
        subscriptionId,
        organizationId,
        customerEmail: user.email
      });
    } catch {
      // The pending record stays recoverable from Billing; do not turn a
      // transient provider error into a dead-end action error.
    }
    if (checkoutUrl) redirect(checkoutUrl);
    redirect("/billing?payment=retry");
  }

  redirect("/billing");
}

// A cancelled or failed hosted session must not strand the pending record.
// This action reuses the same tenant-owned subscription and creates a fresh
// Checkout Session; the webhook still confirms the original subscription ID.
export async function resumeCheckoutAction(formData: FormData): Promise<void> {
  const subscriptionId = formData.get("subscriptionId") as string | null;
  if (!subscriptionId) throw new Error("subscriptionId is required");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("id, organization_id, billing_plan_id, status")
    .eq("id", subscriptionId)
    .eq("status", "pending_payment")
    .maybeSingle();

  if (!subscription) throw new Error("Pending subscription access is required");
  const { data: membership } = await supabase
    .from("organization_memberships")
    .select("organization_id")
    .eq("organization_id", subscription.organization_id)
    .eq("user_id", user.id)
    .eq("status", "active")
    .in("role", ["owner", "admin"])
    .maybeSingle();
  if (!membership) throw new Error("Organization owner or admin access is required for this subscription");

  if (!subscription.billing_plan_id) {
    redirect("/billing?payment=manual");
  }
  await getChargeableStandardPlan(subscription.billing_plan_id);
  if (!isStripeCheckoutCatalogConfigured()) redirect("/billing?payment=manual");

  let checkoutUrl: string | null = null;
  try {
    checkoutUrl = await createHostedCheckoutUrl({
      planId: subscription.billing_plan_id,
      subscriptionId: subscription.id,
      organizationId: subscription.organization_id,
      customerEmail: user.email
    });
  } catch {
    // Keep the pending subscription visible and retryable.
  }

  if (checkoutUrl) redirect(checkoutUrl);
  redirect("/billing?payment=retry");
}
