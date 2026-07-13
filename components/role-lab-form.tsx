"use client";

import { useActionState } from "react";

import { runRoleLabScenarioAction, type RoleLabActionState } from "@/app/actions/role-lab";
import { CALL_INTAKE_SCENARIOS } from "@/lib/workers/call-intake-lab.mjs";
import { Button } from "@/components/ui/button";

export function RoleLabForm({
  locations,
  defaultLocationId
}: {
  locations: Array<{ id: string; organizationName: string; locationName: string }>;
  defaultLocationId?: string | null;
}) {
  const initialState: RoleLabActionState = { message: "", error: false };
  const [state, action, pending] = useActionState(runRoleLabScenarioAction, initialState);
  return (
    <form action={action} className="grid gap-4 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
      <label className="space-y-2 text-sm text-[#cfc6b8]">
        <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8e867a]">Test location</span>
        <select name="location_id" defaultValue={defaultLocationId ?? locations[0]?.id} className="h-11 w-full rounded-lg border border-[#35312c] bg-[#0b0a08] px-3 text-[#f5f5f1]">
          {locations.map((location) => <option key={location.id} value={location.id}>{location.organizationName} — {location.locationName}</option>)}
        </select>
      </label>
      <label className="space-y-2 text-sm text-[#cfc6b8]">
        <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8e867a]">Scenario</span>
        <select name="scenario" defaultValue="standard_entitlement_boundary" className="h-11 w-full rounded-lg border border-[#35312c] bg-[#0b0a08] px-3 text-[#f5f5f1]">
          {CALL_INTAKE_SCENARIOS.map((scenario) => <option key={scenario.id} value={scenario.id}>{scenario.label}{scenario.mode === "provider_backed" ? " · live" : " · synthetic"}</option>)}
        </select>
      </label>
      <Button type="submit" disabled={pending || locations.length === 0} className="h-11 bg-[#c7a15d] text-[#080705] hover:bg-[#d8b46f]">
        {pending ? "Running…" : "Run scenario"}
      </Button>
      {state.message ? <p role="status" className={`lg:col-span-3 text-sm ${state.error ? "text-rose-300" : "text-emerald-300"}`}>{state.message}</p> : null}
    </form>
  );
}
