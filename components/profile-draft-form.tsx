"use client";

import { useActionState } from "react";

import { createProfileDraftAction, type ProfileActionState } from "@/app/actions/profile";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";

const initialState: ProfileActionState = { message: "", error: false };

export function ProfileDraftForm({ revisionId, versionNumber }: { revisionId: string; versionNumber: number }) {
  const [state, action, pending] = useActionState(createProfileDraftAction, initialState);
  return <form action={action} className="space-y-3">
    <input type="hidden" name="revision_id" value={revisionId} />
    <ActionNotice message={state.message} error={state.error} />
    <Button type="submit" disabled={pending}>{pending ? "Creating draft..." : `Create new Business AI Profile draft from version ${versionNumber}`}</Button>
  </form>;
}
