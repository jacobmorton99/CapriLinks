"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  CircleDollarSign,
  ClipboardCheck,
  Headphones,
  MapPin,
  MessageSquareText,
  Phone,
  Route,
  ShieldCheck,
  Sparkles,
  UsersRound,
  X
} from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { CustomerJourneyProgress } from "@/components/customer-journey-progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WorkerAvailabilityBadge } from "@/components/worker-availability-badge";
import {
  ORDER_USAGE_DISCLOSURES,
  PER_LOCATION_RULE
} from "@/lib/customer-journey";
import { SELF_SERVE_BUSINESS_CATEGORIES } from "@/lib/onboarding/self-serve-categories.mjs";
import { PACKAGE_COMMERCIAL_DETAILS } from "@/lib/package-commercial-details";
import {
  savePackageExperience,
  type PackageExperienceContext
} from "@/lib/package-selection/storage";
import {
  getPricingPlan,
  type PlanSlug
} from "@/lib/site-data";
import { cn } from "@/lib/utils";

type FunnelStep = "review" | "experience" | "fit";
type DesiredOutcome = "capture" | "live" | "workflow";

const INDUSTRIES = [
  ...SELF_SERVE_BUSINESS_CATEGORIES,
  { value: "other", label: "Another industry" }
];

const DESIRED_OUTCOMES: {
  value: DesiredOutcome;
  label: string;
  detail: string;
}[] = [
  {
    value: "capture",
    label: "Capture a missed request",
    detail: "Collect callback essentials so the team can respond."
  },
  {
    value: "live",
    label: "Answer and qualify live",
    detail: "Use approved information before a human takes over."
  },
  {
    value: "workflow",
    label: "Define who owns the work",
    detail: "Review the planned follow-up, administration, and dispatch role boundaries."
  }
];

// Depth/outcome mapping remapped 2026-07-27 (docs/caprilinks-phase0-reconciliation-2026-07.md
// §2): live answering/qualification is now baseline Standard depth, not a Pro
// differentiator, so "live" and "capture" are now the same depth. Only
// "workflow" (follow-through/CRM/dispatch) still requires Pro depth. No outcome
// here reaches Enterprise depth — same gap noted in app/get-started/page.tsx.
const PLAN_DEPTH: Record<PlanSlug, number> = {
  standard: 1,
  pro: 2,
  pro_plus: 2,
  enterprise: 3
};

const OUTCOME_DEPTH: Record<DesiredOutcome, number> = {
  capture: 1,
  live: 1,
  workflow: 2
};

const OUTCOME_PLAN: Record<DesiredOutcome, PlanSlug> = {
  capture: "standard",
  live: "standard",
  workflow: "pro"
};

const DEFAULT_REQUESTS: Record<PlanSlug, string> = {
  standard: "My air conditioner stopped cooling. Do you serve my area, and what should happen next?",
  pro: "An estimate from three days ago has not gotten a response — which Pro roles would own the pending work?",
  pro_plus: "A second location has an HVAC issue. I need the request qualified and moved into our approved scheduling and CRM process.",
  enterprise: "A second location has an HVAC issue. I need the request qualified and coordinated centrally across locations."
};

