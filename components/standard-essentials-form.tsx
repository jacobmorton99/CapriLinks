"use client";

import { type ReactNode, useActionState } from "react";
import { CheckCircle2, ChevronDown, RadioTower, Route, Save, ShieldCheck } from "lucide-react";

import { saveStandardEssentialsAction, type ProfileActionState } from "@/app/actions/profile";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ProfileRevisionView } from "@/lib/profile";

const initialState: ProfileActionState = { message: "", error: false };

function primaryContact(revision: ProfileRevisionView) {
  return (
    revision.staffDirectory.find((member) => member.role?.toLowerCase().includes("primary")) ??
    revision.staffDirectory[0] ??
    null
  );
}

function categoryValue(revision: ProfileRevisionView) {
  const categoryLine = revision.primaryGoal
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.toLowerCase().startsWith("business category:"));
  if (categoryLine) return categoryLine.split(":").slice(1).join(":").trim();
  return revision.services[0]?.name ?? "";
}

function standardConfirmed(revision: ProfileRevisionView, phrase: string) {
  return revision.communicationRules.some((rule) => rule.toLowerCase().includes(phrase));
}

export function StandardEssentialsForm({ revision }: { revision: ProfileRevisionView }) {
  const [state, action, pending] = useActionState(saveStandardEssentialsAction, initialState);
  const contact = primaryContact(revision);
  const alertDestination = revision.communicationRules
    .find((rule) => rule.toLowerCase().startsWith("standard alert destination:"))
    ?.split(":")
    .slice(1)
    .join(":")
    .trim();
  const routingInstruction = revision.escalationRules
    .find((rule) => rule.toLowerCase().startsWith("basic handoff:"))
    ?.split(":")
    .slice(1)
    .join(":")
    .trim();

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="revision_id" value={revision.id} />

      <ActivationFormStep
        number="01"
        title="Business signal"
        detail="The minimum business identity the Standard system needs."
        icon={<RadioTower className="h-4 w-4" aria-hidden />}
        defaultOpen
      >
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Business name" name="business_name" defaultValue={revision.businessIdentity.businessName} placeholder="Example Roofing Co." />
          <Field label="Business phone number" name="phone" defaultValue={revision.businessIdentity.phone} placeholder="(555) 555-0123" />
          <Field label="Business category / industry" name="category" defaultValue={categoryValue(revision)} placeholder="HVAC, roofing, med spa, legal office..." />
          <Field label="City or service area" name="service_area" defaultValue={revision.serviceAreas.map((area) => area.name).join("\n")} placeholder="Dallas, TX or North County" />
        </div>
      </ActivationFormStep>

      <ActivationFormStep
        number="02"
        title="Alert route"
        detail="Where missed-call leads should go first."
        icon={<Route className="h-4 w-4" aria-hidden />}
      >
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Main contact name" name="contact_name" defaultValue={contact?.name} placeholder="Jane Smith" />
          <Field label="Main contact email" name="contact_email" defaultValue={contact?.email} placeholder="jane@company.com" type="email" />
          <Field label="Mobile number for alerts" name="contact_mobile" defaultValue={contact?.phone} placeholder="(555) 555-0188" />
        </div>
        <label className="mt-3 block space-y-1.5 text-sm font-medium">
          <span>Where should missed-call lead alerts go?</span>
          <Input
            name="alert_destination"
            defaultValue={alertDestination ?? contact?.phone ?? contact?.email ?? ""}
            placeholder="Text the main contact, email dispatch, or both"
            className="font-normal"
          />
        </label>
        <label className="mt-3 block space-y-1.5 text-sm font-medium">
          <span>Basic handoff / routing instruction</span>
          <textarea
            name="routing_instruction"
            defaultValue={routingInstruction ?? ""}
            rows={3}
            placeholder="Example: Text the main contact for every missed-call lead. Urgent requests should also be emailed to the office."
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
      </ActivationFormStep>

      <ActivationFormStep
        number="03"
        title="Launch confirmations"
        detail="Authorization and compliance acknowledgements before review."
        icon={<ShieldCheck className="h-4 w-4" aria-hidden />}
      >
        <div className="space-y-2 rounded-lg border border-[#d7cbbb] bg-white/70 p-4">
          <ConfirmBox
            name="missed_call_follow_up"
            defaultChecked={standardConfirmed(revision, "missed-call follow-up confirmed")}
            label="Yes, I want CapriLinks to capture missed-call opportunities and trigger follow-up alerts."
          />
          <ConfirmBox
            name="phone_authorization"
            defaultChecked={standardConfirmed(revision, "authorized to use the business phone number")}
            label="I own or am authorized to use the business phone number for this setup."
          />
          <ConfirmBox
            name="compliance_accepted"
            defaultChecked={standardConfirmed(revision, "compliance responsibility")}
            label="I understand my business is responsible for customer communication consent and compliance."
          />
        </div>
      </ActivationFormStep>

      <ActionNotice message={state.message} error={state.error} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-5 text-[#6b6257]">
          Your Standard system can start with the essentials. You can improve the Business AI Profile later.
        </p>
        <Button type="submit" disabled={pending} className="bg-[#100f0d] text-[#f4efe7] hover:bg-[#2a241d]">
          {pending ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
          {pending ? "Saving..." : "Save essentials"}
        </Button>
      </div>
    </form>
  );
}

function ActivationFormStep({
  number,
  title,
  detail,
  icon,
  defaultOpen = false,
  children
}: {
  number: string;
  title: string;
  detail: string;
  icon: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="group overflow-hidden rounded-xl border border-[#c7a15d]/25 bg-[#0b0a08] text-[#f4efe7]" open={defaultOpen}>
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#d8b46f]/50 bg-[#d8b46f]/12 text-[#d8b46f]">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="font-mono text-[10px] text-[#7d7469]">{number}</span>
            <span className="text-sm font-semibold text-white">{title}</span>
          </span>
          <span className="mt-0.5 block text-xs leading-5 text-[#9f968a]">{detail}</span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-[#7d7469] transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="border-t border-white/10 bg-[#f8f2e8] p-4 text-[#100f0d]">
        {children}
      </div>
    </details>
  );
}

function Field({
  label,
  name,
  defaultValue,
  placeholder,
  type = "text"
}: {
  label: string;
  name: string;
  defaultValue?: string;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="space-y-1.5 text-sm font-medium">
      <span>{label}</span>
      <Input
        name={name}
        defaultValue={defaultValue ?? ""}
        placeholder={placeholder}
        type={type}
        className="font-normal"
      />
    </label>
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
