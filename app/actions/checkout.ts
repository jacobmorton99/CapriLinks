"use server";

import { redirect } from "next/navigation";

import { createStripeCheckoutSession } from "@/lib/billing/stripe-checkout";
import { isRealBillingProviderConfigured } from "@/lib/billing/registry";
import { getPlanById } from "@/lib/billing/plans";
import { buildAppUrl } from "@/lib/email/links";
import { createClient } from "@/lib/supabase/server";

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

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const { data: membership } = await supabase
    .from("organization_memberships")
    .select("organization_id")
    .eq("user_id", user.id)
    .eq("status", "active")
    .single();
  const organizationId = membership?.organization_id ?? "";

  const { data, error } = await supabase.rpc("create_pending_subscription", {
    p_plan_id:     planId,
    p_location_id: locationId || null
  });
  if (error) throw new Error(error.message);

  const result = data as Record<string, string>;
  const subscriptionId = result.subscription_id;

  if (isRealBillingProviderConfigured() && subscriptionId) {
    const plan = await getPlanById(planId);
    if (plan) {
      const checkoutUrl = await createStripeCheckoutSession({
        planName:       plan.name,
        subscriptionId,
        organizationId,
        successUrl: buildAppUrl("/activation?payment=success"),
        cancelUrl:  buildAppUrl("/billing?payment=cancelled")
      });
      if (checkoutUrl) redirect(checkoutUrl);
    }
  }

  redirect("/billing");
}
