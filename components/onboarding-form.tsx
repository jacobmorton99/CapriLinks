"use client";

import { type ReactNode, useActionState, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, ClipboardCheck, RadioTower, Sparkles } from "lucide-react";

import { completeOnboardingSetupAction, type OnboardingActionState } from "@/app/actions/onboarding";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SELF_SERVE_BUSINESS_CATEGORIES } from "@/lib/onboarding/self-serve-categories.mjs";
import { cn } from "@/lib/utils";

const initialState: OnboardingActionState = { message: "", error: false };

const PACKAGE_LABELS: Record<string, string> = {
  standard: "Standard",
  pro: "Pro"
};

const TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Phoenix",
  "America/Anchorage",
  "Pacific/Honolulu"
];

const FOCUS_OPTIONS = {
  standard: [
    "Missed-call callback essentials",
    "Basic urgency capture",
    "Organized lead context",
    "Team alerts after missed calls"
  ],
  pro: [
    "Live AI Receptionist",
    "Approved question handling",
    "Deeper service intake",
    "Qualification and human handoff"
  ]
} as const;

const LEAD_OPTIONS = [
  "Send all leads to me first",
  "Send leads to my team",
  "Let me decide later"
];

const TONE_OPTIONS = [
  "Professional",
  "Friendly",
  "Direct and simple",
  "Warm and helpful"
];

const AFTER_HOURS_OPTIONS = [
  "Notify me right away",
  "Send a basic response and notify me",
  "Save it for the next business day",
  "I'll set this up later"
];

type StepId = "basics" | "preferences" | "review";

const STEPS: { id: StepId; label: string; detail: string }[] = [
  { id: "basics", label: "Business Basics", detail: "Name, phone, category, area, and timezone." },
  { id: "preferences", label: "AI System Preferences", detail: "Lightweight choices for first launch." },
  { id: "review", label: "Review Setup", detail: "Confirm the setup before payment." }
];

