import "server-only";

import type { Database } from "@/lib/supabase/database.types";
import { getPortalQueryContext } from "@/lib/portal/context";
import { createPortalPage, decodePortalCursor, keysetFilter, normalizePageSize } from "@/lib/portal/pagination";

type TaskStatus = Database["public"]["Enums"]["task_status"];
type TaskPriority = Database["public"]["Enums"]["task_priority"];

export const TASK_STATUSES: TaskStatus[] = ["open", "in_progress", "completed", "cancelled"];
export const TASK_PRIORITIES: TaskPriority[] = ["low", "normal", "high", "critical"];

export async function getTasksData(input: {
  cursor?: string;
  pageSize?: string;
  search?: string;
  status?: string;
}) {
  const { supabase, workspace } = await getPortalQueryContext();
  const pageSize = normalizePageSize(input.pageSize);
  const cursor = decodePortalCursor(input.cursor);
  const search = input.search?.trim().slice(0, 100) ?? "";
  const statusFilter = TASK_STATUSES.includes(input.status as TaskStatus) ? (input.status as TaskStatus) : null;

  let query = supabase
    .from("tasks")
    .select("id,title,owner_label,assigned_to,due_at,priority,status,lead_id,conversation_id,created_at,updated_at")
    .eq("location_id", workspace.locationId)
    .order("updated_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pageSize + 1);
  if (cursor) query = query.or(keysetFilter("updated_at", cursor));
  if (search) query = query.ilike("title", `%${search.replaceAll("%", "\\%").replaceAll("_", "\\_")}%`);
  if (statusFilter) query = query.eq("status", statusFilter);

  const [rowsResult, ...countResults] = await Promise.all([
    query,
    ...TASK_STATUSES.map((status) =>
      supabase
        .from("tasks")
        .select("id", { count: "exact", head: true })
        .eq("location_id", workspace.locationId)
        .eq("status", status)
    )
  ]);
  if (rowsResult.error) throw rowsResult.error;
  for (const result of countResults) if (result.error) throw result.error;

  return {
    workspace,
    search,
    statusFilter,
    statusCounts: Object.fromEntries(
      TASK_STATUSES.map((status, index) => [status, countResults[index].count ?? 0])
    ) as Record<TaskStatus, number>,
    page: createPortalPage(rowsResult.data ?? [], pageSize, (task) => task.updated_at)
  };
}

export async function getTaskDetail(taskId: string) {
  const { supabase, workspace } = await getPortalQueryContext();

  const [taskResult, membersResult, auditResult] = await Promise.all([
    supabase
      .from("tasks")
      .select("id,title,owner_label,assigned_to,due_at,priority,status,lead_id,conversation_id,business_ai_profile_id,created_at,updated_at")
      .eq("id", taskId)
      .eq("location_id", workspace.locationId)
      .maybeSingle(),
    supabase.rpc("list_assignable_communication_members", {
      target_location_id: workspace.locationId
    }),
    supabase
      .from("audit_logs")
      .select("id,action,actor_user_id,metadata,created_at")
      .eq("entity_type", "task")
      .eq("entity_id", taskId)
      .eq("location_id", workspace.locationId)
      .order("created_at", { ascending: false })
      .limit(20)
  ]);

  if (taskResult.error) throw taskResult.error;

  return {
    workspace,
    task: taskResult.data,
    assignableMembers: membersResult.data ?? [],
    auditLogs: auditResult.data ?? []
  };
}
