import "server-only";

import Stripe from "stripe";

function getClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !key.startsWith("sk_test_")) return null;
  return new Stripe(key);
}

// Maps plan names (as stored in billing_plans.name) to Stripe Price IDs.
// Names are normalized: lower-cased, spaces removed, "+" → "plus".
function priceIdForPlanName(planName: string): string | null {
  const normalized = planName.toLowerCase().replace(/\s+/g, "").replace(/\+/g, "plus");
  const map: Record<string, string | undefined> = {
    standard: process.env.STRIPE_PRICE_STANDARD,
    pro:      process.env.STRIPE_PRICE_PRO,
    proplus:  process.env.STRIPE_PRICE_PRO_PLUS
  };
  return map[normalized] ?? null;
}

export interface CheckoutSessionParams {
  planName:       string;
  subscriptionId: string;
  organizationId: string;
  successUrl:     string;
  cancelUrl:      string;
  customerEmail?: string;
}

// Creates a Stripe Checkout Session in subscription mode and returns the hosted URL.
// Returns null if Stripe is not configured or no price ID is mapped for the plan.
// Both the session and the underlying subscription carry subscription_id in metadata
// so webhooks can find the matching DB record for invoice events.
export async function createStripeCheckoutSession(
  params: CheckoutSessionParams
): Promise<string | null> {
  const stripe = getClient();
  if (!stripe) return null;

  const priceId = priceIdForPlanName(params.planName);
  if (!priceId) return null;

  const sessionMeta: Stripe.MetadataParam = {
    subscription_id: params.subscriptionId,
    organization_id: params.organizationId
  };

  const session = await stripe.checkout.sessions.create({
    mode:          "subscription",
    line_items:    [{ price: priceId, quantity: 1 }],
    success_url:   params.successUrl,
    cancel_url:    params.cancelUrl,
    customer_email: params.customerEmail,
    metadata:      sessionMeta,
    subscription_data: { metadata: sessionMeta }
  });

  return session.url ?? null;
}
