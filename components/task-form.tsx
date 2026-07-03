"use client";

import { useActionState } from "react";

import { createTaskAction, updateTaskAction, taskActionInitialState } from "@/app/actions/tasks";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const inputClass = "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

type AssignableMember = { user_id: string; display_name: string; role: string };

export function CreateTaskForm({ leads }: { leads: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createTaskAction, taskActionInitialState);
  return (
    <form action={action} className="space-y-4">
      <ActionNotice message={state.message} error={state.error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <label className="text-sm font-medium" htmlFor="task-title">Title <span className="text-red-600">*</span></label>
          <Input id="task-title" name="title" placeholder="What needs to be done?" required />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="task-priority">Priority</label>
          <select id="task-priority" name="priority" defaultValue="normal" className={inputClass}>
            <option value="low">Low</option>
            <option value="normal">Normal</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="task-due">Due date</label>
          <Input id="task-due" name="due_date" type="date" />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="task-owner">Owner label</label>
          <Input id="task-owner" name="owner_label" placeholder="e.g. Sales team, Front desk" />
        </div>
        {leads.length > 0 && (
          <div className="space-y-1">
            <label className="text-sm font-medium" htmlFor="task-lead">Link to lead</label>
            <select id="task-lead" name="lead_id" defaultValue="" className={inputClass}>
              <option value="">None</option>
              {leads.map((lead) => (
                <option key={lead.id} value={lead.id}>{lead.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>
      <Button disabled={pending} type="submit">{pending ? "Creating..." : "Create task"}</Button>
    </form>
  );
}

export function EditTaskForm({
  task,
  assignableMembers
}: {
  task: {
    id: string;
    title: string;
    status: string;
    priority: string;
    due_at: string | null;
    owner_label: string | null;
    assigned_to: string | null;
  };
  assignableMembers: AssignableMember[];
}) {
  const [state, action, pending] = useActionState(updateTaskAction, taskActionInitialState);

  const dueDateValue = task.due_at
    ? new Date(task.due_at).toISOString().slice(0, 10)
    : "";

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="task_id" value={task.id} />
      <ActionNotice message={state.message} error={state.error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <label className="text-sm font-medium" htmlFor="edit-task-title">Title</label>
          <Input id="edit-task-title" name="title" defaultValue={task.title} />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="edit-task-status">Status</label>
          <select id="edit-task-status" name="status" defaultValue={task.status} className={inputClass}>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="edit-task-priority">Priority</label>
          <select id="edit-task-priority" name="priority" defaultValue={task.priority} className={inputClass}>
            <option value="low">Low</option>
            <option value="normal">Normal</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="edit-task-due">Due date</label>
          <Input
            id="edit-task-due"
            name="due_date"
            type="date"
            defaultValue={dueDateValue}
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="edit-task-owner">Owner label</label>
          <Input
            id="edit-task-owner"
            name="owner_label"
            defaultValue={task.owner_label ?? ""}
            placeholder="Leave blank to clear"
          />
        </div>
        {assignableMembers.length > 0 && (
          <div className="space-y-1 sm:col-span-2">
            <label className="text-sm font-medium" htmlFor="edit-task-assign">Assigned to</label>
            <select id="edit-task-assign" name="assigned_to" defaultValue={task.assigned_to ?? ""} className={inputClass}>
              <option value="">Unassigned</option>
              {assignableMembers.map((member) => (
                <option key={member.user_id} value={member.user_id}>
                  {member.display_name} ({member.role})
                </option>
              ))}
            </select>
            <input type="hidden" name="clear_assigned_to" value="false" />
          </div>
        )}
      </div>
      <Button disabled={pending} type="submit">{pending ? "Saving..." : "Save changes"}</Button>
    </form>
  );
}
