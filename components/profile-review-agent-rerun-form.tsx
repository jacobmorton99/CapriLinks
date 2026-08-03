"use client";

import { useActionState, useState } from "react";

import {
  requestProfileReviewAgentRerunAction,
  type ProfileReviewRerunActionState
} from "@/app/actions/profile-review-agent";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";

const initialState: ProfileReviewRerunActionState = { message: "", error: false };

export function ProfileReviewAgentRerunForm({ runId }: { runId: string }) {
  const [state, action, pending] = useActionState(
    requestProfileReviewAgentRerunAction,
    initialState
  );
  // A stable id for this rendered request, reused across a retried submit of
  // the same form instance so the server-side idempotency check treats a
  // double-click or a retried network request as one request, not two. A
  // fresh page load (a genuinely new rerun decision) gets a fresh id.
  const [manualRequestId] = useState(() => crypto.randomUUID());

  return (
    <form action={action} className="space-y-3" aria-label="Request an authorized manual rerun">
      <input type="hidden" name="run_id" value={runId} />
      <input type="hidden" name="manual_request_id" value={manualRequestId} />
      <div>
        <label htmlFor="rerun-reason" className="text-sm font-medium text-slate-700">
          Reason (required)
        </label>
        <textarea
          id="rerun-reason"
          name="reason"
          rows={2}
          required
          maxLength={2000}
          placeholder="Why does this run need to be repeated?"
          className="mt-1.5 w-full rounded-md border border-input px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>
      <ActionNotice message={state.message} error={state.error} />
      <Button disabled={pending} type="submit" size="sm">
        Request manual rerun
      </Button>
      <p className="text-xs text-muted-foreground">
        Only available once this run has reached a terminal state, and only
        while both the application and database shadow gates remain enabled
        for this environment.
      </p>
    </form>
  );
}
