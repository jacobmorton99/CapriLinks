import { AlertTriangle, ArrowLeft, MessageSquareText, Phone, Search, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";

import { CommunicationConversationControls } from "@/components/communication-conversation-controls";
import { CommunicationReplyForm } from "@/components/communication-reply-form";
import { PageHeading } from "@/components/page-heading";
import { PortalPagination } from "@/components/portal/portal-pagination";
import { PortalEmptyState, PortalForbiddenState, PortalNotFoundState, PortalUnavailableState } from "@/components/portal/portal-states";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getCommunicationHubView, type CommunicationInboxFilter } from "@/lib/communications/queries";
import { portalPageHref } from "@/lib/portal/pagination";
import { cn } from "@/lib/utils";

const filters: Array<{ value: CommunicationInboxFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "needs_reply", label: "Needs reply" },
  { value: "follow_up", label: "Follow-up" },
  { value: "handled_closed", label: "Handled/closed" },
  { value: "assigned_to_me", label: "Assigned to me" }
];

function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

function hubHref(values: { conversation?: string; filter?: string; q?: string }) {
  const params = new URLSearchParams();
  if (values.conversation) params.set("conversation", values.conversation);
  if (values.filter && values.filter !== "all") params.set("filter", values.filter);
  if (values.q) params.set("q", values.q);
  const query = params.toString();
  return query ? `/communication-hub?${query}` : "/communication-hub";
}

