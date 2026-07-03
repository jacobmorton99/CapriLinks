import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";

import { CreateLeadForm } from "@/components/lead-form";
import { PageHeading } from "@/components/page-heading";
import { PortalPagination } from "@/components/portal/portal-pagination";
import { PortalEmptyState } from "@/components/portal/portal-states";
import { StatusBadge } from "@/components/status-badge";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatCurrency, titleCase } from "@/lib/portal/format";
import { getLeadsData, LEAD_STAGES } from "@/lib/portal/leads";
import { portalPageHref } from "@/lib/portal/pagination";
import { cn } from "@/lib/utils";

const successMessages: Record<string, string> = {
  created: "Lead created successfully.",
  updated: "Lead updated."
};

const stageLabels: Record<string, string> = {
  new: "New",
  qualified: "Qualified",
  pending: "Pending",
  scheduled: "Scheduled",
  won: "Won",
  lost: "Lost"
};

export default async function LeadsPage({
  searchParams
}: {
  searchParams: Promise<{ cursor?: string; pageSize?: string; q?: string; stage?: string; create?: string; success?: string }>;
}) {
  const params = await searchParams;
  const data = await getLeadsData({
    cursor: params.cursor,
    pageSize: params.pageSize,
    search: params.q,
    stage: params.stage
  });
  const showCreate = params.create === "1";
  const nextHref = portalPageHref("/leads", data.page.nextCursor, data.page.pageSize, {
    q: data.search || undefined,
    stage: data.stageFilter ?? undefined
  });

  return (
    <div className="page-shell">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <PageHeading title="Leads" description={`Opportunities for ${data.workspace.locationName}.`} />
        <Button asChild size="sm">
          <Link href={showCreate ? "/leads" : "/leads?create=1"}>
            {showCreate ? "Cancel" : "New lead"}
          </Link>
        </Button>
      </div>

      <ActionNotice message={params.success ? successMessages[params.success] ?? null : null} />

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle>Create lead</CardTitle>
            <CardDescription>Manually record a new opportunity for this location.</CardDescription>
          </CardHeader>
          <CardContent>
            <CreateLeadForm />
          </CardContent>
        </Card>
      )}

      <section className="grid gap-4 lg:grid-cols-6">
        {LEAD_STAGES.map((stage) => (
          <Link
            key={stage}
            href={data.stageFilter === stage ? "/leads" : `/leads?stage=${stage}`}
            className={cn(
              "rounded-lg border p-3 text-center transition-colors hover:bg-muted/60",
              data.stageFilter === stage && "border-slate-900 bg-muted"
            )}
          >
            <p className="text-xl font-semibold">{data.stageCounts[stage]}</p>
            <p className="mt-1 text-xs text-muted-foreground">{stageLabels[stage]}</p>
          </Link>
        ))}
      </section>

      <form className="flex max-w-xl gap-2" method="get">
        {data.stageFilter ? <input name="stage" type="hidden" value={data.stageFilter} /> : null}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden />
          <Input className="pl-9" defaultValue={data.search} name="q" placeholder="Search leads by name" />
        </div>
        <Button type="submit" variant="outline">Search</Button>
      </form>

      {data.page.items.length ? (
        <Card>
          <CardHeader>
            <CardTitle>
              {data.stageFilter ? `${stageLabels[data.stageFilter]} leads` : "All leads"}
            </CardTitle>
            <CardDescription>Newest updates first. Click a row to edit.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.page.items.map((lead) => (
              <Link
                key={lead.id}
                href={`/leads/${lead.id}`}
                className="grid gap-3 rounded-md border p-3 transition-colors hover:bg-muted/60 md:grid-cols-[1fr_160px_120px_140px] md:items-center"
              >
                <div>
                  <p className="text-sm font-medium">{lead.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{lead.next_step ?? "No next step"}</p>
                </div>
                <p className="text-sm text-muted-foreground">{lead.source}</p>
                <StatusBadge value={titleCase(lead.stage)} />
                <div className="flex items-center justify-between gap-2 md:justify-end">
                  <p className="text-sm font-semibold">{formatCurrency(lead.estimated_value)}</p>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                </div>
              </Link>
            ))}
            <PortalPagination nextHref={nextHref} />
          </CardContent>
        </Card>
      ) : (
        <PortalEmptyState
          title={data.search || data.stageFilter ? "No matching leads" : "No leads yet"}
          description={
            data.search || data.stageFilter
              ? "Try a different search or stage filter."
              : "Leads from captured customer contacts will appear here automatically once your service is live. You can also add leads manually above."
          }
        />
      )}
    </div>
  );
}
