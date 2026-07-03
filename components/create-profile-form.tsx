"use client";

import { useActionState } from "react";

import { createLocationProfileAction, type ProfileActionState } from "@/app/actions/profile";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const initialState: ProfileActionState = { message: "", error: false };

export function CreateProfileForm({ defaultBusinessName }: { defaultBusinessName: string }) {
  const [state, action, pending] = useActionState(createLocationProfileAction, initialState);
  return <form action={action} className="space-y-4">
    <label className="space-y-2 text-sm font-medium">
      <span>Business name</span>
      <Input name="business_name" defaultValue={defaultBusinessName} required />
    </label>
    <ActionNotice message={state.message} error={state.error} />
    <Button type="submit" disabled={pending}>{pending ? "Starting..." : "Start Standard Activation"}</Button>
  </form>;
}
