"use client";

import { useActionState } from "react";
import { CheckCircle2 } from "lucide-react";

import { activateFromListAction } from "@/app/actions/admin";
import { adminActionInitialState } from "@/app/actions/admin-types";
import { Button } from "@/components/ui/button";

export function ActivateRowButton({ profileId }: { profileId: string }) {
  const [state, action, pending] = useActionState(activateFromListAction, adminActionInitialState);
  return (
    <form action={action} className="flex flex-col gap-1">
      <input type="hidden" name="profile_id" value={profileId} />
      {state.error && <p className="text-xs text-red-600">{state.message}</p>}
      <Button
        type="submit"
        size="sm"
        disabled={pending}
        className="bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
      >
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
        {pending ? "Activating..." : "Activate verified setup"}
      </Button>
    </form>
  );
}
