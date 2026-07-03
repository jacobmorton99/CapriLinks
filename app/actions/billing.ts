"use server";

import { redirect } from "next/navigation";

import { createBillingNotifications } from "@/lib/billing/notifications";
import { createBillingEmails } from "@/lib/billing/email-notifications";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// ─── CUSTOMER ACTIONS ────────────────────────────────────────────────────────

// Creates a pending_payment subscription for the current user's organization.
// Must be called from the user's session context — the RPC uses auth.uid()
// to resolve the organization, so it cannot be called via service role.
export async function selectPlanAction(formData: FormData): Promise<void> {
  const planId     = formData.get("planId") as string | null;
  const locationId = formData.get("locationId") as string | null;

  if (!planId) throw new Error("planId is required");

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_pending_subscription", {
    p_plan_id:     planId,
    p_location_id: locationId || null
  });

  if (error) throw new Error(error.message);
  redirect("/billing");
}

// ─── ADMIN ACTIONS ────────────────────────────────────────────────────────────

// Confirms that payment was collected for a pending_payment subscription.
// Moves it to pending_activation and creates the activation-fee invoice.
// Uses admin client (service_role) — the RPC allows service_role callers.
export async function adminConfirmPaymentAction(formData: FormData): Promise<void> {
  const subscriptionId = formData.get("subscriptionId") as string | null;
  if (!subscriptionId) throw new Error("subscriptionId is required");

  const supabase = createAdminClient();
  const { error } = await supabase.rpc("confirm_subscription_payment", {
    p_subscription_id:   subscriptionId,
    p_payment_method_id: null
  });

  if (error) throw new Error(error.message);

  // Notify customer: payment received, activation under review
  await createBillingNotifications(subscriptionId, "payment_confirmed");
  await createBillingEmails(subscriptionId, "payment_confirmed");

  redirect("/admin/billing");
}

// Approves activation for a pending_activation subscription.
// Uses the user's session client — the RPC checks has_platform_role,
// which requires a valid JWT to resolve the caller's platform roles.
export async function adminApproveActivationAction(formData: FormData): Promise<void> {
  const subscriptionId = formData.get("subscriptionId") as string | null;
  if (!subscriptionId) throw new Error("subscriptionId is required");

  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_subscription_activation", {
    p_subscription_id: subscriptionId
  });

  if (error) throw new Error(error.message);

  // Notify customer: subscription is live, product access unlocked
  await createBillingNotifications(subscriptionId, "activation_approved");
  await createBillingEmails(subscriptionId, "activation_approved");

  redirect("/admin/billing");
}

// Marks a subscription as past_due and starts the 7-day grace period.
// Used in manual billing when a customer's payment lapses. Notifies the customer.
// Uses admin client (service_role) — the RPC allows service_role callers.
export async function adminMarkPastDueAction(formData: FormData): Promise<void> {
  const subscriptionId = formData.get("subscriptionId") as string | null;
  if (!subscriptionId) throw new Error("subscriptionId is required");

  const supabase = createAdminClient();
  const { error } = await supabase.rpc("fail_subscription_payment", {
    p_subscription_id: subscriptionId
  });

  if (error) throw new Error(error.message);

  // Notify customer: payment issue, service continues during grace period
  await createBillingNotifications(subscriptionId, "past_due");
  await createBillingEmails(subscriptionId, "past_due");

  redirect("/admin/billing");
}

// Reactivates a suspended subscription.
// Uses admin client (service_role) — the RPC allows service_role callers.
export async function adminReactivateAction(formData: FormData): Promise<void> {
  const subscriptionId = formData.get("subscriptionId") as string | null;
  if (!subscriptionId) throw new Error("subscriptionId is required");

  const supabase = createAdminClient();
  const { error } = await supabase.rpc("reactivate_subscription", {
    p_subscription_id:   subscriptionId,
    p_payment_method_id: null
  });

  if (error) throw new Error(error.message);

  // Notify customer: access restored
  await createBillingNotifications(subscriptionId, "reactivated");
  await createBillingEmails(subscriptionId, "reactivated");

  redirect("/admin/billing");
}
