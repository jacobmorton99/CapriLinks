"use client";

import { useActionState } from "react";

import { createLocationAction, locationActionInitialState } from "@/app/actions/locations";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function CreateLocationForm() {
  const [state, action, pending] = useActionState(createLocationAction, locationActionInitialState);
  return (
    <form action={action} className="space-y-4">
      <ActionNotice message={state.message} error={state.error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <label className="text-sm font-medium" htmlFor="location-name">
            Location name <span className="text-red-600">*</span>
          </label>
          <Input id="location-name" name="name" placeholder="e.g. Downtown Branch" required />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="location-timezone">Timezone</label>
          <Input id="location-timezone" name="timezone" placeholder="America/Los_Angeles" />
        </div>
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Adding location..." : "Add location"}
      </Button>
    </form>
  );
}
