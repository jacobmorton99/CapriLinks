"use client";

import { useActionState } from "react";
import { ShieldCheck } from "lucide-react";

import {
  approveCustomerActivationAction,
  type CustomerActivationApprovalActionState
} from "@/app/actions/activation-approval";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";
import {
  CUSTOMER_ACTIVATION_STATEMENT,
  CUSTOMER_ACTIVATION_STATEMENT_VERSION
} from "@/lib/activation/customer-approval";

const initialState: CustomerActivationApprovalActionState = {
  message: "",
  error: false
};

export function CustomerActivationApprovalForm({
  activationId,
  configurationHash,
  disabled = false
}: {
  activationId: string;
  configurationHash: string;
  disabled?: boolean;
}) {
  const [state, action, pending] = useActionState(
    approveCustomerActivationAction,
    initialState
  );

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="activation_id" value={activationId} />
      <input type="hidden" name="configuration_hash" value={configurationHash} />
      <input
        type="hidden"
        name="statement_version"
        value={CUSTOMER_ACTIVATION_STATEMENT_VERSION}
      />
      <label className="flex items-start gap-3 rounded-lg border border-[#d7cbbb] bg-white/75 p-4 text-sm leading-6 text-[#3f3932]">
        <input
          type="checkbox"
          name="authorization"
          value="accepted"
          required
          disabled={disabled || pending}
          className="mt-1 h-4 w-4 shrink-0 accent-[#9b783c]"
        />
        <span>{CUSTOMER_ACTIVATION_STATEMENT}</span>
      </label>
      <p className="text-xs leading-5 text-[#6b6257]">
        This approval is recorded against the configuration fingerprint shown
        above. If that configuration changes, a new review and approval are
        required.
      </p>
      <ActionNotice message={state.message} error={state.error} />
      <Button
        type="submit"
        disabled={disabled || pending}
        className="w-full bg-emerald-700 text-white hover:bg-emerald-800"
      >
        <ShieldCheck className="h-4 w-4" aria-hidden />
        {pending ? "Recording approval..." : "Approve & Authorize Activation"}
      </Button>
    </form>
  );
}
