import type { Json } from "@/lib/supabase/database.types";

export const CUSTOMER_ACTIVATION_STATEMENT_VERSION = "customer-activation-v1";

export const CUSTOMER_ACTIVATION_STATEMENT =
  "I confirm that I reviewed this location's exact Business AI Profile version, target package, phone route, and recorded verification evidence shown here. I authorize CapriLinks to activate this verified configuration.";

export type CustomerActivationApprovalContext = {
  activation_id: string;
  status: string;
  profile_revision_id: string;
  target_subscription_id: string;
  phone_routing_setup_id: string;
  configuration_hash: string;
  configuration: {
    schema_version?: string;
    activation?: Record<string, Json | undefined>;
    profile_revision?: Record<string, Json | undefined>;
    target_subscription?: Record<string, Json | undefined>;
    billing_plan?: Record<string, Json | undefined>;
    phone_routing_setup?: Record<string, Json | undefined>;
    destination_endpoint?: Record<string, Json | undefined> | null;
    phone_verifications?: Array<Record<string, Json | undefined>>;
  };
  customer_approved: boolean;
  approval: {
    id: string;
    approved_by: string;
    approved_at: string;
    statement_version: string;
  } | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parseCustomerActivationApprovalContext(
  value: Json | null
): CustomerActivationApprovalContext | null {
  if (!isRecord(value) || !isRecord(value.configuration)) return null;
  if (
    typeof value.activation_id !== "string" ||
    typeof value.status !== "string" ||
    typeof value.profile_revision_id !== "string" ||
    typeof value.target_subscription_id !== "string" ||
    typeof value.phone_routing_setup_id !== "string" ||
    typeof value.configuration_hash !== "string" ||
    typeof value.customer_approved !== "boolean"
  ) {
    return null;
  }

  return value as unknown as CustomerActivationApprovalContext;
}
