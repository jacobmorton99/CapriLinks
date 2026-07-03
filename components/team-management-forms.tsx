"use client";

import { useActionState } from "react";

import {
  inviteTeamMemberAction,
  revokeInvitationAction,
  invitationActionInitialState
} from "@/app/actions/invitations";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const inputClass = "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

type InvitableRole = "admin" | "manager" | "staff";

const ROLE_LABELS: Record<InvitableRole, string> = {
  admin: "Admin",
  manager: "Manager",
  staff: "Staff"
};

export function InviteTeamMemberForm({
  currentRole,
  locations
}: {
  currentRole: "owner" | "admin" | "manager" | "staff";
  locations: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(inviteTeamMemberAction, invitationActionInitialState);
  const invitableRoles: InvitableRole[] = currentRole === "owner" ? ["admin", "manager", "staff"] : ["manager", "staff"];

  return (
    <form action={action} className="space-y-4">
      <ActionNotice message={state.message} error={state.error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="invite-email">
            Email <span className="text-red-600">*</span>
          </label>
          <Input id="invite-email" name="email" type="email" placeholder="teammate@example.com" required />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="invite-role">Role</label>
          <select id="invite-role" name="role" defaultValue={invitableRoles[invitableRoles.length - 1]} className={inputClass}>
            {invitableRoles.map((role) => (
              <option key={role} value={role}>{ROLE_LABELS[role]}</option>
            ))}
          </select>
        </div>
        {locations.length > 0 && (
          <fieldset className="space-y-2 sm:col-span-2">
            <legend className="text-sm font-medium">Location access (required for manager / staff)</legend>
            <div className="flex flex-wrap gap-3">
              {locations.map((location) => (
                <label key={location.id} className="flex items-center gap-2 text-sm text-muted-foreground">
                  <input type="checkbox" name="location_ids" value={location.id} className="h-4 w-4 rounded border-input" />
                  {location.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </div>
      <Button disabled={pending} type="submit" size="sm">
        {pending ? "Sending invite..." : "Send invitation"}
      </Button>
    </form>
  );
}

export function RevokeInvitationButton({ invitationId }: { invitationId: string }) {
  const [state, action, pending] = useActionState(revokeInvitationAction, invitationActionInitialState);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="invitation_id" value={invitationId} />
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "Revoking..." : "Revoke"}
      </Button>
      {state.message && <p className={`text-xs ${state.error ? "text-red-600" : "text-muted-foreground"}`}>{state.message}</p>}
    </form>
  );
}