export default async function CommunicationHubPage({
  searchParams
}: {
  searchParams: Promise<{ conversation?: string; cursor?: string; pageSize?: string; filter?: string; q?: string }>;
}) {
  const { conversation, cursor, pageSize, filter, q } = await searchParams;
  const view = await getCommunicationHubView({
    selectedConversationId: conversation,
    conversationCursor: cursor,
    pageSize,
    filter,
    search: q
  });

  if (!view.entitled) {
    return (
      <div className="page-shell">
        <PageHeading title="Messages" description="A secure shared customer inbox for this location." />
        <PortalForbiddenState title="Messages unavailable" description="This location does not have active message handling included yet." />
      </div>
    );
  }

  if (view.selectedConversationMissing) {
    return (
      <div className="page-shell">
        <PageHeading title="Messages" description={`Customer inbox for ${view.workspace.locationName}.`} />
        <PortalNotFoundState title="Conversation not found" description="The requested conversation does not exist in this workspace or is not accessible to your role." />
      </div>
    );
  }

  if (!view.runtimeAvailable && !view.selectedConversation) {
    return (
      <div className="page-shell">
        <PageHeading title="Messages" description={`Customer inbox for ${view.workspace.locationName}.`} />
        <PortalUnavailableState title="Communication setup in progress" description="Your team has not finished setting up a phone number for this location yet. Existing portal access remains protected, and your conversations will appear here as soon as setup is complete." />
      </div>
    );
  }

  const selectedAssignee = view.selectedConversation?.assigned_to
    ? view.assignableMembers.find((member) => member.user_id === view.selectedConversation?.assigned_to)?.display_name
      ?? (view.selectedConversation.assigned_to === view.userId ? "You" : "Assigned team member")
    : "Unassigned";

  return (
    <div className="page-shell">
      <PageHeading title="Messages" description={`Customer message inbox for ${view.workspace.locationName}.`} />

      {!view.hasActiveEndpoint ? (
        <div className="flex gap-3 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div><p className="font-medium">SMS endpoint is not active</p><p>Stored conversations remain available, but new inbound routing and replies may be unavailable.</p></div>
        </div>
      ) : null}

      {/* Suppress this page-level "safety gate" framing for a selected phone
          (missed-call) conversation — it isn't a systemic SMS outage, it's just
          that this one thread doesn't support replies. The reply box below
          already explains that in context; a top-of-page "safety gate" banner
          there would misleadingly read as "SMS is broken right now". */}
      {!view.outboundPolicy.allowed && view.selectedConversation?.channel !== "phone" ? (
        <div className="flex gap-3 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div>
            <p className="font-medium">Outbound SMS safety gate is active</p>
            <p>{view.outboundPolicy.reason ?? "Outbound SMS is unavailable."}</p>
          </div>
        </div>
      ) : view.outboundPolicy.mode === "test_allowlist" ? (
        <div className="flex gap-3 rounded-md border border-[#b58d45]/40 bg-[#f8f2e8] p-4 text-sm text-[#6b6257]" role="status">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div><p className="font-medium text-[#100f0d]">Internal message testing is active</p><p>Replies may only be queued for approved test recipients. No production customer traffic is enabled.</p></div>
        </div>
      ) : null}

      <section className="grid min-h-[38rem] gap-4 xl:grid-cols-[23rem_minmax(0,1fr)]">
        <Card className={cn("overflow-hidden", conversation && "hidden xl:block")}>
          <CardHeader className="space-y-4">
            <div><CardTitle>Inbox</CardTitle><CardDescription>{view.conversationPage.items.length} conversation{view.conversationPage.items.length === 1 ? "" : "s"} on this page</CardDescription></div>
            <form className="flex gap-2" method="get">
              {view.filter !== "all" ? <input name="filter" type="hidden" value={view.filter} /> : null}
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden />
                <Input className="pl-9" defaultValue={view.search} name="q" placeholder="Search inbox" />
              </div>
              <Button type="submit" variant="outline">Search</Button>
            </form>
            <div className="flex flex-wrap gap-2" aria-label="Inbox filters">
              {filters.map((item) => (
                <Link
                  className={cn("rounded-full border px-3 py-1 text-xs font-medium", item.value === view.filter ? "border-slate-900 bg-slate-950 text-white" : "bg-background hover:bg-muted")}
                  href={hubHref({ filter: item.value, q: view.search })}
                  key={item.value}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {view.conversationPage.items.length ? view.conversationPage.items.map((item) => {
              const active = item.id === view.selectedConversation?.id;
              return (
                <Link
                  className={cn("block rounded-md border p-3 transition-colors hover:bg-muted/60", active && "border-slate-900 bg-muted")}
                  href={hubHref({ conversation: item.id, filter: view.filter, q: view.search })}
                  key={item.id}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                        {item.channel === "phone" ? <Phone className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden /> : null}
                        {item.customer_name || item.customer_phone || "Unknown contact"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">{formatTimestamp(item.last_activity_at)}</p>
                    </div>
                    {item.unread_count ? <span className="rounded-full bg-slate-950 px-2 py-0.5 text-xs text-white">{item.unread_count}</span> : null}
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{item.summary || "No summary yet"}</p>
                  <div className="mt-2 flex items-center justify-between gap-2"><StatusBadge value={item.status.replaceAll("_", " ")} /><span className="text-xs text-muted-foreground">{item.assigned_to === view.userId ? "Assigned to you" : item.assigned_to ? "Assigned" : "Unassigned"}</span></div>
                </Link>
              );
            }) : (
              <PortalEmptyState title="No matching conversations" description={view.search || view.filter !== "all" ? "Try a different search or inbox filter." : "Inbound SMS conversations will appear here after the first verified provider webhook."} />
            )}
            <PortalPagination nextHref={portalPageHref(
              "/communication-hub",
              view.conversationPage.nextCursor,
              view.conversationPage.pageSize,
              { conversation: view.selectedConversation?.id, filter: view.filter === "all" ? undefined : view.filter, q: view.search || undefined }
            )} />
          </CardContent>
        </Card>

        <Card className={cn("min-w-0 flex-col", conversation ? "flex" : "hidden xl:flex")}>
          {!view.selectedConversation ? (
            <CardContent className="flex flex-1 items-center justify-center pt-6"><PortalEmptyState title="Select a conversation" description="Choose a thread from the inbox to view messages and customer details." /></CardContent>
          ) : (
            <>
              <CardHeader className="space-y-4 border-b">
                <Link className="inline-flex items-center gap-2 text-sm font-medium xl:hidden" href={hubHref({ filter: view.filter, q: view.search })}><ArrowLeft className="h-4 w-4" aria-hidden />Back to inbox</Link>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      {view.selectedConversation.customer_name || view.selectedConversation.customer_phone || "Unknown contact"}
                      {view.selectedConversation.channel === "phone" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900">
                          <Phone className="h-3 w-3" aria-hidden />Missed call
                        </span>
                      ) : null}
                    </CardTitle>
                    <CardDescription>{view.selectedConversation.customer_phone || "SMS contact"}</CardDescription>
                  </div>
                  <StatusBadge value={view.selectedConversation.status.replaceAll("_", " ")} />
                </div>
                <CommunicationConversationControls
                  assignableMembers={view.assignableMembers}
                  assignedTo={view.selectedConversation.assigned_to}
                  canAssign={view.canAssign}
                  canOperate={view.canReply}
                  conversationId={view.selectedConversation.id}
                  status={view.selectedConversation.status}
                  unreadCount={view.selectedConversation.unread_count}
                />
              </CardHeader>

              <CardContent className="flex flex-1 flex-col gap-5 pt-5">
                <div className="grid gap-3 rounded-md border bg-muted/20 p-4 sm:grid-cols-3">
                  <div className="flex gap-2"><UserRound className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden /><div><p className="text-xs text-muted-foreground">Contact</p><p className="text-sm font-medium">{view.contactContext?.contact?.display_name ?? "Unknown contact"}</p><p className="text-xs text-muted-foreground">{view.contactContext?.contact?.status ?? "unknown"}</p></div></div>
                  <div className="flex gap-2"><Phone className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden /><div><p className="text-xs text-muted-foreground">SMS identity</p><p className="text-sm font-medium">{view.contactContext?.identity?.display_address ?? view.selectedConversation.customer_phone ?? "Unavailable"}</p><p className="text-xs text-muted-foreground">{view.contactContext?.identity?.verified_at ? "Verified" : "Not verified"}</p></div></div>
                  <div className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden /><div><p className="text-xs text-muted-foreground">Consent / owner</p><p className="text-sm font-medium">{view.contactContext?.consents.find((item) => item.purpose === "transactional")?.status ?? "No restriction recorded"}</p><p className="text-xs text-muted-foreground">{selectedAssignee}</p></div></div>
                </div>

                <div className="flex-1 space-y-3" aria-label="Conversation messages">
                  {view.messages.length ? view.messages.map((message) => {
                    const deliveryFailed = message.status === "failed" || ["failed", "undelivered"].includes(message.deliveryAttempt?.status ?? "");
                    return (
                      <div className={cn("flex", message.direction === "outbound" ? "justify-end" : "justify-start")} key={message.id}>
                        <div className={cn("max-w-[88%] rounded-lg px-4 py-3 text-sm sm:max-w-[82%]", message.direction === "outbound" ? "bg-slate-950 text-white" : "border bg-muted/50")}>
                          <p className="whitespace-pre-wrap leading-6">{message.body ?? "Message content is stored as structured parts."}</p>
                          <p className={cn("mt-2 text-xs", message.direction === "outbound" ? "text-slate-300" : "text-muted-foreground")}>{formatTimestamp(message.occurred_at)} - {message.deliveryAttempt?.status ?? message.status}</p>
                          {deliveryFailed ? <p className={cn("mt-1 flex items-center gap-1 text-xs font-medium", message.direction === "outbound" ? "text-red-200" : "text-red-700")}><AlertTriangle className="h-3.5 w-3.5" aria-hidden />Delivery failed{message.deliveryAttempt?.error_category ? ` (${message.deliveryAttempt.error_category})` : ""}</p> : null}
                        </div>
                      </div>
                    );
                  }) : (
                    <div className="flex min-h-56 flex-col items-center justify-center rounded-md border border-dashed text-center"><MessageSquareText className="h-7 w-7 text-muted-foreground" aria-hidden /><p className="mt-3 text-sm font-medium">No messages in this thread</p><p className="mt-1 max-w-sm text-sm text-muted-foreground">The conversation exists, but no persisted messages are available.</p></div>
                  )}
                </div>

                <CommunicationReplyForm conversationId={view.selectedConversation.id} disabledReason={view.outboundPolicy.allowed ? undefined : view.outboundPolicy.reason ?? "Outbound SMS is unavailable"} />
              </CardContent>
            </>
          )}
        </Card>
      </section>
    </div>
  );
}
