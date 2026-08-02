"use server";

import { revalidatePath } from "next/cache";

import { CUSTOMER_ACTIVATION_STATEMENT_VERSION } from "@/lib/activation/customer-approval";
import { createClient } from "@/lib/supabase/server";

export type CustomerActivationApprovalActionState = {
  message: string;
  error: boolean;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function approveCustomerActivationAction(
  _previous: CustomerActivationApprovalActionState,
  formData: FormData
): Promise<CustomerActivationApprovalActionState> {
  const activationId = String(formData.get("activation_id") ?? "");
  const configurationHash = String(formData.get("configuration_hash") ?? "");
  const statementVersion = String(formData.get("statement_version") ?? "");
  const authorization = String(formData.get("authorization") ?? "");

  if (!UUID_PATTERN.test(activationId)) {
    return { message: "The activation target is invalid. Refresh this page and try again.", error: true };
  }
  if (!/^[0-9a-f]{64}$/.test(configurationHash)) {
    return { message: "The configuration fingerprint is invalid. Refresh this page and review the latest setup.", error: true };
  }
  if (
    authorization !== "accepted" ||
    statementVersion !== CUSTOMER_ACTIVATION_STATEMENT_VERSION
  ) {
    return {
      message: "Review and accept the activation authorization before continuing.",
      error: true
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("customer_approve_managed_activation", {
    target_activation_id: activationId,
    expected_configuration_hash: configurationHash,
    accepted_statement_version: statementVersion
  });

  if (error) {
    return { message: error.message, error: true };
  }

  revalidatePath("/activation");
  revalidatePath("/dashboard");
  return {
    message: "Activation approved. CapriLinks can now complete the final go-live review.",
    error: false
  };
}
