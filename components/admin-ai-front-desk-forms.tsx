"use client";

import { useActionState } from "react";

import {
  adminRefreshKnowledgeSourcesAction,
  adminAiFrontDeskActionInitialState
} from "@/app/actions/admin-ai-front-desk";

export function AdminRefreshKnowledgeButton({ locationId }: { locationId: string }) {
  const [state, action, pending] = useActionState(adminRefreshKnowledgeSourcesAction, adminAiFrontDeskActionInitialState);
  return (
    <form action={action} className="flex flex-col items-start gap-1">
      <input type="hidden" name="location_id" value={locationId} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
      >
        {pending ? "Refreshing..." : "Refresh"}
      </button>
      {state.message && <span className={`text-xs ${state.error ? "text-red-600" : "text-emerald-600"}`}>{state.message}</span>}
    </form>
  );
}