export function OnboardingForm({ selectedPackage = "standard" }: { selectedPackage?: string }) {
  const normalizedPackage: "standard" | "pro" = selectedPackage === "pro" ? "pro" : "standard";
  const packageLabel = PACKAGE_LABELS[normalizedPackage];
  const [state, action, pending] = useActionState(completeOnboardingSetupAction, initialState);
  const [step, setStep] = useState<StepId>("basics");
  const [businessName, setBusinessName] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [businessCategory, setBusinessCategory] = useState("");
  const [serviceArea, setServiceArea] = useState("");
  const [timezone, setTimezone] = useState("America/New_York");
  const focusOptions = [...FOCUS_OPTIONS[normalizedPackage]];
  const [primaryFocus, setPrimaryFocus] = useState<string>(focusOptions[0]);
  const [leadHandling, setLeadHandling] = useState("Send all leads to me first");
  const [tone, setTone] = useState("Professional");
  const [afterHours, setAfterHours] = useState("Send a basic response and notify me");
  const businessCategoryLabel = SELF_SERVE_BUSINESS_CATEGORIES.find(
    (category) => category.value === businessCategory
  )?.label ?? "Not set";

  const currentIndex = STEPS.findIndex((item) => item.id === step);
  const progress = Math.round(((currentIndex + 1) / STEPS.length) * 100);
  const basicsReady = Boolean(businessName.trim() && businessPhone.trim() && businessCategory.trim() && serviceArea.trim() && timezone);
  const preferencesReady = Boolean(primaryFocus && leadHandling && tone && afterHours);
  const canContinue = step === "basics" ? basicsReady : step === "preferences" ? preferencesReady : true;

  const reviewRows = useMemo(() => [
    ["Selected package", packageLabel],
    ["Business name", businessName || "Not set"],
    ["Business phone number", businessPhone || "Not set"],
    ["Business category", businessCategoryLabel],
    ["City or service area", serviceArea || "Not set"],
    ["Timezone", timezone],
    ["Primary focus", primaryFocus],
    ["Lead handling", leadHandling],
    ["Tone preference", tone],
    ["After-hours preference", afterHours]
  ], [afterHours, businessCategoryLabel, businessName, businessPhone, leadHandling, packageLabel, primaryFocus, serviceArea, timezone, tone]);

  function goNext() {
    if (!canContinue) return;
    setStep(step === "basics" ? "preferences" : "review");
  }

  function goBack() {
    setStep(step === "review" ? "preferences" : "basics");
  }

  return (
    <form action={action} className="overflow-hidden rounded-2xl border border-white/10 bg-[#090807] shadow-2xl shadow-black/35">
      <input type="hidden" name="selected_package" value={normalizedPackage} />
      <input type="hidden" name="business_name" value={businessName} />
      <input type="hidden" name="business_phone" value={businessPhone} />
      <input type="hidden" name="business_category" value={businessCategory} />
      <input type="hidden" name="service_area" value={serviceArea} />
      <input type="hidden" name="timezone" value={timezone} />
      <input type="hidden" name="primary_focus" value={primaryFocus} />
      <input type="hidden" name="lead_handling" value={leadHandling} />
      <input type="hidden" name="tone" value={tone} />
      <input type="hidden" name="after_hours" value={afterHours} />

      <div className="relative overflow-hidden border-b border-white/10 p-5">
        <div className="pointer-events-none absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(216,180,111,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(216,180,111,0.09)_1px,transparent_1px)] [background-size:24px_24px]" aria-hidden />
        <div className="relative">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#d8b46f]/35 bg-[#d8b46f]/10">
                <RadioTower className="h-4 w-4 text-[#d8b46f]" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-white">{packageLabel} setup</p>
                <p className="text-xs text-[#8f8578]">Prepare your business AI system before payment.</p>
              </div>
            </div>
            <span className="rounded-full border border-[#d8b46f]/30 bg-[#d8b46f]/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#f4d9a3]">
              Step {currentIndex + 1} of {STEPS.length}
            </span>
          </div>
          <div className="mt-5 h-1.5 rounded-full bg-white/10">
            <div className="h-1.5 rounded-full bg-[#d8b46f]" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      <div className="grid border-b border-white/10 bg-white/[0.025] sm:grid-cols-3">
        {STEPS.map((item, index) => {
          const active = item.id === step;
          const complete = index < currentIndex;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (index <= currentIndex || (item.id === "preferences" && basicsReady) || (item.id === "review" && basicsReady && preferencesReady)) {
                  setStep(item.id);
                }
              }}
              className={cn(
                "border-white/10 px-4 py-3 text-left transition-colors sm:border-l first:sm:border-l-0",
                active ? "bg-[#d8b46f]/10" : "hover:bg-white/[0.045]"
              )}
            >
              <span className="flex items-center gap-2 text-xs font-semibold text-white">
                {complete ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden /> : <span className="font-mono text-[#d8b46f]">0{index + 1}</span>}
                {item.label}
              </span>
              <span className="mt-1 block text-[11px] leading-4 text-[#7d7469]">{item.detail}</span>
            </button>
          );
        })}
      </div>

      <div className="p-6">
        {step === "basics" && (
          <section>
            <StepHeader
              icon={<ClipboardCheck className="h-4 w-4" aria-hidden />}
              title="Business Basics"
              description="This helps us prepare your AI system around the right business, phone line, and local time."
            />
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <SetupField label="Business name" value={businessName} onChange={setBusinessName} placeholder="Example Roofing Co." />
              <SetupField label="Business phone number" value={businessPhone} onChange={setBusinessPhone} placeholder="(555) 555-0123" />
              <label className="space-y-1.5 text-sm font-medium text-[#d8d0c2]">
                <span>Business category / industry</span>
                <select
                  aria-label="Business category / industry"
                  value={businessCategory}
                  onChange={(event) => setBusinessCategory(event.target.value)}
                  className="flex h-10 w-full rounded-md border border-[#c7a15d]/15 bg-[#080705] px-3 py-2 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8b46f]/40"
                >
                  <option value="">Select a currently supported category</option>
                  {SELF_SERVE_BUSINESS_CATEGORIES.map((category) => (
                    <option key={category.value} value={category.value}>{category.label}</option>
                  ))}
                </select>
                <span className="block text-xs font-normal text-[#7d7469]">
                  Self-serve launch is currently limited to Restoration, HVAC, and Plumbing.
                </span>
              </label>
              <SetupField label="City or service area" value={serviceArea} onChange={setServiceArea} placeholder="Dallas, TX or North County" />
              <label className="space-y-1.5 text-sm font-medium text-[#d8d0c2] md:col-span-2">
                <span>Timezone</span>
                <select
                  value={timezone}
                  onChange={(event) => setTimezone(event.target.value)}
                  className="flex h-10 w-full rounded-md border border-[#c7a15d]/15 bg-[#080705] px-3 py-2 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8b46f]/40"
                >
                  {TIMEZONES.map((item) => (
                    <option key={item} value={item}>{item.replace("_", " ")}</option>
                  ))}
                </select>
              </label>
            </div>
          </section>
        )}

        {step === "preferences" && (
          <section>
            <StepHeader
              icon={<Sparkles className="h-4 w-4" aria-hidden />}
              title="AI System Preferences"
              description={normalizedPackage === "standard"
                ? "Choose what the Call Intake Specialist should capture after your team misses a call."
                : "Choose what the live AI Receptionist should handle from approved business information before a human takes over."}
            />
            <div className="mt-5 space-y-5">
              <ChoiceGroup question="What should your system focus on first?" value={primaryFocus} options={focusOptions} onChange={setPrimaryFocus} />
              <ChoiceGroup question="How should new leads be handled?" value={leadHandling} options={LEAD_OPTIONS} onChange={setLeadHandling} />
              <ChoiceGroup question="What tone should your system use?" value={tone} options={TONE_OPTIONS} onChange={setTone} />
              <ChoiceGroup question="What should happen after hours?" value={afterHours} options={AFTER_HOURS_OPTIONS} onChange={setAfterHours} />
            </div>
          </section>
        )}

        {step === "review" && (
          <section>
            <StepHeader
              icon={<CheckCircle2 className="h-4 w-4" aria-hidden />}
              title="Review Setup"
              description={`Your setup is ready to start. After payment, you'll identify the phone environment, connect the reviewed route, and complete voice evidence before ${packageLabel} goes live.`}
            />
            <div className="mt-5 overflow-hidden rounded-xl border border-white/10">
              {reviewRows.map(([label, value]) => (
                <div key={label} className="grid gap-1 border-b border-white/10 bg-white/[0.025] px-4 py-3 last:border-b-0 sm:grid-cols-[0.42fr_0.58fr]">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7d7469]">{label}</p>
                  <p className="text-sm text-white">{value}</p>
                </div>
              ))}
            </div>
            <div className="mt-5 rounded-xl border border-[#d8b46f]/25 bg-[#d8b46f]/10 p-4">
              <p className="text-sm leading-6 text-[#f4d9a3]">
                Your confirmed order starts the {packageLabel} activation process. Next, you&apos;ll identify the phone environment, follow the reviewed routing path, and complete the required voice evidence.
              </p>
            </div>
          </section>
        )}

        {state.message && (
          <p className={cn(
            "mt-5 rounded-lg border px-4 py-3 text-sm",
            state.error ? "border-red-400/30 bg-red-400/10 text-red-200" : "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
          )}>
            {state.message}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={goBack}
            disabled={step === "basics" || pending}
            className="border-white/10 bg-transparent text-[#b8afa2] hover:bg-white/[0.06] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back
          </Button>

          {step !== "review" ? (
            <Button
              type="button"
              onClick={goNext}
              disabled={!canContinue || pending}
              className="bg-[#d8b46f] text-[#050505] hover:bg-[#c7a15d] disabled:opacity-50"
            >
              Continue Setup
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          ) : (
            <Button
              type="submit"
              disabled={pending || !basicsReady || !preferencesReady}
              className="bg-[#d8b46f] text-[#050505] hover:bg-[#c7a15d] disabled:opacity-50"
            >
              {pending ? "Preparing activation..." : `Start ${packageLabel} Activation`}
              {!pending && <ArrowRight className="h-4 w-4" aria-hidden />}
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}

function StepHeader({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#d8b46f]/35 bg-[#d8b46f]/10 text-[#d8b46f]">
        {icon}
      </span>
      <div>
        <h2 className="font-serif text-2xl font-semibold text-white">{title}</h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-[#9f968a]">{description}</p>
      </div>
    </div>
  );
}

function SetupField({
  label,
  value,
  onChange,
  placeholder
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="space-y-1.5 text-sm font-medium text-[#d8d0c2]">
      <span>{label}</span>
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="border-[#c7a15d]/15 bg-[#080705] text-white placeholder:text-[#5d554b] focus-visible:ring-[#d8b46f]/40"
      />
    </label>
  );
}

function ChoiceGroup({
  question,
  value,
  options,
  onChange
}: {
  question: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <p className="text-sm font-semibold text-white">{question}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {options.map((option) => {
          const active = option === value;
          return (
            <button
              key={option}
              type="button"
              onClick={() => onChange(option)}
              className={cn(
                "flex min-h-[52px] items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                active
                  ? "border-[#d8b46f]/70 bg-[#d8b46f]/12 text-white"
                  : "border-white/10 bg-white/[0.025] text-[#b8afa2] hover:border-[#d8b46f]/35 hover:bg-white/[0.05]"
              )}
            >
              <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", active ? "bg-[#d8b46f]" : "bg-[#4a4238]")} aria-hidden />
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}
