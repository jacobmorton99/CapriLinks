import "server-only";

export type BillingInterval = "monthly" | "annual";
export type SubscriptionScope = "organization" | "location";
export type ActivatedServiceType = "communication_hub" | "ai_front_desk" | "ai_business_operations";

export type SubscriptionStatus =
  | "pending_payment"
  | "pending_activation"
  | "active"
  | "past_due"
  | "paused"
  | "suspended"
  | "cancelled"
  | "expired"
  | "trialing";

export type InvoiceStatus = "draft" | "open" | "paid" | "void";
export type InvoiceType = "activation" | "subscription" | "credit" | "proration";
export type LineItemType = "activation_fee" | "subscription" | "credit" | "proration";

export type BillingEventType =
  | "subscription.created"
  | "payment.confirmed"
  | "activation.requested"
  | "activation.approved"
  | "payment.failed"
  | "grace_period.started"
  | "subscription.suspended"
  | "subscription.reactivated"
  | "subscription.cancelled"
  | "subscription.expired"
  | "plan.upgraded"
  | "plan.downgraded"
  | "plan.changed";

export interface BillingPlan {
  id: string;
  planCode: string;
  package: ActivatedServiceType;
  name: string;
  billingInterval: BillingInterval;
  scope: SubscriptionScope;
  activationFeeCents: number;
  recurringPriceCents: number;
  entitlementsTemplate: Record<string, boolean>;
  locationLimit: number | null;
  seatLimit: number | null;
  sortOrder: number;
}

export interface BillingSubscription {
  id: string;
  organizationId: string;
  locationId: string | null;
  scope: SubscriptionScope;
  planCode: string;
  billingPlanId: string | null;
  status: SubscriptionStatus;
  entitlements: Record<string, boolean>;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  activatedAt: string | null;
  gracePeriodEndsAt: string | null;
  plan?: {
    planCode: string;
    package: ActivatedServiceType;
    name: string;
    billingInterval: BillingInterval;
    recurringPriceCents: number;
  } | null;
}

export interface InvoiceLineItem {
  description: string;
  lineType: LineItemType;
  quantity: number;
  unitAmountCents: number;
  totalCents: number;
}

export interface Invoice {
  id: string;
  organizationId: string;
  subscriptionId: string | null;
  invoiceNumber: string;
  invoiceType: InvoiceType;
  status: InvoiceStatus;
  amountCents: number;
  currency: string;
  periodStart: string | null;
  periodEnd: string | null;
  dueDate: string | null;
  paidAt: string | null;
  createdAt: string;
  lineItems?: InvoiceLineItem[];
}

export interface BillingEvent {
  id: string;
  organizationId: string;
  subscriptionId: string | null;
  eventType: BillingEventType;
  previousStatus: SubscriptionStatus | null;
  newStatus: SubscriptionStatus | null;
  actorUserId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface PaymentMethod {
  id: string;
  organizationId: string;
  provider: string;
  providerCustomerId: string | null;
  type: "card" | "bank_account" | "invoice" | "manual";
  displayBrand: string | null;
  displayLastFour: string | null;
  expiryMonth: number | null;
  expiryYear: number | null;
  isDefault: boolean;
}

export interface EntitlementResult {
  granted: boolean;
  package: ActivatedServiceType;
  locationId: string | null;
}

export interface CreateSubscriptionResult {
  subscriptionId: string;
  planCode: string;
  status: SubscriptionStatus;
}

export interface ActivationResult {
  subscriptionId: string;
  status: SubscriptionStatus;
  activatedAt: string;
  periodEnd: string;
}

export interface GracePeriodSuspensionResult {
  suspended: number;
  errors: number;
}
