import "server-only";

import Stripe from "stripe";

function getClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !key.startsWith("sk_test_")) return null;
  return new Stripe(key);
}

// Stable internal plan codes—not legacy database display names—select the
// recurring and one-time Stripe Prices. A non-zero setup fee without its own
// one-time Price fails back to manual billing instead of silently undercharging.
function priceIdsForPlan(planCode: string, activationFeeCents: number) {
  const map: Record<string, string | undefined> = {
    communication_hub_monthly: process.env.STRIPE_PRICE_STANDARD,
    ai_front_desk_monthly: process.env.STRIPE_PRICE_PRO,
    ai_business_operations_monthly: process.env.STRIPE_PRICE_PRO_PLUS
  };
  const setupMap: Record<string, string | undefined> = {
    communication_hub_monthly: process.env.STRIPE_PRICE_STANDARD_SETUP,
    ai_front_desk_monthly: process.env.STRIPE_PRICE_PRO_SETUP,
    ai_business_operations_monthly: process.env.STRIPE_PRICE_PRO_PLUS_SETUP
  };
  const recurringPriceId = map[planCode] ?? null;
  const setupPriceId = setupMap[planCode] ?? null;
  if (!recurringPriceId || (activationFeeCents > 0 && !setupPriceId)) return null;
  return { recurringPriceId, setupPriceId: activationFeeCents > 0 ? setupPriceId : null };
}

export function isStripeCheckoutCatalogConfigured() {
  return Boolean(
    process.env.BACC_STRIPE_CHECKOUT_ENABLED === "true"
    && getClient()
    && priceIdsForPlan("communication_hub_monthly", 0)
    && priceIdsForPlan("ai_front_desk_monthly", 29_900)
  );
}

export interface CheckoutSessionParams {
  planCode:       string;
  activationFeeCents: number;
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
  if (!stripe || !isStripeCheckoutCatalogConfigured()) return null;

  const priceIds = priceIdsForPlan(params.planCode, params.activationFeeCents);
  if (!priceIds) return null;

  const sessionMeta: Stripe.MetadataParam = {
    subscription_id: params.subscriptionId,
    organization_id: params.organizationId
  };

  const session = await stripe.checkout.sessions.create({
    mode:          "subscription",
    line_items:    [
      { price: priceIds.recurringPriceId, quantity: 1 },
      ...(priceIds.setupPriceId ? [{ price: priceIds.setupPriceId, quantity: 1 }] : [])
    ],
    success_url:   params.successUrl,
    cancel_url:    params.cancelUrl,
    customer_email: params.customerEmail,
    metadata:      sessionMeta,
    subscription_data: { metadata: sessionMeta }
  });

  return session.url ?? null;
}
