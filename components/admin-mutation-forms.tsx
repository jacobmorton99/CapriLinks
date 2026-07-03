"use client";

import { useActionState } from "react";

import { updateReliabilityEventAction, updateSupportTicketAction } from "@/app/actions/admin";
import { adminActionInitialState } from "@/app/actions/admin-types";

const TICKET_STATUSES = ["open", "in_progress", "waiting_on_customer", "resolved", "closed"] as const;
const RELIABILITY_STATUSES = ["open", "investigating", "mitigated", "resolved"] as const;

function StatusLabel(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// ─── SUPPORT TICKET ───────────────────────────────────────────────────────────

interface SupportTicketStatusFormProps {
  ticketId: string;
  currentStatus: string;
}

export function SupportTicketStatusForm({ ticketId, currentStatus }: SupportTicketStatusFormProps) {
  const [state, action, pending] = useActionState(updateSupportTicketAction, adminActionInitialState);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="ticket_id" value={ticketId} />
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor={`status-${ticketId}`}>
          Status
        </label>
        <select
          id={`status-${ticketId}`}
          name="new_status"
          defaultValue={currentStatus}
          className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 shadow-sm focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
        >
          {TICKET_STATUSES.map((s) => (
            <option key={s} value={s}>
              {StatusLabel(s)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor={`notes-${ticketId}`}>
          Resolution notes
        </label>
        <textarea
          id={`notes-${ticketId}`}
          name="resolution_notes"
          rows={2}
          className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 shadow-sm focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
          placeholder="Optional notes…"
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-cyan-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-cyan-700 disabled:opacity-50"
      >
        {pending ? "Saving…" : "Update ticket"}
      </button>
      {state.message && (
        <p className={`text-xs ${state.error ? "text-red-600" : "text-emerald-600"}`}>{state.message}</p>
      )}
    </form>
  );
}

// ─── RELIABILITY EVENT ────────────────────────────────────────────────────────

interface ReliabilityEventStatusFormProps {
  eventId: string;
  currentStatus: string;
}

export function ReliabilityEventStatusForm({ eventId, currentStatus }: ReliabilityEventStatusFormProps) {
  const [state, action, pending] = useActionState(updateReliabilityEventAction, adminActionInitialState);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="event_id" value={eventId} />
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor={`re-status-${eventId}`}>
          Status
        </label>
        <select
          id={`re-status-${eventId}`}
          name="new_status"
          defaultValue={currentStatus}
          className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 shadow-sm focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
        >
          {RELIABILITY_STATUSES.map((s) => (
            <option key={s} value={s}>
              {StatusLabel(s)}
            </option>
          ))}
        </select>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-cyan-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-cyan-700 disabled:opacity-50"
      >
        {pending ? "Saving…" : "Update event"}
      </button>
      {state.message && (
        <p className={`text-xs ${state.error ? "text-red-600" : "text-emerald-600"}`}>{state.message}</p>
      )}
    </form>
  );
}
