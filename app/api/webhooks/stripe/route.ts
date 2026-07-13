import { NextResponse } from "next/server";
import Stripe from "stripe";

import { createBillingEmails } from "@/lib/billing/email-notifications";
import { createBillingNotifications } from "@/lib/billing/notifications";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !key.startsWith("sk_test_")) return null;
  return new Stripe(key);
}

async function readSubscriptionStatus(subscriptionId: string): Promise<string | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("subscriptions")
    .select("status")
    .eq("id", subscriptionId)
    .maybeSingle();
  if (error) throw new Error(`Could not verify subscription state: ${error.message}`);
  return data?.status ?? null;
}

// Confirms payment on our DB subscription only after Checkout reports paid.
// A completed session can still be unpaid for asynchronous payment methods.
async function handleCheckoutCompleted(session: Stripe.Checkout.Session): Promise<void> {
  if (session.payment_status !== "paid") return;
  const subscriptionId = session.metadata?.subscription_id;
  if (!subscriptionId) return;

  const supabase = createAdminClient();
  const { error } = await supabase.rpc("confirm_subscription_payment", {
    p_subscription_id: subscriptionId
  });
  if (error) {
    const status = await readSubscriptionStatus(subscriptionId);
    if (["active", "past_due", "paused", "cancelled", "expired"].includes(status ?? "")) return;
    if (status !== "pending_activation") {
      throw new Error(`Could not confirm paid Checkout session: ${error.message}`);
    }
  }

  await createBillingNotifications(subscriptionId, "payment_confirmed");
  await createBillingEmails(subscriptionId, "payment_confirmed");
}

// Starts the 7-day grace period on our DB subscription when a recurring invoice fails.
// In Stripe API v2025+, the subscription reference lives at invoice.parent.subscription_details.subscription.
// Looks up our subscription ID via metadata on the Stripe subscription object —
// no extra DB column needed.
async function handleInvoicePaymentFailed(
  invoice: Stripe.Invoice,
  stripe: Stripe
): Promise<void> {
  const subRef = invoice.parent?.subscription_details?.subscription;
  const stripeSubId =
    typeof subRef === "string" ? subRef : (subRef as Stripe.Subscription | null)?.id;

  if (!stripeSubId) return;

  const stripeSub = await stripe.subscriptions.retrieve(stripeSubId);
  const subscriptionId = stripeSub.metadata?.subscription_id;
  if (!subscriptionId) return;

  const supabase = createAdminClient();
  const { error } = await supabase.rpc("fail_subscription_payment", {
    p_subscription_id: subscriptionId
  });
  if (error) {
    const status = await readSubscriptionStatus(subscriptionId);
    if (["paused", "cancelled", "expired"].includes(status ?? "")) return;
    if (status !== "past_due") {
      throw new Error(`Could not start the past-due grace period: ${error.message}`);
    }
  }

  await createBillingNotifications(subscriptionId, "past_due");
  await createBillingEmails(subscriptionId, "past_due");
}

export async function POST(request: Request): Promise<NextResponse> {
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json({ error: "Payment provider not configured" }, { status: 503 });
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json({ error: "Webhook secret not configured" }, { status: 503 });
  }

  const body = await request.text();
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch {
    return NextResponse.json({ error: "Webhook signature verification failed" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;
      case "invoice.payment_failed":
        await handleInvoicePaymentFailed(event.data.object as Stripe.Invoice, stripe);
        break;
    }
  } catch (err) {
    // Return a retryable error until durable event-ledger processing and
    // reconciliation are implemented; silently acknowledging would lose state.
    console.error(`[stripe-webhook] handler error for ${event.type}:`, err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
