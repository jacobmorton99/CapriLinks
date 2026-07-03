import "server-only";

import type { BillingProvider, ChargeParams, ChargeResult, PaymentMethodResult } from "../provider";

// Safe default until a real payment provider is connected.
// All methods return placeholder values; no external calls are made.
export class NoopBillingProvider implements BillingProvider {
  readonly name = "noop";

  async createCustomer(_orgId: string, _metadata: Record<string, string>): Promise<string> {
    return "noop_customer";
  }

  async attachPaymentMethod(_customerId: string, _token: string): Promise<PaymentMethodResult> {
    return {
      providerPaymentMethodId: "noop_pm",
      type: "manual",
      displayBrand: null,
      displayLastFour: null,
      expiryMonth: null,
      expiryYear: null
    };
  }

  async charge(_params: ChargeParams): Promise<ChargeResult> {
    return { success: false, providerChargeId: null, failureReason: "No billing provider configured" };
  }

  isConfigured(): boolean {
    return false;
  }
}
