"use client";

import { useActionState } from "react";

import { createSupportTicketAction, supportActionInitialState } from "@/app/actions/support";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const textareaClass = "flex min-h-32 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

export function SupportForm() {
  const [state, action, pending] = useActionState(createSupportTicketAction, supportActionInitialState);
  return (
    <form action={action} className="space-y-4">
      <ActionNotice message={state.message} error={state.error} />
      <div className="space-y-1">
        <label className="text-sm font-medium" htmlFor="support-subject">Subject <span className="text-red-600">*</span></label>
        <Input id="support-subject" name="subject" placeholder="Brief summary of your issue" required />
      </div>
      <div className="space-y-1">
        <label className="text-sm font-medium" htmlFor="support-description">Description <span className="text-red-600">*</span></label>
        <textarea id="support-description" name="description" className={textareaClass} placeholder="Describe what's happening in detail" required />
      </div>
      <Button disabled={pending} type="submit">{pending ? "Submitting..." : "Submit request"}</Button>
    </form>
  );
}
