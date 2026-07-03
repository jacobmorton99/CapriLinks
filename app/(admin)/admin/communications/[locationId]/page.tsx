import Link from "next/link";
import { notFound } from "next/navigation";

import { EndpointStatusForm, SendTestInboundMessageForm } from "@/components/admin-communication-forms";
import { getAdminConversationInspection, getAdminLocationCommunicationOverview } from "@/lib/admin/communication-detail-queries";

function formatTimestamp(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

export default async function AdminCommunicationLocationPage({
  params,
  searchParams
}: {
  params: Promise<{ locationId: string }>;
  searchParams: Promise<{ conversation?: string }>;
}) {
  const { locationId } = await params;
  const { conversation: conversationId } = await searchParams;
  const overview = await getAdminLocationCommunicationOverview(locationId);
  if (!overview.location) notFound();

  const inspection = conversationId ? await getAdminConversationInspection(conversationId) : null;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <Link href="/admin/communications" className="text-xs font-medium text-cyan-700 hover:underline">← All locations</Link>
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">{overview.location.name}</h1>
        <p className="mt-1 text-sm text-slate-500">{overview.organizationName ?? "Organization"}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-slate-900">SMS Endpoints</h2>
          {overview.endpoints.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No endpoint provisioned for this location yet.</p>
          ) : (
            <div className="mt-3 space-y-3">
              {overview.endpoints.map((endpoint) => (
                <div key={endpoint.id} className="rounded-md border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{endpoint.normalized_address}</p>
                      <p className="text-xs text-slate-500">{endpoint.provider_key} · {endpoint.provider_account_reference ?? "no account reference"}</p>
                    </div>
                    <EndpointStatusForm endpointId={endpoint.id} currentStatus={endpoint.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-slate-900">Send Test Inbound Message</h2>
          <p className="mt-1 text-sm text-slate-500">Requires an active SMS endpoint with a provider account reference.</p>
          <div className="mt-3">
            <SendTestInboundMessageForm locationId={locationId} />
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="font-semibold text-slate-900">Conversations</h2>
            <p className="mt-0.5 text-xs text-slate-500">{overview.conversations.length} most recent</p>
          </div>
          <div className="divide-y divide-slate-100">
            {overview.conversations.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-500">No conversations recorded for this location yet.</p>
            ) : (
              overview.conversations.map((conversation) => (
                <Link
                  key={conversation.id}
                  href={`/admin/communications/${locationId}?conversation=${conversation.id}`}
                  className={`block px-4 py-3 hover:bg-slate-50 ${conversation.id === conversationId ? "bg-slate-50" : ""}`}
                >
                  <p className="text-sm font-medium text-slate-900">{conversation.customer_name || conversation.customer_phone || "Unknown contact"}</p>
                  <p className="mt-1 text-xs text-slate-500">{formatTimestamp(conversation.last_activity_at)} · {conversation.status.replaceAll("_", " ")}</p>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {!inspection ? (
            <p className="text-sm text-slate-500">Select a conversation to inspect messages, delivery attempts, provider events, and outbox status.</p>
          ) : (
            <div className="space-y-5">
              <div>
                <h2 className="font-semibold text-slate-900">{inspection.conversation.customer_name || inspection.conversation.customer_phone}</h2>
                <p className="mt-1 text-xs text-slate-500">{inspection.conversation.status.replaceAll("_", " ")} · {inspection.conversation.summary ?? "No summary"}</p>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-700">Messages &amp; Delivery</h3>
                {inspection.messages.length === 0 ? (
                  <p className="text-sm text-slate-500">No messages in this conversation.</p>
                ) : (
                  inspection.messages.map((message) => (
                    <div key={message.id} className="rounded-md border border-slate-200 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium uppercase text-slate-500">{message.direction} · {message.sender_type}</span>
                        <span className="text-xs text-slate-400">{formatTimestamp(message.occurred_at)}</span>
                      </div>
                      <p className="mt-1 text-sm text-slate-800">{message.body ?? "(structured content)"}</p>
                      <p className="mt-1 text-xs text-slate-500">Status: {message.status}</p>
                      {message.deliveryAttempts.length > 0 && (
                        <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                          {message.deliveryAttempts.map((attempt) => (
                            <p key={attempt.id} className="text-xs text-slate-500">
                              Attempt {attempt.attempt_number}: {attempt.status}
                              {attempt.error_category ? ` (${attempt.error_category}${attempt.error_detail ? `: ${attempt.error_detail}` : ""})` : ""}
                            </p>
                          ))}
                        </div>
                      )}
                      {message.outbox && (
                        <p className="mt-1 text-xs text-slate-500">
                          Outbox: {message.outbox.status} (attempt {message.outbox.attempt_count}/{message.outbox.max_attempts})
                          {message.outbox.last_error ? ` — ${message.outbox.last_error}` : ""}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-700">Provider Events</h3>
                {inspection.providerEvents.length === 0 ? (
                  <p className="text-sm text-slate-500">No provider events recorded for this endpoint.</p>
                ) : (
                  inspection.providerEvents.map((event) => (
                    <p key={event.id} className="text-xs text-slate-500">
                      {formatTimestamp(event.received_at)} · {event.event_type} · {event.status}
                      {event.last_error ? ` — ${event.last_error}` : ""}
                    </p>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
