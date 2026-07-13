"use client";

import { useActionState } from "react";
import { CheckCircle2, Save, ShieldCheck } from "lucide-react";

import { saveLaunchConfirmationsAction, type ProfileActionState } from "@/app/actions/profile";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";
import { planSlugFromCode } from "@/lib/package-identity";
import type { ProfileRevisionView } from "@/lib/profile";

const initialState: ProfileActionState = { message: "", error: false };

function confirmed(revision: ProfileRevisionView, phrase: string) {
  return revision.communicationRules.some((rule) => rule.toLowerCase().includes(phrase));
}

export function LaunchConfirmationsForm({ revision, planCode }: { revision: ProfileRevisionView; planCode?: string | null }) {
  const [state, action, pending] = useActionState(saveLaunchConfirmationsAction, initialState);
  const isStandard = planSlugFromCode(planCode) === "standard";

  return (
    <form action={action} className="space-y-3 rounded-lg border border-[#d7cbbb] bg-white/70 p-4">
      <input type="hidden" name="revision_id" value={revision.id} />
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#9b7435]">
        <ShieldCheck className="h-4 w-4" aria-hidden />
        Launch confirmations
      </div>
      <div className="space-y-1">
        <ConfirmBox
          name="phone_routing_authorized"
          defaultChecked={confirmed(revision, "reviewed phone routing authorized") || confirmed(revision, "missed-call follow-up confirmed")}
          label={isStandard
            ? "Yes, I authorize the reviewed route to capture calls after my team does not answer."
            : "Yes, I authorize the reviewed live-answering or overflow route for this location."}
        />
        <ConfirmBox
          name="phone_authorization"
          defaultChecked={confirmed(revision, "authorized to use the business phone number")}
          label="I own or am authorized to use the business phone number for this setup."
        />
        <ConfirmBox
          name="compliance_accepted"
          defaultChecked={confirmed(revision, "compliance responsibility")}
          label="I understand my business is responsible for customer communication consent and compliance."
        />
      </div>
      <ActionNotice message={state.message} error={state.error} />
      <Button type="submit" size="sm" disabled={pending} className="bg-[#100f0d] text-[#f4efe7] hover:bg-[#2a241d]">
        {pending ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
        {pending ? "Saving..." : "Save confirmations"}
      </Button>
    </form>
  );
}

function ConfirmBox({
  name,
  label,
  defaultChecked
}: {
  name: string;
  label: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-md px-1 py-2 text-sm text-[#332c24] hover:bg-[#f8f2e8]">
      <input
        name={name}
        type="checkbox"
        defaultChecked={defaultChecked}
        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#b58d45]"
      />
      <span className="leading-5">{label}</span>
    </label>
  );
}
