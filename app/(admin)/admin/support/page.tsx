import { getAdminSupport } from "@/lib/admin/queries";
import { SupportTicketStatusForm } from "@/components/admin-mutation-forms";

function titleCase(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function PriorityBadge({ priority }: { priority: string | null }) {
  if (!priority) return <span className="text-slate-400">—</span>;
  const color =
    priority === "urgent" || priority === "critical"
      ? "bg-red-50 text-red-700"
      : priority === "high"
      ? "bg-amber-50 text-amber-700"
      : "bg-slate-100 text-slate-600";
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${color}`}>
      {titleCase(priority)}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const color =
    status === "resolved" || status === "closed"
      ? "bg-emerald-50 text-emerald-700"
      : status === "in_progress"
      ? "bg-cyan-50 text-cyan-700"
      : status === "waiting_on_customer"
      ? "bg-amber-50 text-amber-700"
      : "bg-slate-100 text-slate-600";
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${color}`}>
      {titleCase(status)}
    </span>
  );
}

export default async function AdminSupportPage() {
  const tickets = await getAdminSupport();
  const open = tickets.filter((t) => ["open", "in_progress", "waiting_on_customer"].includes(t.status ?? ""));

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">Support</h1>
        <p className="mt-1 text-sm text-slate-500">Customer questions, escalations, and setup support tickets.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Total</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">{tickets.length}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Open</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">{open.length}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Resolved</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">
            {tickets.filter((t) => t.status === "resolved").length}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Closed</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">
            {tickets.filter((t) => t.status === "closed").length}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {tickets.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500 shadow-sm">
            No support tickets found.
          </div>
        ) : (
          tickets.map((ticket) => (
            <div
              key={ticket.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-5">
                <div>
                  <p className="font-medium text-slate-900">{ticket.subject}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {ticket.organizationName ?? "—"}
                    {ticket.locationName ? ` · ${ticket.locationName}` : ""}
                    {ticket.category ? ` · ${titleCase(ticket.category)}` : ""}
                  </p>
                  {ticket.description && (
                    <p className="mt-2 text-sm text-slate-600 line-clamp-2">{ticket.description}</p>
                  )}
                  <p className="mt-2 text-xs text-slate-400">
                    Created {ticket.created_at ? new Date(ticket.created_at).toLocaleDateString() : "—"}
                    {ticket.resolved_at
                      ? ` · Resolved ${new Date(ticket.resolved_at).toLocaleDateString()}`
                      : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <StatusBadge status={ticket.status ?? ""} />
                  <PriorityBadge priority={ticket.priority} />
                </div>
              </div>
              <div className="p-5">
                <SupportTicketStatusForm
                  ticketId={ticket.id}
                  currentStatus={ticket.status ?? "open"}
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
