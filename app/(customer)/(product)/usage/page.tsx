import Link from "next/link";
import {
  Bell,
  Info,
  ListTodo,
  MessageSquareText,
  Send,
  UsersRound
} from "lucide-react";

import { PortalPageHeader } from "@/components/portal-page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import {
  ORDER_USAGE_DISCLOSURES,
  PER_LOCATION_RULE
} from "@/lib/customer-journey";
import { getPortalQueryContext } from "@/lib/portal/context";

const numberFormatter = new Intl.NumberFormat("en-US");

export default async function UsagePage() {
  const { supabase, workspace, user } = await getPortalQueryContext();
  const now = new Date();
  const monthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  );
  const nextMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
  );
  const startIso = monthStart.toISOString();
  const nextMonthIso = nextMonthStart.toISOString();

  const [
    conversationResult,
    messageResult,
    leadResult,
    notificationResult,
    taskResult
  ] = await Promise.all([
    supabase
      .from("conversations")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", workspace.organizationId)
      .eq("location_id", workspace.locationId)
      .gte("created_at", startIso)
      .lt("created_at", nextMonthIso),
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", workspace.organizationId)
      .eq("location_id", workspace.locationId)
      .gte("created_at", startIso)
      .lt("created_at", nextMonthIso),
    supabase
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", workspace.organizationId)
      .eq("location_id", workspace.locationId)
      .gte("created_at", startIso)
      .lt("created_at", nextMonthIso),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", workspace.organizationId)
      .eq("location_id", workspace.locationId)
      .or(`recipient_user_id.is.null,recipient_user_id.eq.${user.id}`)
      .gte("created_at", startIso)
      .lt("created_at", nextMonthIso),
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", workspace.organizationId)
      .eq("location_id", workspace.locationId)
      .gte("created_at", startIso)
      .lt("created_at", nextMonthIso)
  ]);

  const failedResult = [
    conversationResult,
    messageResult,
    leadResult,
    notificationResult,
    taskResult
  ].find((result) => result.error);
  if (failedResult?.error) throw failedResult.error;

  const periodLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  }).format(monthStart);
  const throughLabel = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  }).format(now);

  const activity = [
    {
      label: "Conversations started",
      count: conversationResult.count ?? 0,
      detail: "Customer threads opened this month",
      icon: MessageSquareText
    },
    {
      label: "Messages recorded",
      count: messageResult.count ?? 0,
      detail: "Inbound and outbound message records",
      icon: Send
    },
    {
      label: "Leads created",
      count: leadResult.count ?? 0,
      detail: "New lead records for this location",
      icon: UsersRound
    },
    {
      label: "Notifications created",
      count: notificationResult.count ?? 0,
      detail: "Location-wide and notifications sent to you",
      icon: Bell
    },
    {
      label: "Tasks created",
      count: taskResult.count ?? 0,
      detail: "Operational work items created this month",
      icon: ListTodo
    }
  ];

  return (
    <>
      <PortalPageHeader
        title="Usage"
        description={`Month-to-date operational activity for ${workspace.locationName}.`}
      />

      <div className="page-shell-body">
        <section aria-labelledby="operational-activity-heading">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="operational-activity-heading"
                className="text-lg font-semibold text-foreground"
              >
                Operational activity
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {periodLabel}, through {throughLabel} (UTC)
              </p>
            </div>
            <Badge variant="outline">Selected location only</Badge>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {activity.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.label}>
                  <CardContent className="p-5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" aria-hidden />
                    </div>
                    <p className="mt-5 text-3xl font-semibold tracking-tight">
                      {numberFormatter.format(item.count)}
                    </p>
                    <p className="mt-2 text-sm font-semibold">{item.label}</p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      {item.detail}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>What these counts mean</CardTitle>
                <Badge variant="secondary">Operational, not billable</Badge>
              </div>
              <CardDescription>
                Live records from the selected Business AI Profile location.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm leading-6 text-muted-foreground">
              <div className="flex items-start gap-3 rounded-lg border bg-secondary/40 p-4">
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden
                />
                <p>
                  These totals describe activity recorded in CapriLinks. They
                  are not an invoice meter, an included-allowance balance, or
                  an overage calculation.
                </p>
              </div>
              <p>{PER_LOCATION_RULE}</p>
              <p>
                Counts reset visually at the start of each UTC calendar month.
                Historical records are not deleted.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>Allowance and overage terms</CardTitle>
                <Badge variant="warning">No numeric terms published</Badge>
              </div>
              <CardDescription>
                Your reviewed order is the source for billing usage terms.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm leading-6 text-muted-foreground">
              <div>
                <p className="font-semibold text-foreground">
                  Included usage
                </p>
                <p className="mt-1">{ORDER_USAGE_DISCLOSURES.includedUsage}</p>
              </div>
              <div>
                <p className="font-semibold text-foreground">Overages</p>
                <p className="mt-1">{ORDER_USAGE_DISCLOSURES.overage}</p>
              </div>
              <div>
                <p className="font-semibold text-foreground">Billing scope</p>
                <p className="mt-1">{ORDER_USAGE_DISCLOSURES.billing}</p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/billing">Review billing</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
