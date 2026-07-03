"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";

export function CommunicationReplyForm({
  conversationId,
  disabledReason
}: {
  conversationId: string;
  disabledReason?: string;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!body.trim() || sending || disabledReason) return;
    setSending(true);
    setError(null);
    try {
      const response = await fetch(`/api/communication/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body })
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Unable to queue reply");
      setBody("");
      router.refresh();
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Unable to queue reply");
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="space-y-3 border-t pt-4" onSubmit={submit}>
      <label className="text-sm font-medium" htmlFor="communication-reply">Reply by SMS</label>
      <textarea
        id="communication-reply"
        className="min-h-28 w-full rounded-md border bg-background px-3 py-2 text-sm shadow-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        disabled={Boolean(disabledReason)}
        maxLength={1600}
        onChange={(event) => setBody(event.target.value)}
        placeholder={disabledReason ? "Outbound SMS is unavailable" : "Write a human-authored reply"}
        value={body}
      />
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">{body.length}/1600 characters</p>
        <Button disabled={Boolean(disabledReason) || sending || !body.trim()} type="submit">
          {sending ? "Queueing..." : "Send reply"}
        </Button>
      </div>
      {disabledReason ? <p className="text-sm text-amber-800" role="status">{disabledReason}</p> : null}
      {error ? <p className="text-sm text-red-700" role="alert">{error}</p> : null}
    </form>
  );
}
