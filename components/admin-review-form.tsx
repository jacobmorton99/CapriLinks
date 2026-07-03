"use client";

import { useActionState } from "react";

import { reviewProfileAction, type ProfileActionState } from "@/app/actions/profile";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";

const initialState: ProfileActionState = { message: "", error: false };

export function AdminReviewForm({ revisionId }: { revisionId: string }) {
  const [state, action, pending] = useActionState(reviewProfileAction, initialState);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="revision_id" value={revisionId} />
      <div>
        <label className="text-sm font-medium text-slate-700">Rejection reason</label>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Required when rejecting. Explain exactly what the customer must change.
        </p>
        <textarea
          name="rejection_reason"
          rows={4}
          placeholder="The profile is missing Saturday business hours. Please add Saturday hours before resubmitting."
          className="mt-2 w-full rounded-md border border-input px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>
      <ActionNotice message={state.message} error={state.error} />
      <div className="flex flex-col gap-2">
        <Button disabled={pending} type="submit" name="intent" value="approve">
          Approve revision
        </Button>
        <Button disabled={pending} type="submit" name="intent" value="reject" variant="outline">
          Reject with reason
        </Button>
      </div>
    </form>
  );
}
