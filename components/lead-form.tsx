"use client";

import { useActionState } from "react";

import { createLeadAction, updateLeadAction, leadActionInitialState } from "@/app/actions/leads";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const inputClass = "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

type AssignableMember = { user_id: string; display_name: string; role: string };

export function CreateLeadForm() {
  const [state, action, pending] = useActionState(createLeadAction, leadActionInitialState);
  return (
    <form action={action} className="space-y-4">
      <ActionNotice message={state.message} error={state.error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="lead-name">Name <span className="text-red-600">*</span></label>
          <Input id="lead-name" name="name" placeholder="Customer or company name" required />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="lead-source">Source <span className="text-red-600">*</span></label>
          <Input id="lead-source" name="source" placeholder="e.g. inbound call, referral, web" required />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="lead-stage">Stage</label>
          <select id="lead-stage" name="stage" defaultValue="new" className={inputClass}>
            <option value="new">New</option>
            <option value="qualified">Qualified</option>
            <option value="pending">Pending</option>
            <option value="scheduled">Scheduled</option>
            <option value="won">Won</option>
            <option value="lost">Lost</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="lead-value">Estimated value ($)</label>
          <Input id="lead-value" name="estimated_value" type="number" step="0.01" min="0" placeholder="0.00" />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <label className="text-sm font-medium" htmlFor="lead-next-step">Next step</label>
          <Input id="lead-next-step" name="next_step" placeholder="e.g. send proposal, follow up Friday" />
        </div>
      </div>
      <Button disabled={pending} type="submit">{pending ? "Creating..." : "Create lead"}</Button>
    </form>
  );
}

export function EditLeadForm({
  lead,
  assignableMembers
}: {
  lead: {
    id: string;
    name: string;
    source: string;
    stage: string;
    estimated_value: number | null;
    next_step: string | null;
    assigned_to: string | null;
  };
  assignableMembers: AssignableMember[];
}) {
  const [state, action, pending] = useActionState(updateLeadAction, leadActionInitialState);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="lead_id" value={lead.id} />
      <ActionNotice message={state.message} error={state.error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="edit-lead-name">Name</label>
          <Input id="edit-lead-name" name="name" defaultValue={lead.name} />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="edit-lead-source">Source</label>
          <Input id="edit-lead-source" name="source" defaultValue={lead.source} />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="edit-lead-stage">Stage</label>
          <select id="edit-lead-stage" name="stage" defaultValue={lead.stage} className={inputClass}>
            <option value="new">New</option>
            <option value="qualified">Qualified</option>
            <option value="pending">Pending</option>
            <option value="scheduled">Scheduled</option>
            <option value="won">Won</option>
            <option value="lost">Lost</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="edit-lead-value">Estimated value ($)</label>
          <Input
            id="edit-lead-value"
            name="estimated_value"
            type="number"
            step="0.01"
            min="0"
            defaultValue={lead.estimated_value ?? ""}
            placeholder="Leave blank to clear"
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <label className="text-sm font-medium" htmlFor="edit-lead-next-step">Next step</label>
          <Input
            id="edit-lead-next-step"
            name="next_step"
            defaultValue={lead.next_step ?? ""}
            placeholder="Leave blank to clear"
          />
        </div>
        {assignableMembers.length > 0 && (
          <div className="space-y-1 sm:col-span-2">
            <label className="text-sm font-medium" htmlFor="edit-lead-assign">Assigned to</label>
            <select id="edit-lead-assign" name="assigned_to" defaultValue={lead.assigned_to ?? ""} className={inputClass}>
              <option value="">Unassigned</option>
              {assignableMembers.map((member) => (
                <option key={member.user_id} value={member.user_id}>
                  {member.display_name} ({member.role})
                </option>
              ))}
            </select>
            <input
              type="hidden"
              name="clear_assigned_to"
              value="false"
            />
          </div>
        )}
      </div>
      <Button disabled={pending} type="submit">{pending ? "Saving..." : "Save changes"}</Button>
    </form>
  );
}
