import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";

import { EditLeadForm } from "@/components/lead-form";
import { ActionNotice } from "@/components/action-notice";
import { PageHeading } from "@/components/page-heading";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatPortalDateTime, titleCase } from "@/lib/portal/format";
import { getLeadDetail } from "@/lib/portal/leads";

const successMessages: Record<string, string> = {
  updated: "Lead updated successfully."
};

export default async function LeadDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ leadId: string }>;
  searchParams: Promise<{ success?: string }>;
}) {
  const { leadId } = await params;
  const { success } = await searchParams;
  const { lead, assignableMembers, auditLogs } = await getLeadDetail(leadId);

  if (!lead) notFound();

  return (
    <div className="page-shell">
      <div>
        <Link className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4" href="/leads">
          <ArrowLeft className="h-4 w-4" aria-hidden />Back to leads
        </Link>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <PageHeading title={lead.name} description={`Source: ${lead.source}`} />
          <StatusBadge value={titleCase(lead.stage)} />
        </div>
      </div>

      <ActionNotice message={success ? successMessages[success] ?? null : null} />

      <section className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Stage</CardDescription>
            <CardTitle className="capitalize">{lead.stage.replace("_", " ")}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Estimated value</CardDescription>
            <CardTitle>{formatCurrency(lead.estimated_value)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Next step</CardDescription>
            <CardTitle className="text-base font-medium">{lead.next_step ?? "—"}</CardTitle>
          </CardHeader>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Edit lead</CardTitle>
          <CardDescription>All changes are audited and write through a capability-checked RPC.</CardDescription>
        </CardHeader>
        <CardContent>
          <EditLeadForm lead={lead} assignableMembers={assignableMembers} />
        </CardContent>
      </Card>

      {auditLogs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Activity history</CardTitle>
            <CardDescription>Last {auditLogs.length} recorded changes.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {auditLogs.map((log) => (
              <div key={log.id} className="flex items-start justify-between gap-4 rounded-md border p-3">
                <div>
                  <p className="text-sm font-medium">{log.action.replace("lead.", "").replace("_", " ")}</p>
                  {log.metadata && typeof log.metadata === "object" && !Array.isArray(log.metadata) && "stage" in log.metadata && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Stage: {String((log.metadata as Record<string, unknown>).previous_stage ?? "—")} → {String((log.metadata as Record<string, unknown>).stage ?? "—")}
                    </p>
                  )}
                </div>
                <p className="shrink-0 text-xs text-muted-foreground">{formatPortalDateTime(log.created_at)}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
