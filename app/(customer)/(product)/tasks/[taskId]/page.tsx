import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound, redirect } from "next/navigation";

import { EditTaskForm } from "@/components/task-form";
import { ActionNotice } from "@/components/action-notice";
import { PageHeading } from "@/components/page-heading";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPortalDate, formatPortalDateTime, titleCase } from "@/lib/portal/format";
import { getTaskDetail } from "@/lib/portal/tasks";
import { planSlugFromCode } from "@/lib/package-identity";
import { getCurrentWorkspace } from "@/lib/workspace";

const successMessages: Record<string, string> = {
  updated: "Task updated successfully."
};

export default async function TaskDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ taskId: string }>;
  searchParams: Promise<{ success?: string }>;
}) {
  const { current } = await getCurrentWorkspace();
  // Task/CRM coordination is the AI Office Manager's responsibility, part of
  // Pro itself (Enterprise includes everything in Pro) --
  // docs/caprilinks-phase0-reconciliation-2026-07.md §3.
  const currentPlanSlug = planSlugFromCode(current.planCode);
  if (currentPlanSlug !== "pro" && currentPlanSlug !== "enterprise") redirect("/forbidden");

  const { taskId } = await params;
  const { success } = await searchParams;
  const { task, assignableMembers, auditLogs } = await getTaskDetail(taskId);

  if (!task) notFound();

  return (
    <div className="page-shell">
      <div>
        <Link className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4" href="/tasks">
          <ArrowLeft className="h-4 w-4" aria-hidden />Back to tasks
        </Link>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <PageHeading title={task.title} description={task.owner_label ? `Owner: ${task.owner_label}` : "No owner label set"} />
          <StatusBadge value={titleCase(task.status)} />
        </div>
      </div>

      <ActionNotice message={success ? successMessages[success] ?? null : null} />

      <section className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Status</CardDescription>
            <CardTitle className="capitalize">{task.status.replace("_", " ")}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Priority</CardDescription>
            <CardTitle className="capitalize">{task.priority}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Due date</CardDescription>
            <CardTitle>{formatPortalDate(task.due_at)}</CardTitle>
          </CardHeader>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Edit task</CardTitle>
          <CardDescription>All changes are audited and write through a capability-checked RPC.</CardDescription>
        </CardHeader>
        <CardContent>
          <EditTaskForm task={task} assignableMembers={assignableMembers} />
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
                  <p className="text-sm font-medium">{log.action.replace("task.", "").replace("_", " ")}</p>
                  {log.metadata && typeof log.metadata === "object" && !Array.isArray(log.metadata) && "status" in log.metadata && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Status: {String((log.metadata as Record<string, unknown>).previous_status ?? "—")} → {String((log.metadata as Record<string, unknown>).status ?? "—")}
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
