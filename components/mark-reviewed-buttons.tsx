"use client";

import { useActionState } from "react";

import {
  markNotificationReviewedAction,
  markAllNotificationsReviewedAction,
  type NotificationActionState
} from "@/app/actions/notifications";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";

const initial: NotificationActionState = { message: "", error: false };

export function MarkReviewedButton({ notificationId }: { notificationId: string }) {
  const [state, action, pending] = useActionState(markNotificationReviewedAction, initial);
  return (
    <form action={action}>
      <input type="hidden" name="notification_id" value={notificationId} />
      {state.message && !state.error
        ? <span className="text-xs text-emerald-700 font-medium">Reviewed</span>
        : (
          <>
            <Button size="sm" variant="outline" type="submit" disabled={pending}>
              {pending ? "..." : "Mark reviewed"}
            </Button>
            {state.message && state.error
              ? <p className="mt-1 text-xs text-red-700">{state.message}</p>
              : null}
          </>
        )}
    </form>
  );
}

export function MarkAllReviewedButton({ unreviewedCount }: { unreviewedCount: number }) {
  const [state, action, pending] = useActionState(markAllNotificationsReviewedAction, initial);
  if (unreviewedCount === 0 && !state.message) return null;
  return (
    <div className="flex items-center gap-3">
      {state.message
        ? <ActionNotice message={state.message} error={state.error} />
        : (
          <form action={action}>
            <Button size="sm" variant="outline" type="submit" disabled={pending}>
              {pending ? "Marking..." : `Mark all reviewed (${unreviewedCount})`}
            </Button>
          </form>
        )}
    </div>
  );
}