export function PackageOnboardingExperience({ planSlug }: { planSlug: PlanSlug }) {
  // planSlug here always comes from the self-serve funnel's own controlled state
  // (never a raw/untrusted value), but getPricingPlan can return undefined for any
  // PlanSlug not in pricingPlans (e.g. the legacy-only "pro_plus"). "standard" is a
  // literal always present in pricingPlans, so this fallback is provably safe.
  const plan = getPricingPlan(planSlug) ?? getPricingPlan("standard")!;
  const topRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<FunnelStep>("review");
  const [businessName, setBusinessName] = useState("");
  const [businessCategory, setBusinessCategory] = useState("");
  const [serviceArea, setServiceArea] = useState("");
  const [locationName, setLocationName] = useState("Main location");
  const [locationCount, setLocationCount] = useState("1");
  const [customerChannel, setCustomerChannel] = useState("phone");
  const [phoneEnvironment, setPhoneEnvironment] = useState("not-sure");
  const [desiredOutcome, setDesiredOutcome] = useState<DesiredOutcome>(
    planSlug === "standard" ? "live" : "workflow"
  );
  const [customerRequest, setCustomerRequest] = useState(DEFAULT_REQUESTS[planSlug]);
  const [previewRun, setPreviewRun] = useState(false);

  const industryLabel =
    INDUSTRIES.find((industry) => industry.value === businessCategory)?.label ?? "your industry";
  const experienceReady = Boolean(
    businessName.trim() &&
      businessCategory &&
      serviceArea.trim() &&
      locationName.trim() &&
      customerRequest.trim()
  );

  const fit = useMemo(() => {
    const industryEligible = SELF_SERVE_BUSINESS_CATEGORIES.some(
      (industry) => industry.value === businessCategory
    );
    const channelEligible = customerChannel === "phone";
    const packageSuitable = PLAN_DEPTH[planSlug] >= OUTCOME_DEPTH[desiredOutcome];
    const recommendedSlug = OUTCOME_PLAN[desiredOutcome];
    const canCreateAccount =
      plan.selfServe && industryEligible && channelEligible && packageSuitable;

    return {
      industryEligible,
      channelEligible,
      packageSuitable,
      recommendedSlug,
      canCreateAccount
    };
  }, [businessCategory, customerChannel, desiredOutcome, plan.selfServe, planSlug]);

  const context: PackageExperienceContext = {
    planSlug,
    businessName: businessName.trim(),
    businessCategory,
    serviceArea: serviceArea.trim(),
    locationName: locationName.trim(),
    locationCount,
    customerChannel,
    phoneEnvironment,
    desiredOutcome,
    customerRequest: customerRequest.trim()
  };

  function moveTo(nextStep: FunnelStep) {
    setStep(nextStep);
    window.requestAnimationFrame(() => {
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      topRef.current?.focus({ preventScroll: true });
    });
  }

  function saveContext() {
    savePackageExperience(context);
  }

  return (
    <div ref={topRef} tabIndex={-1} className="scroll-mt-24 outline-none">
      <section className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-8">
            <CustomerJourneyProgress currentStage={step === "review" ? 0 : 1} compact />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              href="/packages"
              className="inline-flex items-center gap-1.5 text-sm text-[#9f968a] transition hover:text-[#d8b46f]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
              Compare packages
            </Link>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#756d62]">
              {step === "review"
                ? "Package Review"
                : step === "experience"
                  ? "Bounded Preview"
                  : "Business Fit"}
            </p>
          </div>
        </div>
      </section>

      {step === "review" ? (
        <PackageReview
          planSlug={planSlug}
          onContinue={() => moveTo("experience")}
        />
      ) : step === "experience" ? (
        <section className="min-h-[65vh] bg-[#080807] text-[#f4efe7]">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">
                Experience CapriLinks
              </p>
              <h1 className="mt-4 font-serif text-4xl font-semibold leading-tight md:text-5xl">
                Preview the {plan.name} boundary in your business context.
              </h1>
              <p className="mt-4 text-sm leading-7 text-[#a29f98]">
                Add a few real details, then run a guided preview. No call is
                placed, no message is sent, and the preview is not a configured
                production Worker.
              </p>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
              <div className="rounded-cl-surface border border-[#2a2925] bg-[#0b0a08] p-5 sm:p-6">
                <h2 className="font-serif text-2xl font-semibold">Your business context</h2>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <Field label="Business name">
                    <Input
                      value={businessName}
                      onChange={(event) => setBusinessName(event.target.value)}
                      placeholder="Example Business"
                      autoComplete="organization"
                      className="border-[#34312b] bg-[#080705] text-[#f4efe7] placeholder:text-[#5d554b]"
                    />
                  </Field>
                  <Field label="Industry">
                    <select
                      value={businessCategory}
                      onChange={(event) => setBusinessCategory(event.target.value)}
                      className="flex h-10 w-full rounded-md border border-[#34312b] bg-[#080705] px-3 py-2 text-sm text-[#f4efe7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8b46f]/40"
                    >
                      <option value="">Select an industry</option>
                      {INDUSTRIES.map((industry) => (
                        <option key={industry.value} value={industry.value}>
                          {industry.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="City or service area">
                    <Input
                      value={serviceArea}
                      onChange={(event) => setServiceArea(event.target.value)}
                      placeholder="Dallas, TX or North County"
                      className="border-[#34312b] bg-[#080705] text-[#f4efe7] placeholder:text-[#5d554b]"
                    />
                  </Field>
                  <Field label="Location being reviewed">
                    <Input
                      value={locationName}
                      onChange={(event) => setLocationName(event.target.value)}
                      placeholder="Main location"
                      className="border-[#34312b] bg-[#080705] text-[#f4efe7] placeholder:text-[#5d554b]"
                    />
                  </Field>
                  <Field label="Number of locations">
                    <select
                      value={locationCount}
                      onChange={(event) => setLocationCount(event.target.value)}
                      className="flex h-10 w-full rounded-md border border-[#34312b] bg-[#080705] px-3 py-2 text-sm text-[#f4efe7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8b46f]/40"
                    >
                      <option value="1">1 location</option>
                      <option value="2-5">2-5 locations</option>
                      <option value="6+">6+ locations</option>
                    </select>
                  </Field>
                  <Field label="Primary customer channel">
                    <select
                      value={customerChannel}
                      onChange={(event) => setCustomerChannel(event.target.value)}
                      className="flex h-10 w-full rounded-md border border-[#34312b] bg-[#080705] px-3 py-2 text-sm text-[#f4efe7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8b46f]/40"
                    >
                      <option value="phone">Phone</option>
                      <option value="messages">Text or online messages</option>
                      <option value="multiple">Phone and messages</option>
                    </select>
                  </Field>
                  <Field label="Current phone environment" className="sm:col-span-2">
                    <select
                      value={phoneEnvironment}
                      onChange={(event) => setPhoneEnvironment(event.target.value)}
                      className="flex h-10 w-full rounded-md border border-[#34312b] bg-[#080705] px-3 py-2 text-sm text-[#f4efe7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8b46f]/40"
                    >
                      <option value="not-sure">Not sure yet</option>
                      <option value="mobile">Mobile phone</option>
                      <option value="landline">Traditional landline</option>
                      <option value="cable-fiber">Cable or fiber business voice</option>
                      <option value="cloud-phone">Cloud business phone</option>
                      <option value="pbx">On-premise PBX or call center</option>
                      <option value="other">Other</option>
                    </select>
                  </Field>
                </div>

                <fieldset className="mt-5">
                  <legend className="text-sm font-medium text-[#d8d0c2]">
                    What should CapriLinks do?
                  </legend>
                  <div className="mt-2 grid gap-2">
                    {DESIRED_OUTCOMES.map((option) => {
                      const selected = desiredOutcome === option.value;
                      return (
                        <label
                          key={option.value}
                          className={cn(
                            "flex cursor-pointer items-start gap-3 border p-3 transition",
                            selected
                              ? "border-[#d8b46f]/60 bg-[#d8b46f]/10"
                              : "border-[#2f2c27] bg-[#090806] hover:border-[#d8b46f]/30"
                          )}
                        >
                          <input
                            type="radio"
                            name="desired-outcome"
                            value={option.value}
                            checked={selected}
                            onChange={() => setDesiredOutcome(option.value)}
                            className="mt-1 accent-[#d8b46f]"
                          />
                          <span>
                            <span className="block text-sm font-semibold text-[#f4efe7]">
                              {option.label}
                            </span>
                            <span className="mt-1 block text-xs leading-5 text-[#857f75]">
                              {option.detail}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <Field label="A real customer request" className="mt-5">
                  <textarea
                    value={customerRequest}
                    onChange={(event) => setCustomerRequest(event.target.value)}
                    rows={4}
                    className="flex w-full rounded-md border border-[#34312b] bg-[#080705] px-3 py-2 text-sm leading-6 text-[#f4efe7] placeholder:text-[#5d554b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8b46f]/40"
                    placeholder="Describe what a customer might ask for."
                  />
                </Field>

                <Button
                  type="button"
                  onClick={() => setPreviewRun(true)}
                  disabled={!experienceReady}
                  className="mt-6 w-full bg-[#d8b46f] text-[#080705] hover:bg-[#c7a15d] disabled:opacity-45"
                >
                  <Sparkles className="h-4 w-4" aria-hidden />
                  Run Bounded Preview
                </Button>
                {!experienceReady ? (
                  <p className="mt-2 text-xs text-[#756d62]">
                    Add the business, industry, service area, location, and customer request to run the preview.
                  </p>
                ) : null}
              </div>

              <ContextualPreview
                planSlug={planSlug}
                businessName={businessName}
                industryLabel={industryLabel}
                serviceArea={serviceArea}
                locationName={locationName}
                customerRequest={customerRequest}
                previewRun={previewRun}
              />
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#2a2925] pt-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => moveTo("review")}
                className="border-[#34312b] bg-transparent text-[#cfc6b8]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden />
                Back to package review
              </Button>
              <Button
                type="button"
                onClick={() => moveTo("fit")}
                disabled={!previewRun}
                className="bg-[#d8b46f] text-[#080705] hover:bg-[#c7a15d] disabled:opacity-45"
              >
                Confirm Business Fit
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            </div>
          </div>
        </section>
      ) : (
        <FitConfirmation
          planSlug={planSlug}
          businessName={businessName}
          businessCategory={businessCategory}
          industryLabel={industryLabel}
          locationName={locationName}
          locationCount={locationCount}
          phoneEnvironment={phoneEnvironment}
          desiredOutcome={desiredOutcome}
          fit={fit}
          onBack={() => moveTo("experience")}
          onContinue={saveContext}
        />
      )}
    </div>
  );
}

function PackageReview({
  planSlug,
  onContinue
}: {
  planSlug: PlanSlug;
  onContinue: () => void;
}) {
  const plan = getPricingPlan(planSlug) ?? getPricingPlan("standard")!;
  const details = PACKAGE_COMMERCIAL_DETAILS[planSlug];

  return (
    <section className="min-h-[65vh] bg-[#080807] text-[#f4efe7]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[0.72fr_1.28fr] lg:items-start">
          <div className="lg:sticky lg:top-24">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">
              Package Review
            </p>
            <h1 className="mt-4 font-serif text-5xl font-semibold leading-[1.02]">
              {plan.name}
            </h1>
            <p className="mt-5 text-base leading-7 text-[#b8afa2]">
              {plan.publicFraming}
            </p>
            <div className="mt-7 border-y border-[#2a2925] py-5">
              <p className="text-4xl font-semibold tracking-tight">
                {plan.monthlyPrefix ? `${plan.monthlyPrefix} ` : ""}
                {plan.monthly}
              </p>
              <p className="mt-2 text-sm text-[#857f75]">
                {plan.setup} one-time for this activation
              </p>
            </div>
            <Button
              type="button"
              onClick={onContinue}
              className="mt-7 w-full bg-[#d8b46f] text-[#080705] hover:bg-[#c7a15d]"
            >
              Start Bounded Preview
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
            {!plan.selfServe ? (
              <p className="mt-3 text-xs leading-5 text-[#857f75]">
                Enterprise can be reviewed and experienced here, then moves to a scoped conversation instead of self-serve checkout.
              </p>
            ) : null}
          </div>

          <div className="space-y-5">
            <ReviewSection
              icon={Headphones}
              eyebrow="What the package does"
              title={plan.helpsWith}
            >
              <p className="text-sm leading-6 text-[#a29f98]">{plan.outcome}</p>
            </ReviewSection>

            <ReviewSection
              icon={UsersRound}
              eyebrow="Included AI Workers"
              title={`${plan.name} Worker roster`}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                {plan.workers.map((worker) => (
                  <div
                    key={worker.roleId}
                    className="rounded-cl-control border border-[#302d28] bg-[#090806] p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[#f4efe7]">
                        {worker.publicTitle}
                      </p>
                      <WorkerAvailabilityBadge state={worker.availabilityState} />
                    </div>
                    <p className="mt-2 text-xs leading-5 text-[#857f75]">
                      {worker.publicClaim}
                    </p>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs leading-5 text-[#756d62]">
                Each capability goes live only when it is available, configured, and verified for your location.
              </p>
            </ReviewSection>

            <div className="grid gap-5 md:grid-cols-2">
              <ReviewSection
                icon={CircleDollarSign}
                eyebrow="Included usage"
                title="Confirmed in the order"
              >
                <p className="text-sm leading-6 text-[#a29f98]">
                  {ORDER_USAGE_DISCLOSURES.includedUsage}
                </p>
              </ReviewSection>
              <ReviewSection
                icon={ClipboardCheck}
                eyebrow="Overage rules"
                title="Confirmed before payment"
              >
                <p className="text-sm leading-6 text-[#a29f98]">
                  {ORDER_USAGE_DISCLOSURES.overage}
                </p>
              </ReviewSection>
            </div>

            <ReviewSection
              icon={ShieldCheck}
              eyebrow="Main limitations"
              title={`${plan.name} stays inside these boundaries`}
            >
              <ul className="space-y-3">
                {details.limitations.map((limitation) => (
                  <li
                    key={limitation}
                    className="flex items-start gap-3 text-sm leading-6 text-[#a29f98]"
                  >
                    <X className="mt-1 h-4 w-4 shrink-0 text-[#c7a15d]" aria-hidden />
                    {limitation}
                  </li>
                ))}
              </ul>
            </ReviewSection>

            <ReviewSection
              icon={MapPin}
              eyebrow="Per-location rule"
              title={PER_LOCATION_RULE}
            >
              <p className="text-sm leading-6 text-[#a29f98]">
                Multi-location businesses can use one account, but each location is reviewed, ordered, configured, tested, approved, and activated separately.
              </p>
            </ReviewSection>

            <div className="rounded-cl-control border border-[#c7a15d]/20 bg-[#c7a15d]/[0.05] p-5">
              <p className="text-sm leading-6 text-[#cfc6b8]">
                {ORDER_USAGE_DISCLOSURES.billing}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ContextualPreview({
  planSlug,
  businessName,
  industryLabel,
  serviceArea,
  locationName,
  customerRequest,
  previewRun
}: {
  planSlug: PlanSlug;
  businessName: string;
  industryLabel: string;
  serviceArea: string;
  locationName: string;
  customerRequest: string;
  previewRun: boolean;
}) {
  const plan = getPricingPlan(planSlug) ?? getPricingPlan("standard")!;
  // Remapped 2026-07-27 (docs/caprilinks-phase0-reconciliation-2026-07.md §2) —
  // see the comment above PLAN_DEPTH for why "standard" now shows live
  // answering and "pro" now shows follow-through content.
  const responses = {
    standard: {
      opening: `Thanks for calling ${businessName}. I can help with approved questions and collect the details your team needs.`,
      handling: `The AI Receptionist checks approved service-area information for ${serviceArea}, gathers the ${industryLabel.toLowerCase()} request, and assesses urgency and fit without inventing a promise.`,
      result: `The transcript, summary, and intake record are saved; a person owns the callback and every external action.`
    },
    pro: {
      opening: `This preview explains who owns the pending work at ${businessName}; it does not send outreach or change a record.`,
      handling: `The Follow-Up Representative owns the pending conversation, the Office Manager owns digital administration, and the Dispatcher owns service coordination. All three are planned and not available for production use.`,
      result: `A person handles follow-up, CRM and task changes, assignment, and commitments while the added Pro Workers remain planned.`
    },
    pro_plus: {
      opening: `Thanks for calling ${businessName}. I can identify the affected location and begin the approved intake.`,
      handling: `The AI Receptionist qualifies the ${industryLabel.toLowerCase()} request for ${locationName}; the scoped rules determine the owner and permitted scheduling, CRM, follow-up, or task support.`,
      result: `The agreed workflow stays visible while people retain control of every commitment and exception.`
    },
    enterprise: {
      opening: `This preview records the custom requirement for ${businessName}; it does not promise a Worker, channel, or integration.`,
      handling: `Enterprise responsibilities, availability, systems, approvals, and commercial terms are defined only in the confirmed engagement.`,
      result: `The customer receives a written scope before any custom Worker or integration is represented as available.`
    }
  }[planSlug];

  if (!previewRun) {
    return (
      <div className="grid min-h-[620px] place-items-center rounded-cl-surface border border-[#2a2925] bg-[#0b0a08] p-8 text-center">
        <div className="max-w-md">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-[#d8b46f]/30 bg-[#d8b46f]/10 text-[#d8b46f]">
            <MessageSquareText className="h-6 w-6" aria-hidden />
          </span>
          <h2 className="mt-5 font-serif text-3xl font-semibold">Your request preview will appear here.</h2>
          <p className="mt-3 text-sm leading-6 text-[#857f75]">
            Complete the business context and run the experience to see the bounded {plan.name} handling path.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-cl-surface border border-[#c7a15d]/25 bg-[#0b0a08] p-5 shadow-2xl shadow-black/25 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#302d28] pb-5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#c7a15d]">
            {plan.name} interactive preview
          </p>
          <h2 className="mt-2 font-serif text-3xl font-semibold">{businessName}</h2>
          <p className="mt-1 text-xs text-[#756d62]">
            {locationName} · {serviceArea}
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-[#d8b46f]/25 bg-[#d8b46f]/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#d8b46f]">
          <Sparkles className="h-3 w-3" aria-hidden />
          Preview
        </span>
      </div>

      <div className="mt-6 space-y-4">
        <PreviewMessage
          label="Customer request"
          icon={Phone}
          text={customerRequest}
          tone="customer"
        />
        <PreviewMessage
          label={`${plan.name} preview`}
          icon={Headphones}
          text={responses.opening}
        />
      </div>

      <ol className="mt-7 space-y-3">
        {[
          ["01", "Understand", responses.handling],
          ["02", "Apply boundaries", PACKAGE_COMMERCIAL_DETAILS[planSlug].limitations[0]],
          ["03", "Create the next step", responses.result]
        ].map(([number, title, description]) => (
          <li
            key={number}
            className="grid grid-cols-[auto_1fr] gap-3 rounded-cl-control border border-[#302d28] bg-[#0e0d0b] p-4"
          >
            <span className="font-mono text-xs font-semibold text-[#c7a15d]">{number}</span>
            <div>
              <p className="text-sm font-semibold text-[#f4efe7]">{title}</p>
              <p className="mt-1 text-xs leading-5 text-[#857f75]">{description}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-6 flex items-start gap-3 rounded-cl-control border border-emerald-300/15 bg-emerald-300/[0.05] p-4">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" aria-hidden />
        <div>
          <p className="text-sm font-semibold text-[#edf5ef]">Human control remains visible</p>
          <p className="mt-1 text-xs leading-5 text-[#9aafa0]">
            This preview shows the intended handling pattern. Final wording, routing, tools, and boundaries come only from the approved Setup Brief and verified configuration.
          </p>
        </div>
      </div>
    </div>
  );
}

function FitConfirmation({
  planSlug,
  businessName,
  businessCategory,
  industryLabel,
  locationName,
  locationCount,
  phoneEnvironment,
  desiredOutcome,
  fit,
  onBack,
  onContinue
}: {
  planSlug: PlanSlug;
  businessName: string;
  businessCategory: string;
  industryLabel: string;
  locationName: string;
  locationCount: string;
  phoneEnvironment: string;
  desiredOutcome: DesiredOutcome;
  fit: {
    industryEligible: boolean;
    channelEligible: boolean;
    packageSuitable: boolean;
    recommendedSlug: PlanSlug;
    canCreateAccount: boolean;
  };
  onBack: () => void;
  onContinue: () => void;
}) {
  const plan = getPricingPlan(planSlug) ?? getPricingPlan("standard")!;
  const recommendedPlan = getPricingPlan(fit.recommendedSlug) ?? getPricingPlan("standard")!;
  const assistedReview =
    !fit.industryEligible || !fit.channelEligible || !fit.packageSuitable || !plan.selfServe;

  const rows = [
    {
      label: "Industry eligibility",
      icon: Building2,
      passed: fit.industryEligible,
      value: fit.industryEligible
        ? `${industryLabel} is available in the current self-serve path.`
        : `${industryLabel || businessCategory} needs a reviewed launch path with CapriLinks.`
    },
    {
      label: "Supported channels",
      icon: MessageSquareText,
      passed: fit.channelEligible,
      value: fit.channelEligible
        ? "Phone is supported in this self-serve review. Outbound messaging remains a separately configured and consent-gated capability."
        : "The current self-serve path begins with phone. Messaging or multi-channel requirements need assisted review."
    },
    {
      label: "Required systems",
      icon: Route,
      passed: true,
      value:
        phoneEnvironment === "not-sure"
          ? "An existing business phone line is required. CapriLinks will identify the exact environment and supported routing path during managed setup."
          : `You selected ${phoneEnvironment.replaceAll("-", " ")}. CapriLinks still verifies the provider-specific route, rollback, and evidence before go-live.`
    },
    {
      label: "Location count",
      icon: MapPin,
      passed: true,
      value:
        locationCount === "1"
          ? `${locationName} will have its own profile, subscription, activation, and Worker configuration.`
          : `${businessName} has ${locationCount} locations. Start with ${locationName}; every additional location requires a separate order and activation.`
    },
    {
      label: "Package suitability",
      icon: ClipboardCheck,
      passed: fit.packageSuitable,
      value: fit.packageSuitable
        ? `${plan.name} covers the ${desiredOutcomeLabel(desiredOutcome).toLowerCase()} outcome you selected.`
        : `${plan.name} does not cover that outcome. ${recommendedPlan.name} is the lowest package that does.`
    }
  ];

  return (
    <section className="min-h-[65vh] bg-[#080807] text-[#f4efe7]">
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">
            Confirm Business Fit
          </p>
          <h1 className="mt-4 font-serif text-4xl font-semibold leading-tight md:text-5xl">
            {fit.canCreateAccount
              ? `${plan.name} is a fit for ${locationName}.`
              : "A reviewed path is the right next step."}
          </h1>
          <p className="mt-4 text-sm leading-7 text-[#a29f98]">
            This check confirms the public eligibility boundaries before you create an account or authorize payment. Provider support and final configuration are verified later.
          </p>
        </div>

        <div className="mt-9 overflow-hidden rounded-cl-surface border border-[#2a2925]">
          {rows.map((row) => {
            const Icon = row.icon;
            return (
              <div
                key={row.label}
                className="grid gap-3 border-b border-[#2a2925] bg-[#0b0a08] p-5 last:border-b-0 md:grid-cols-[0.34fr_0.66fr]"
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#34312b] bg-[#11100d] text-[#c7a15d]">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <p className="text-sm font-semibold">{row.label}</p>
                </div>
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      "mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]",
                      row.passed
                        ? "border-emerald-300/20 bg-emerald-300/[0.06] text-emerald-300"
                        : "border-amber-300/20 bg-amber-300/[0.06] text-amber-200"
                    )}
                  >
                    {row.passed ? (
                      <Check className="h-3 w-3" aria-hidden />
                    ) : (
                      <AlertTriangle className="h-3 w-3" aria-hidden />
                    )}
                    {row.passed ? "Confirmed" : "Review"}
                  </span>
                  <p className="text-sm leading-6 text-[#a29f98]">{row.value}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 rounded-cl-control border border-[#c7a15d]/20 bg-[#c7a15d]/[0.05] p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#d8b46f]" aria-hidden />
            <div>
              <p className="text-sm font-semibold">Per-location commercial rule</p>
              <p className="mt-1 text-sm leading-6 text-[#a29f98]">{PER_LOCATION_RULE}</p>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-[#2a2925] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={onBack}
            className="border-[#34312b] bg-transparent text-[#cfc6b8]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Update answers
          </Button>

          <div className="flex flex-col gap-3 sm:flex-row">
            {!fit.packageSuitable && fit.industryEligible && fit.channelEligible ? (
              <Button asChild variant="outline" className="border-[#d8b46f]/40 bg-transparent text-[#d8b46f]">
                <Link href={`/setup?plan=${fit.recommendedSlug}`}>
                  Review {recommendedPlan.name}
                </Link>
              </Button>
            ) : null}

            {fit.canCreateAccount ? (
              <Button asChild className="bg-[#d8b46f] text-[#080705] hover:bg-[#c7a15d]">
                <Link href={`/signup?plan=${planSlug}`} onClick={onContinue}>
                  Create Your Account
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
            ) : (
              <Button asChild className="bg-[#d8b46f] text-[#080705] hover:bg-[#c7a15d]">
                <Link
                  href={`/contact?interest=${planSlug}&path=business-fit`}
                  onClick={onContinue}
                >
                  {assistedReview ? "Request a Fit Review" : "Talk to CapriLinks"}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function ReviewSection({
  icon: Icon,
  eyebrow,
  title,
  children
}: {
  icon: typeof Headphones;
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-cl-surface border border-[#2a2925] bg-[#0b0a08] p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#c7a15d]/25 bg-[#c7a15d]/[0.06] text-[#c7a15d]">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#857f75]">
            {eyebrow}
          </p>
          <h2 className="mt-2 text-lg font-semibold leading-6 text-[#f4efe7]">{title}</h2>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Field({
  label,
  className,
  children
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn("space-y-1.5 text-sm font-medium text-[#d8d0c2]", className)}>
      <span>{label}</span>
      {children}
    </label>
  );
}

function PreviewMessage({
  label,
  icon: Icon,
  text,
  tone = "system"
}: {
  label: string;
  icon: typeof Phone;
  text: string;
  tone?: "customer" | "system";
}) {
  return (
    <div
      className={cn(
        "max-w-[92%] border p-4",
        tone === "customer"
          ? "ml-auto border-[#3a352c] bg-[#17140f]"
          : "border-[#d8b46f]/25 bg-[#d8b46f]/[0.06]"
      )}
    >
      <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#857f75]">
        <Icon className="h-3.5 w-3.5 text-[#c7a15d]" aria-hidden />
        {label}
      </p>
      <p className="mt-2 text-sm leading-6 text-[#ded6c8]">{text}</p>
    </div>
  );
}

function desiredOutcomeLabel(value: DesiredOutcome) {
  return (
    DESIRED_OUTCOMES.find((outcome) => outcome.value === value)?.label ??
    "selected"
  );
}
