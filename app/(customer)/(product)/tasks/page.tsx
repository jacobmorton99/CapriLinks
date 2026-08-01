import Link from "next/link";
import { ArrowRight, CalendarDays, Search } from "lucide-react";
import { redirect } from "next/navigation";

import { CreateTaskForm } from "@/components/task-form";
import { PageHeading } from "@/components/page-heading";
import { PortalPagination } from "@/components/portal/portal-pagination";
import { PortalEmptyState } from "@/components/portal/portal-states";
import { StatusBadge } from "@/components/status-badge";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatPortalDate, titleCase } from "@/lib/portal/format";
import { getTasksData, TASK_STATUSES } from "@/lib/portal/tasks";
import { getLeadsData } from "@/lib/portal/leads";
import { portalPageHref } from "@/lib/portal/pagination";
import { cn } from "@/lib/utils";
import { planSlugFromCode } from "@/lib/package-identity";
import { getCurrentWorkspace } from "@/lib/workspace";

const successMessages: Record<string, string> = {
  created: "Task created successfully.",
  updated: "Task updated."
};

const statusLabels: Record<string, string> = {
  open: "Open",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled"
};

export default async function TasksPage({
  searchParams
}: {
  searchParams: Promise<{ cursor?: string; pageSize?: string; q?: string; status?: string; create?: string; success?: string }>;
}) {
  const { current } = await getCurrentWorkspace();
  // Task/CRM coordination is the AI Office Manager's responsibility, part of
  // Pro itself (Enterprise includes everything in Pro) --
  // docs/caprilinks-phase0-reconciliation-2026-07.md §3.
  const currentPlanSlug = planSlugFromCode(current.planCode);
  if (currentPlanSlug !== "pro" && currentPlanSlug !== "enterprise") redirect("/forbidden");

  const params = await searchParams;
  const [data, leadsData] = await Promise.all([
    getTasksData({
      cursor: params.cursor,
      pageSize: params.pageSize,
      search: params.q,
      status: params.status
    }),
    params.create === "1"
      ? getLeadsData({ pageSize: "50" })
      : Promise.resolve(null)
  ]);
  const showCreate = params.create === "1";
  const nextHref = portalPageHref("/tasks", data.page.nextCursor, data.page.pageSize, {
    q: data.search || undefined,
    status: data.statusFilter ?? undefined
  });

  return (
    <div className="page-shell">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <PageHeading title="Tasks" description={`Operational work for ${data.workspace.locationName}.`} />
        <Button asChild size="sm">
          <Link href={showCreate ? "/tasks" : "/tasks?create=1"}>
            {showCreate ? "Cancel" : "New task"}
          </Link>
        </Button>
      </div>

      <ActionNotice message={params.success ? successMessages[params.success] ?? null : null} />

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle>Create task</CardTitle>
            <CardDescription>Add a new work item for this location. Assigned to you by default.</CardDescription>
          </CardHeader>
          <CardContent>
            <CreateTaskForm leads={leadsData?.page.items.map((l) => ({ id: l.id, name: l.name })) ?? []} />
          </CardContent>
        </Card>
      )}

      <section className="grid gap-4 md:grid-cols-4">
        {TASK_STATUSES.map((status) => (
          <Link
            key={status}
            href={data.statusFilter === status ? "/tasks" : `/tasks?status=${status}`}
            className={cn(
              "rounded-lg border p-3 text-center transition-colors hover:bg-muted/60",
              data.statusFilter === status && "border-slate-900 bg-muted"
            )}
          >
            <p className="text-xl font-semibold">{data.statusCounts[status]}</p>
            <p className="mt-1 text-xs text-muted-foreground">{statusLabels[status]}</p>
          </Link>
        ))}
      </section>

      <form className="flex max-w-xl gap-2" method="get">
        {data.statusFilter ? <input name="status" type="hidden" value={data.statusFilter} /> : null}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden />
          <Input className="pl-9" defaultValue={data.search} name="q" placeholder="Search tasks by title" />
        </div>
        <Button type="submit" variant="outline">Search</Button>
      </form>

      {data.page.items.length ? (
        <Card>
          <CardHeader>
            <CardTitle>
              {data.statusFilter ? `${statusLabels[data.statusFilter]} tasks` : "All tasks"}
            </CardTitle>
            <CardDescription>Newest updates first. Click a row to edit.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.page.items.map((task) => (
              <Link
                key={task.id}
                href={`/tasks/${task.id}`}
                className="grid gap-3 rounded-md border p-3 transition-colors hover:bg-muted/60 md:grid-cols-[1fr_140px_140px] md:items-center"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium">{task.title}</p>
                    <StatusBadge value={titleCase(task.priority)} />
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                    <CalendarDays className="h-4 w-4" aria-hidden />
                    {task.owner_label ?? "Unassigned"} — {formatPortalDate(task.due_at)}
                  </div>
                </div>
                <StatusBadge value={titleCase(task.status)} />
                <div className="flex items-center justify-end gap-2">
                  <p className="text-xs text-muted-foreground">{task.assigned_to ? "Assigned" : "Unassigned"}</p>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                </div>
              </Link>
            ))}
            <PortalPagination nextHref={nextHref} />
          </CardContent>
        </Card>
      ) : (
        <PortalEmptyState
          title={data.search || data.statusFilter ? "No matching tasks" : "No tasks yet"}
          description={
            data.search || data.statusFilter
              ? "Try a different search or status filter."
              : "Create a manual task when your team needs one. Automated workflow tasks are available only through a separately scoped and approved Pro process."
          }
        />
      )}
    </div>
  );
}
