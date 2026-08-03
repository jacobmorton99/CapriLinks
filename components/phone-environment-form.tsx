"use client";

import { useActionState } from "react";

import {
  savePhoneRoutingSelectionAction,
  type PhoneSetupActionState
} from "@/app/actions/phone-setup";
import { Button } from "@/components/ui/button";
import { PHONE_ENVIRONMENTS } from "@/lib/phone-setup/catalog.mjs";

const initialState: PhoneSetupActionState = { message: "", error: false };

export function PhoneEnvironmentForm({
  environmentType,
  providerSlug,
  providerName,
  customerNotes,
  disabled = false
}: {
  environmentType?: string | null;
  providerSlug?: string | null;
  providerName?: string | null;
  customerNotes?: string | null;
  disabled?: boolean;
}) {
  const [state, action, pending] = useActionState(savePhoneRoutingSelectionAction, initialState);
  const providerChoice = providerSlug === "ringcentral" ? "ringcentral" : providerName ? "other" : "unsure";

  return (
    <form action={action} className="space-y-5">
      <fieldset disabled={disabled || pending}>
        <legend className="text-sm font-semibold text-[#100f0d]">What kind of phone setup does this location use?</legend>
        <p className="mt-1 text-xs leading-5 text-[#6b6257]">
          Customer selects the environment. CapriLinks provisions the hidden destination, reviews current instructions, and verifies the route.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {PHONE_ENVIRONMENTS.map((environment) => (
            <label
              key={environment.value}
              className="relative flex cursor-pointer gap-3 rounded-lg border border-[#d7cbbb] bg-white/75 p-3 has-[:checked]:border-[#b58d45] has-[:checked]:bg-[#f4ead8] focus-within:ring-2 focus-within:ring-[#b58d45]"
            >
              <input
                type="radio"
                name="environment_type"
                value={environment.value}
                defaultChecked={environment.value === environmentType}
                className="mt-1 h-4 w-4 accent-[#9b7435]"
                required
              />
              <span>
                <span className="block text-sm font-semibold text-[#100f0d]">{environment.label}</span>
                <span className="mt-1 block text-xs leading-5 text-[#6b6257]">{environment.description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium text-[#100f0d]">
          Provider path
          <select
            name="provider_choice"
            defaultValue={providerChoice}
            disabled={disabled || pending}
            className="mt-2 h-11 w-full rounded-md border border-[#d7cbbb] bg-white px-3 text-sm text-[#100f0d]"
          >
            <option value="unsure">Not sure yet</option>
            <option value="ringcentral">RingCentral (representative path)</option>
            <option value="other">Another carrier or phone system</option>
          </select>
        </label>
        <label className="text-sm font-medium text-[#100f0d]">
          Other provider name
          <input
            name="provider_name"
            defaultValue={providerSlug === "ringcentral" ? "" : providerName ?? ""}
            disabled={disabled || pending}
            maxLength={120}
            placeholder="Carrier or phone-system name"
            className="mt-2 h-11 w-full rounded-md border border-[#d7cbbb] bg-white px-3 text-sm text-[#100f0d] placeholder:text-[#8f8578]"
          />
        </label>
      </div>

      <label className="block text-sm font-medium text-[#100f0d]">
        Notes for CapriLinks (optional)
        <textarea
          name="customer_notes"
          defaultValue={customerNotes ?? ""}
          disabled={disabled || pending}
          maxLength={1000}
          rows={3}
          placeholder="For example: calls ring a main line and two extensions before voicemail."
          className="mt-2 w-full rounded-md border border-[#d7cbbb] bg-white px-3 py-2 text-sm text-[#100f0d] placeholder:text-[#8f8578]"
        />
      </label>

      {state.message ? (
        <p
          role="status"
          className={`rounded-md border px-3 py-2 text-sm ${
            state.error
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {state.message}
        </p>
      ) : null}

      <Button type="submit" disabled={disabled || pending}>
        {pending ? "Saving phone environment…" : "Save phone environment"}
      </Button>
    </form>
  );
}
