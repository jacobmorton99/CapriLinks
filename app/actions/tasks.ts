"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { planSlugFromCode } from "@/lib/package-identity";
import { getCurrentWorkspace } from "@/lib/workspace";

export type TaskActionState = { message: string; error: boolean };

const initialState: TaskActionState = { message: "", error: false };
export { initialState as taskActionInitialState };

export async function createTaskAction(
  _prev: TaskActionState,
  formData: FormData
): Promise<TaskActionState> {
  const { current } = await getCurrentWorkspace();
  // Task/CRM coordination is the AI Office Manager's responsibility, part of
  // Pro itself (Enterprise includes everything in Pro) --
  // docs/caprilinks-phase0-reconciliation-2026-07.md §3.
  const currentPlanSlug = planSlugFromCode(current.planCode);
  if (currentPlanSlug !== "pro" && currentPlanSlug !== "enterprise") {
    return { message: "Task management is available only in an approved Pro setup.", error: true };
  }
  const title = String(formData.get("title") ?? "").trim();
  const priority = String(formData.get("priority") ?? "normal");
  const dueDateRaw = String(formData.get("due_date") ?? "").trim();
  const ownerLabel = String(formData.get("owner_label") ?? "").trim();
  const leadId = String(formData.get("lead_id") ?? "").trim();

  if (!title) return { message: "Task title is required.", error: true };

  let dueAt: string | null = null;
  if (dueDateRaw) {
    const parsed = new Date(dueDateRaw);
    if (Number.isNaN(parsed.getTime())) {
      return { message: "Due date is not valid.", error: true };
    }
    dueAt = parsed.toISOString();
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_task", {
    target_location_id: current.locationId,
    task_title: title,
    task_priority: priority as "low" | "normal" | "high" | "critical",
    task_due_at: dueAt,
    task_owner_label: ownerLabel || null,
    task_lead_id: leadId || null
  });
  if (error) return { message: error.message, error: true };

  revalidatePath("/tasks");
  redirect("/tasks?success=created");
}

export async function updateTaskAction(
  _prev: TaskActionState,
  formData: FormData
): Promise<TaskActionState> {
  const { current } = await getCurrentWorkspace();
  // Task/CRM coordination is the AI Office Manager's responsibility, part of
  // Pro itself (Enterprise includes everything in Pro) --
  // docs/caprilinks-phase0-reconciliation-2026-07.md §3.
  const currentPlanSlug = planSlugFromCode(current.planCode);
  if (currentPlanSlug !== "pro" && currentPlanSlug !== "enterprise") {
    return { message: "Task management is available only in an approved Pro setup.", error: true };
  }

  const taskId = String(formData.get("task_id") ?? "").trim();
  if (!taskId) return { message: "Task ID is missing.", error: true };

  const title = String(formData.get("title") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  const priority = String(formData.get("priority") ?? "").trim();
  const dueDateRaw = String(formData.get("due_date") ?? "").trim();
  const ownerLabel = String(formData.get("owner_label") ?? "").trim();
  const assignedToRaw = String(formData.get("assigned_to") ?? "").trim();
  const clearAssignment = formData.get("clear_assigned_to") === "true";

  let dueAt: string | null = null;
  if (dueDateRaw) {
    const parsed = new Date(dueDateRaw);
    if (Number.isNaN(parsed.getTime())) {
      return { message: "Due date is not valid.", error: true };
    }
    dueAt = parsed.toISOString();
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_task", {
    target_task_id: taskId,
    task_title: title || null,
    task_status: (status || null) as "open" | "in_progress" | "completed" | "cancelled" | null,
    task_priority: (priority || null) as "low" | "normal" | "high" | "critical" | null,
    task_due_at: dueAt,
    task_owner_label: ownerLabel || null,
    task_assigned_to: (assignedToRaw && !clearAssignment) ? assignedToRaw : null,
    clear_assigned_to: clearAssignment,
    clear_due_at: !dueDateRaw,
    clear_owner_label: !ownerLabel
  });
  if (error) return { message: error.message, error: true };

  revalidatePath("/tasks");
  revalidatePath(`/tasks/${taskId}`);
  redirect(`/tasks/${taskId}?success=updated`);
}
