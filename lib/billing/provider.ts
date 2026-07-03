import "server-only";

export interface PaymentMethodResult {
  providerPaymentMethodId: string;
  type: string;
  displayBrand: string | null;
  displayLastFour: string | null;
  expiryMonth: number | null;
  expiryYear: number | null;
}

export interface ChargeResult {
  success: boolean;
  providerChargeId: string | null;
  failureReason: string | null;
}

export interface ChargeParams {
  providerCustomerId: string;
  providerPaymentMethodId: string;
  amountCents: number;
  currency: string;
  description: string;
  idempotencyKey: string;
}

// The only contract between the platform billing layer and external payment providers
// (Stripe, Braintree, etc.).
// Implement this interface to connect any real provider without changing callers.
export interface BillingProvider {
  readonly name: string;
  createCustomer(orgId: string, metadata: Record<string, string>): Promise<string>;
  attachPaymentMethod(customerId: string, token: string): Promise<PaymentMethodResult>;
  charge(params: ChargeParams): Promise<ChargeResult>;
  isConfigured(): boolean;
}
