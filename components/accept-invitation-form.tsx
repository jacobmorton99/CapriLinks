"use client";

import Link from "next/link";
import { useActionState } from "react";

import { acceptInvitationAction, invitationActionInitialState } from "@/app/actions/invitations";
import { Button } from "@/components/ui/button";

function InvitationNotice({ message, error }: { message: string; error: boolean }) {
  if (!message) return null;
  return (
    <p className={`rounded-md border p-3 text-sm ${error ? "border-red-400/30 bg-red-500/10 text-red-200" : "border-white/10 bg-white/[0.04] text-slate-300"}`}>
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
        <Button asChild className="w-full bg-cyan-300 text-slate-950 hover:bg-cyan-200">
          <Link href="/dashboard">Go to dashboard</Link>
        </Button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <InvitationNotice message={state.message} error={state.error} />
      <Button type="submit" disabled={pending} className="w-full bg-cyan-300 text-slate-950 hover:bg-cyan-200">
        {pending ? "Accepting..." : "Accept invitation"}
      </Button>
    </form>
  );
}
