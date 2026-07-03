import "server-only";

import Stripe from "stripe";

import type { BillingProvider, ChargeParams, ChargeResult, PaymentMethodResult } from "../provider";

export class StripeBillingProvider implements BillingProvider {
  readonly name = "stripe";
  private readonly client: Stripe;

  private constructor(secretKey: string) {
    this.client = new Stripe(secretKey);
  }

  // Returns null when STRIPE_SECRET_KEY is absent or is not a test key —
  // this prevents a live-key accident and keeps the noop fallback active.
  static fromEnvironment(): StripeBillingProvider | null {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key || !key.startsWith("sk_test_")) return null;
    return new StripeBillingProvider(key);
  }

  isConfigured(): boolean {
    return true;
  }

  async createCustomer(orgId: string, metadata: Record<string, string>): Promise<string> {
    const customer = await this.client.customers.create({
      metadata: { org_id: orgId, ...metadata }
    });
    return customer.id;
  }

  async attachPaymentMethod(customerId: string, token: string): Promise<PaymentMethodResult> {
    const pm = await this.client.paymentMethods.attach(token, { customer: customerId });
    return {
      providerPaymentMethodId: pm.id,
      type:                   pm.type,
      displayBrand:           pm.card?.brand ?? null,
      displayLastFour:        pm.card?.last4 ?? null,
      expiryMonth:            pm.card?.exp_month ?? null,
      expiryYear:             pm.card?.exp_year ?? null
    };
  }

  async charge(params: ChargeParams): Promise<ChargeResult> {
    try {
      const intent = await this.client.paymentIntents.create(
        {
          amount:         params.amountCents,
          currency:       params.currency,
          customer:       params.providerCustomerId,
          payment_method: params.providerPaymentMethodId,
          confirm:        true,
          description:    params.description
        },
        { idempotencyKey: params.idempotencyKey }
      );
      return {
        success:           intent.status === "succeeded",
        providerChargeId:  intent.id,
        failureReason:     intent.status !== "succeeded" ? intent.status : null
      };
    } catch (err) {
      return {
        success:          false,
        providerChargeId: null,
        failureReason:    err instanceof Error ? err.message : "charge failed"
      };
    }
  }

  getClient(): Stripe {
    return this.client;
  }
}
