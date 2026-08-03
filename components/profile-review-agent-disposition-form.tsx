"use client";

import { useActionState } from "react";

import {
  recordProfileReviewAgentDispositionAction,
  type ProfileReviewDispositionActionState
} from "@/app/actions/profile-review-agent";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";

const initialState: ProfileReviewDispositionActionState = { message: "", error: false };

export function ProfileReviewAgentDispositionForm({
  runId,
  findingId,
  latestDispositionId
}: {
  runId: string;
  findingId: string;
  latestDispositionId: string | null;
}) {
  const [state, action, pending] = useActionState(
    recordProfileReviewAgentDispositionAction,
    initialState
  );

  return (
    <form action={action} className="space-y-3" aria-label="Record a disposition for this finding">
      <input type="hidden" name="run_id" value={runId} />
      <input type="hidden" name="finding_id" value={findingId} />
      <input
        type="hidden"
        name="supersedes_disposition_id"
        value={latestDispositionId ?? ""}
      />
      <div>
        <label htmlFor={`note-${findingId}`} className="text-sm font-medium text-slate-700">
          Note (required)
        </label>
        <textarea
          id={`note-${findingId}`}
          name="note"
          rows={2}
          required
          maxLength={2000}
          placeholder="Why are you accepting, dismissing, or escalating this finding?"
          className="mt-1.5 w-full rounded-md border border-input px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>
      <ActionNotice message={state.message} error={state.error} />
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending} type="submit" name="disposition" value="accepted" size="sm">
          Accept
        </Button>
        <Button
          disabled={pending}
          type="submit"
          name="disposition"
          value="dismissed"
          variant="outline"
          size="sm"
        >
          Dismiss
        </Button>
        <Button
          disabled={pending}
          type="submit"
          name="disposition"
          value="escalated"
          variant="outline"
          size="sm"
          className="border-red-300 text-red-700 hover:bg-red-50"
        >
          Escalate
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        This records an internal review annotation only. It does not approve or reject the Business AI Profile.
      </p>
    </form>
  );
}
