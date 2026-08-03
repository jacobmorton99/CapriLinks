"use client";

import Link from "next/link";
import { useActionState } from "react";

import { acceptInvitationAction, invitationActionInitialState } from "@/app/actions/invitations";
import { Button } from "@/components/ui/button";

function InvitationNotice({ message, error }: { message: string; error: boolean }) {
  if (!message) return null;
  return (
    <p className={`rounded-md border p-3 text-sm ${error ? "border-red-900/40 bg-red-950/30 text-red-300" : "border-[#c7a15d]/20 bg-[#c7a15d]/5 text-[#cfc6b8]"}`}>
      {message}
    </p>
  );
}

export function AcceptInvitationForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(acceptInvitationAction, invitationActionInitialState);
  const accepted = state.message !== "" && !state.error;

  if (accepted) {
    return (
      <div className="space-y-4">
        <InvitationNotice message={state.message} error={false} />
        <Button asChild className="w-full bg-[#d8b46f] text-[#050505] hover:bg-[#c7a15d]">
          <Link href="/dashboard">Go to dashboard</Link>
        </Button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <InvitationNotice message={state.message} error={state.error} />
      <Button type="submit" disabled={pending} className="w-full bg-[#d8b46f] text-[#050505] hover:bg-[#c7a15d]">
        {pending ? "Accepting..." : "Accept invitation"}
      </Button>
    </form>
  );
}
