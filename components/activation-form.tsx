"use client";

import { useActionState } from "react";
import { CheckCircle2 } from "lucide-react";

import { activateProfileAction, type ProfileActionState } from "@/app/actions/profile";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";

const initialState: ProfileActionState = { message: "", error: false };

export function ActivationForm({ profileId, revisionId }: { profileId: string; revisionId: string }) {
  const [state, action, pending] = useActionState(activateProfileAction, initialState);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="profile_id" value={profileId} />
      <input type="hidden" name="revision_id" value={revisionId} />
      <p className="text-sm text-muted-foreground">
        This activates the location&apos;s entitled services. Confirm payment, profile approval, verified phone-routing evidence, alert delivery, and compliance before marking it live.
      </p>
      <ActionNotice message={state.message} error={state.error} />
      <Button
        type="submit"
        disabled={pending}
        className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
      >
        <CheckCircle2 className="h-4 w-4" aria-hidden />
        {pending ? "Activating..." : "Activate verified setup"}
      </Button>
    </form>
  );
}
