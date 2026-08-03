"use client";

import { useActionState } from "react";

import { beginCustomerCallIntakeTestAction, type RoleLabActionState } from "@/app/actions/role-lab";
import { Button } from "@/components/ui/button";

export function CustomerWorkerTestForm({ disabled = false }: { disabled?: boolean }) {
  const initialState: RoleLabActionState = { message: "", error: false };
  const [state, action, pending] = useActionState(beginCustomerCallIntakeTestAction, initialState);
  return (
    <form action={action} className="space-y-3">
      <Button type="submit" disabled={disabled || pending}>
        {pending ? "Preparing test…" : "Test your missed-call AI"}
      </Button>
      {state.message ? <p role="status" className={`text-sm leading-6 ${state.error ? "text-destructive" : "text-emerald-700"}`}>{state.message}</p> : null}
    </form>
  );
}
