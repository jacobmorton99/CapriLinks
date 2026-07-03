"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";

type ConversationStatus = "needs_reply" | "handled" | "follow_up" | "booked" | "closed";

type AssignableMember = {
  user_id: string;
  display_name: string;
  role: string;
};

const statusOptions: Array<{ value: ConversationStatus; label: string }> = [
  { value: "needs_reply", label: "Needs reply" },
  { value: "handled", label: "Handled" },
  { value: "follow_up", label: "Follow-up" },
  { value: "booked", label: "Booked" },
  { value: "closed", label: "Closed" }
];

export function CommunicationConversationControls({
  conversationId,
  unreadCount,
  status,
  assignedTo,
  canOperate,
  canAssign,
  assignableMembers
}: {
  conversationId: string;
  unreadCount: number;
  status: ConversationStatus;
  assignedTo: string | null;
  canOperate: boolean;
  canAssign: boolean;
  assignableMembers: AssignableMember[];
}) {
  const router = useRouter();
  const [selectedStatus, setSelectedStatus] = useState<ConversationStatus>(status);
  const [selectedAssignee, setSelectedAssignee] = useState(assignedTo ?? "");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runOperation(path: string, body: Record<string, unknown>, operation: string) {
    setPending(operation);
    setError(null);
    try {
      const response = await fetch(`/api/communication/conversations/${conversationId}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Unable to update conversation");
      router.refresh();
    } catch (operationError) {
      setError(operationError instanceof Error ? operationError.message : "Unable to update conversation");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-3 rounded-md border bg-muted/30 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={!canOperate || pending !== null}
          onClick={() => runOperation("read-state", { isRead: unreadCount > 0 }, "read")}
          size="sm"
          type="button"
          variant="outline"
        >
          {pending === "read" ? "Updating..." : unreadCount > 0 ? "Mark read" : "Mark unread"}
        </Button>

        <label className="sr-only" htmlFor="conversation-status">Conversation status</label>
        <select
          className="h-9 rounded-md border bg-background px-3 text-sm"
          disabled={!canOperate || pending !== null}
          id="conversation-status"
          onChange={(event) => setSelectedStatus(event.target.value as ConversationStatus)}
          value={selectedStatus}
        >
          {statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <Button
          disabled={!canOperate || pending !== null || selectedStatus === status}
          onClick={() => runOperation("status", { status: selectedStatus }, "status")}
          size="sm"
          type="button"
        >
          {pending === "status" ? "Updating..." : "Update status"}
        </Button>
      </div>

      {canAssign ? (
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="conversation-assignee">Conversation owner</label>
          <select
            className="h-9 min-w-52 rounded-md border bg-background px-3 text-sm"
            disabled={pending !== null}
            id="conversation-assignee"
            onChange={(event) => setSelectedAssignee(event.target.value)}
            value={selectedAssignee}
          >
            <option value="">Select owner</option>
            {assignableMembers.map((member) => (
              <option key={member.user_id} value={member.user_id}>{member.display_name} ({member.role})</option>
            ))}
          </select>
          <Button
            disabled={pending !== null || !selectedAssignee || selectedAssignee === assignedTo}
            onClick={() => runOperation("assignment", { userId: selectedAssignee }, "assignment")}
            size="sm"
            type="button"
            variant="outline"
          >
            {pending === "assignment" ? "Assigning..." : assignedTo ? "Reassign" : "Assign"}
          </Button>
        </div>
      ) : null}

      {!canOperate ? <p className="text-xs text-muted-foreground">Your role has read-only access to this conversation.</p> : null}
      {error ? <p className="text-sm text-red-700" role="alert">{error}</p> : null}
    </div>
  );
}
