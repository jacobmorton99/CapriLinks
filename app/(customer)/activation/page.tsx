import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Copy,
  PhoneForwarded,
  Sparkles
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { CreateProfileForm } from "@/components/create-profile-form";
import { PortalPageHeader } from "@/components/portal-page-header";
import { StandardJourneyNav } from "@/components/standard-journey-nav";
import { StandardEssentialsForm } from "@/components/standard-essentials-form";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCustomerAccess } from "@/lib/access/customer-gate";
import { getCurrentProfileView, type ProfileRevisionView } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspace } from "@/lib/workspace";

type EndpointSummary = {
  id: string;
  status: string;
  normalized_address: string;
  provider_key: string;
};

function textPresent(value: string | null | undefined) {
  return Boolean(value?.trim());
}

function hasRule(revision: ProfileRevisionView, phrase: string) {
  return revision.communicationRules.some((rule) => rule.toLowerCase().includes(phrase));
}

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

function essentialItems(revision: ProfileRevisionView, timezone: string | null) {
  const contact = primaryContact(revision);
  const hasAlertDestination = revision.communicationRules.some((rule) =>
    rule.toLowerCase().startsWith("standard alert destination:")
  );
  return [
    {
      label: "Business basics",
      detail: "Name, phone, category, service area, and timezone.",
      done:
        textPresent(revision.businessIdentity.businessName) &&
        textPresent(revision.businessIdentity.phone) &&
        textPresent(categoryValue(revision)) &&
        (revision.serviceAreas.length > 0 || textPresent(revision.businessIdentity.address)) &&
        textPresent(timezone)
    },
    {
      label: "Alert contact",
      detail: "Main contact, email, mobile number, and alert destination.",
      done: Boolean(contact?.name && contact?.email && contact?.phone && hasAlertDestination)
    },
    {
      label: "System setup confirmations",
      detail: "Missed-call follow-up, handoff instructions, phone authorization, and compliance.",
      done:
        hasRule(revision, "missed-call follow-up confirmed") &&
        revision.escalationRules.some((rule) => rule.toLowerCase().startsWith("basic handoff:")) &&
        hasRule(revision, "authorized to use the business phone number") &&
        hasRule(revision, "compliance responsibility")
    }
  ];
}

function improvementItems(revision: ProfileRevisionView) {
  return [
    { label: "Business hours", done: revision.hours.length > 0 },
    { label: "Services offered", done: revision.services.length > 1 || Boolean(revision.services[0]?.description) },
    { label: "FAQs", done: revision.faqs.length > 0 },
    { label: "After-hours instructions", done: revision.escalationRules.length > 1 },
    { label: "Website or Google Business Profile", done: revision.knowledgeSources.length > 0 || textPresent(revision.businessIdentity.websiteUrl) },
    { label: "Business address", done: textPresent(revision.businessIdentity.address) },
    { label: "Extra team contacts", done: revision.staffDirectory.length > 1 },
    { label: "Message tone preference", done: textPresent(revision.greeting) || revision.communicationRules.length > 4 }
  ];
}

function activationStatus(input: {
  accessLevel: string;
  activationStatus?: string | null;
  essentialsComplete: boolean;
  endpoint?: EndpointSummary | null;
  testActivityCount: number;
}) {
  if (input.activationStatus === "live") {
    return {
      label: "Active",
      next: "Your Standard system is active. Keep improving your Business AI Profile to sharpen replies and routing.",
      progress: 100
    };
  }
  if (input.accessLevel === "pending_payment" || input.accessLevel === "no_subscription") {
    return {
      label: "Pending Payment",
      next: "Complete payment to unlock setup.",
      progress: 15
    };
  }
  if (!input.essentialsComplete) {
    return {
      label: "Essentials Incomplete",
      next: "Complete the required essentials below so our team can prepare activation.",
      progress: 35
    };
  }
  if (!input.endpoint) {
    return {
      label: "Setup in Progress",
      next: "Our team is assigning your system number for missed-call forwarding.",
      progress: 55
    };
  }
  if (input.endpoint.status !== "active") {
    return {
      label: "Connection Pending",
      next: "Your assigned number is ready, but our team still needs to finish endpoint setup.",
      progress: 65
    };
  }
  if (input.testActivityCount === 0) {
    return {
      label: "Test Call Pending",
      next: "Forward missed calls to your assigned number, then place a test call so we can verify capture.",
      progress: 78
    };
  }
  return {
    label: "Ready for Review",
    next: "Your essentials and connection activity are ready for our team to review for activation.",
    progress: 90
  };
}

function ChecklistRow({
  label,
  detail,
  done,
  owner = "Customer"
}: {
  label: string;
  detail: string;
  done: boolean;
  owner?: string;
}) {
  return (
    <div className={`flex items-start gap-3 rounded-lg border p-4 ${done ? "border-emerald-200 bg-emerald-50/70" : "border-[#d7cbbb] bg-white/65"}`}>
      {done ? (
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
      ) : (
        <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-[#b58d45]" aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-semibold ${done ? "text-emerald-800" : "text-[#100f0d]"}`}>{label}</p>
        <p className="mt-1 text-xs leading-5 text-[#6b6257]">{detail}</p>
      </div>
      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${done ? "bg-emerald-100 text-emerald-800" : "bg-[#eadfce] text-[#9b7435]"}`}>
        {done ? "Done" : owner}
      </span>
    </div>
  );
}

function ActivationWorkflowStep({
  number,
  title,
  detail,
  state,
  defaultOpen = false,
  children
}: {
  number: string;
  title: string;
  detail: string;
  state: "ready" | "active" | "waiting";
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const stateCopy = {
    ready: "Ready",
    active: "In progress",
    waiting: "Pending"
  }[state];

  return (
    <details className="group overflow-hidden rounded-xl border border-[#c7a15d]/25 bg-[#0b0a08] text-[#f4efe7] shadow-[0_18px_60px_rgba(16,15,13,0.12)]" open={defaultOpen}>
      <summary className="flex cursor-pointer list-none items-start gap-3 px-5 py-4">
        <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#d8b46f]/50 bg-[#d8b46f]/12 font-mono text-xs font-bold text-[#d8b46f]">
          {number}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-serif text-xl font-semibold text-white">{title}</span>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] ${
              state === "ready"
                ? "border-emerald-300/40 bg-emerald-300/10 text-emerald-200"
                : state === "active"
                  ? "border-[#d8b46f]/45 bg-[#d8b46f]/12 text-[#f4d9a3]"
                  : "border-white/10 bg-white/[0.045] text-[#9f968a]"
            }`}>
              {stateCopy}
            </span>
          </span>
          <span className="mt-1 block text-sm leading-6 text-[#9f968a]">{detail}</span>
        </span>
        <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-[#7d7469] transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="border-t border-white/10 bg-[#f8f2e8] p-4 text-[#100f0d]">
        {children}
      </div>
    </details>
  );
}

function PaymentNotice({ accessLevel }: { accessLevel: string }) {
  if (accessLevel === "pending_activation") {
    return (
      <Card className="border-amber-200 bg-amber-50">
        <CardContent className="flex flex-col gap-3 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">Subscription activation pending</p>
            <p className="mt-1 text-amber-800">
              Payment is confirmed. Our team is finishing the account setup before Standard goes live.
            </p>
          </div>
          <Button asChild variant="outline" className="border-amber-300 bg-white text-amber-900 hover:bg-amber-100">
            <Link href="/billing">View billing</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (accessLevel === "pending_payment" || accessLevel === "no_subscription") {
    return (
      <Card className="border-amber-200 bg-amber-50">
        <CardContent className="flex flex-col gap-3 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">Payment needed to unlock setup</p>
            <p className="mt-1 text-amber-800">
              Complete billing first, then return here to finish Standard activation.
            </p>
          </div>
          <Button asChild variant="outline" className="border-amber-300 bg-white text-amber-900 hover:bg-amber-100">
            <Link href="/billing">Go to billing</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return null;
}

async function getEndpointData(locationId: string) {
  const supabase = await createClient();
  const [{ data: location, error: locationError }, { data: endpoints, error: endpointError }] = await Promise.all([
    supabase.from("locations").select("timezone").eq("id", locationId).maybeSingle(),
    supabase
      .from("communication_endpoints")
      .select("id,status,normalized_address,provider_key")
      .eq("location_id", locationId)
      .order("status", { ascending: true })
      .limit(5)
  ]);
  if (locationError) throw locationError;
  if (endpointError) throw endpointError;

  const endpoint = (endpoints ?? []).find((item) => item.status === "active") ?? endpoints?.[0] ?? null;
  const testActivity = endpoint
    ? await supabase
        .from("conversations")
        .select("id", { count: "exact", head: true })
        .eq("location_id", locationId)
        .eq("communication_endpoint_id", endpoint.id)
    : { count: 0, error: null };
  if (testActivity.error) throw testActivity.error;

  return {
    timezone: location?.timezone ?? null,
    endpoint: endpoint as EndpointSummary | null,
    testActivityCount: testActivity.count ?? 0
  };
}

export default async function ActivationPage() {
  const { current } = await getCurrentWorkspace();
  const [access, profileView, endpointData] = await Promise.all([
    getCustomerAccess(current.organizationId),
    getCurrentProfileView(),
    getEndpointData(current.locationId)
  ]);
  const { profile, revision, activation, editable } = profileView;
  const paymentNotice = <PaymentNotice accessLevel={access.level} />;

  if (!profile || !revision) {
    return (
      <>
        <PortalPageHeader
          title="Standard Activation"
          description="Start with the essentials. We handle the system setup after payment."
        />
        <div className="page-shell-body">
          {paymentNotice}
          <StandardJourneyNav active="activation" />
          <Card className="overflow-hidden">
            <div className="border-b border-[#c7a15d]/20 bg-[#0b0a08] px-6 py-7 text-[#f4efe7]">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#c7a15d]">Plan: Standard</p>
              <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight">Complete the essentials first.</h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-[#cfc6b8]">
                Payment unlocks setup. Activation unlocks full operation. You only need to give us the basics and connect missed-call forwarding.
              </p>
            </div>
            <CardHeader>
              <CardTitle>Create your Standard setup</CardTitle>
              <CardDescription>
                Start with the business name. Then you&apos;ll complete the short activation checklist.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {editable ? (
                <CreateProfileForm defaultBusinessName={current.locationName} />
              ) : (
                <p className="text-sm text-muted-foreground">An owner, admin, or manager must start this setup.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </>
    );
  }

  const essentials = essentialItems(revision, endpointData.timezone);
  const essentialsComplete = essentials.every((item) => item.done);
  const improvements = improvementItems(revision);
  const improvementCompleteCount = improvements.filter((item) => item.done).length;
  const status = activationStatus({
    accessLevel: access.level,
    activationStatus: activation?.status,
    essentialsComplete,
    endpoint: endpointData.endpoint,
    testActivityCount: endpointData.testActivityCount
  });
  const canEditEssentials = editable && revision.status === "draft";

  return (
    <>
      <PortalPageHeader
        title="Standard Activation"
        description="Complete the essentials, connect missed-call forwarding, place a test call, and our team activates your system."
      />

      <div className="page-shell-body">
        {paymentNotice}
        <StandardJourneyNav active="activation" />
        <section className="relative overflow-hidden rounded-xl border border-[#c7a15d]/25 bg-[#0b0a08] px-6 py-7 text-[#f4efe7] shadow-2xl shadow-black/15">
          <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[#d8b46f]/10" aria-hidden />
          <div className="relative z-10 grid gap-6 lg:grid-cols-[1fr_0.72fr] lg:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">Plan: Standard</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <h2 className="font-serif text-4xl font-semibold leading-tight">Activation status</h2>
                <StatusBadge value={status.label} />
              </div>
              <p className="mt-4 max-w-2xl text-sm leading-6 text-[#cfc6b8]">{status.next}</p>
              <p className="mt-3 max-w-2xl text-xs leading-5 text-[#9f968a]">
                Your Standard subscription and setup fee cover activation, infrastructure, monitoring, support, and the core missed-call capture system.
              </p>
            </div>
            <div>
              <div className="flex items-center justify-between text-xs text-[#cfc6b8]">
                <span>Setup progress</span>
                <span>{status.progress}%</span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-white/10">
                <div className="h-2 rounded-full bg-[#d8b46f]" style={{ width: `${status.progress}%` }} />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-md border border-white/10 bg-white/[0.04] p-3">
                  <p className="font-semibold text-white">{essentials.filter((item) => item.done).length}/{essentials.length}</p>
                  <p className="mt-1 text-[#8f8578]">Essentials</p>
                </div>
                <div className="rounded-md border border-white/10 bg-white/[0.04] p-3">
                  <p className="font-semibold text-white">{endpointData.endpoint ? "Ready" : "Pending"}</p>
                  <p className="mt-1 text-[#8f8578]">Number</p>
                </div>
                <div className="rounded-md border border-white/10 bg-white/[0.04] p-3">
                  <p className="font-semibold text-white">{endpointData.testActivityCount > 0 ? "Seen" : "Needed"}</p>
                  <p className="mt-1 text-[#8f8578]">Test call</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <ActivationWorkflowStep
            number="01"
            title="Standard essentials"
            detail="Business identity, alert contact, handoff instructions, and required confirmations."
            state={essentialsComplete ? "ready" : "active"}
            defaultOpen={!essentialsComplete}
          >
            <div className="grid gap-4 xl:grid-cols-[0.85fr_1.15fr]">
              <div className="space-y-3">
                {essentials.map((item) => (
                  <ChecklistRow key={item.label} {...item} />
                ))}
              </div>
              {canEditEssentials ? (
                <div className="rounded-xl border border-[#d7cbbb] bg-[#f6f0e6] p-4">
                  <StandardEssentialsForm revision={revision} />
                </div>
              ) : (
                <div className="rounded-lg border border-[#d7cbbb] bg-[#f8f2e8] p-4 text-sm text-[#6b6257]">
                  This setup has been submitted for review. Create a new draft from your Business AI Profile if you need to change essentials.
                </div>
              )}
            </div>
          </ActivationWorkflowStep>

          <ActivationWorkflowStep
            number="02"
            title="Missed-call forwarding"
            detail="Route unanswered business calls into the CapriLinks Standard system."
            state={endpointData.testActivityCount > 0 ? "ready" : endpointData.endpoint ? "active" : "waiting"}
            defaultOpen={essentialsComplete && endpointData.testActivityCount === 0}
          >
            <div className="grid gap-4 xl:grid-cols-[0.85fr_1.15fr]">
              <div className="rounded-xl border border-[#d7cbbb] bg-[#f8f2e8] p-4">
                <div className="flex items-start gap-3">
                  <PhoneForwarded className="mt-1 h-5 w-5 text-[#b58d45]" aria-hidden />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9b7435]">Assigned system number</p>
                    {endpointData.endpoint ? (
                      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="font-mono text-2xl font-semibold tracking-normal text-[#100f0d]">
                          {endpointData.endpoint.normalized_address}
                        </p>
                        <Button asChild variant="outline" size="sm">
                          <a href={`tel:${endpointData.endpoint.normalized_address}`}>
                            <Copy className="h-4 w-4" aria-hidden />
                            Use number
                          </a>
                        </Button>
                      </div>
                    ) : (
                      <p className="mt-3 text-sm leading-6 text-[#6b6257]">
                        Your assigned number will appear here after our team provisions it.
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
                  <div className="flex gap-3">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden />
                    <p className="text-xs leading-5 text-amber-800">
                      Do not use a universal star-code unless your carrier or phone system confirms it. Forwarding instructions vary by provider.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {[
                  {
                    label: "Copy your assigned system number",
                    detail: "This is the number your missed calls should forward to.",
                    done: Boolean(endpointData.endpoint),
                    owner: "Our team"
                  },
                  {
                    label: "Enable missed-call forwarding",
                    detail: "Use your phone system or carrier settings. Forwarding methods vary, so use the verified instructions from your provider.",
                    done: endpointData.endpoint?.status === "active",
                    owner: "Customer"
                  },
                  {
                    label: "Place a test call",
                    detail: "Call your business line, let it go unanswered, and confirm the missed call routes to the assigned number.",
                    done: endpointData.testActivityCount > 0,
                    owner: "Customer"
                  },
                  {
                    label: "Activation review",
                    detail: "Our team confirms essentials, forwarding, alert delivery, and compliance before activating Standard.",
                    done: activation?.status === "live",
                    owner: "Our team"
                  }
                ].map((item) => (
                  <ChecklistRow key={item.label} {...item} />
                ))}
              </div>
            </div>
          </ActivationWorkflowStep>

          <ActivationWorkflowStep
            number="03"
            title="Team verification"
            detail="The final checks our team uses before Standard is marked live."
            state={activation?.status === "live" ? "ready" : essentialsComplete && endpointData.testActivityCount > 0 ? "active" : "waiting"}
            defaultOpen={essentialsComplete && endpointData.testActivityCount > 0 && activation?.status !== "live"}
          >
            <div className="grid gap-3 md:grid-cols-2">
              {[
                ["Payment confirmed", access.level !== "pending_payment" && access.level !== "no_subscription"],
                ["Required essentials completed", essentialsComplete],
                ["Missed-call forwarding connected", endpointData.endpoint?.status === "active"],
                ["Test call activity received", endpointData.testActivityCount > 0],
                ["Alert contact ready", essentials[1]?.done ?? false],
                ["Compliance accepted", hasRule(revision, "compliance responsibility")]
              ].map(([label, done]) => (
                <ChecklistRow key={String(label)} label={String(label)} detail={done ? "Ready for activation review." : "Pending before activation."} done={Boolean(done)} owner="Review" />
              ))}
            </div>
          </ActivationWorkflowStep>

          <ActivationWorkflowStep
            number="04"
            title="AI profile improvements"
            detail="Optional signals that improve replies, missed-text handling, routing, and lead context."
            state={improvementCompleteCount >= improvements.length ? "ready" : "active"}
            defaultOpen={activation?.status === "live"}
          >
            <div className="grid gap-5 xl:grid-cols-[0.75fr_1.25fr]">
              <div>
                <div className="flex items-center gap-3">
                  <Sparkles className="h-5 w-5 text-[#b58d45]" aria-hidden />
                  <div>
                    <p className="font-semibold text-[#100f0d]">Business AI Profile completion</p>
                    <p className="mt-1 text-sm text-[#6b6257]">{improvementCompleteCount}/{improvements.length} signals complete</p>
                  </div>
                </div>
                <div className="mt-4 h-2 rounded-full bg-[#eadfce]">
                  <div
                    className="h-2 rounded-full bg-[#b58d45]"
                    style={{ width: `${Math.round((improvementCompleteCount / improvements.length) * 100)}%` }}
                  />
                </div>
                <p className="mt-4 text-sm leading-6 text-[#6b6257]">
                  Completing more of your Business AI Profile helps unlock the full Standard experience.
                </p>
                <Button asChild variant="outline" className="mt-4">
                  <Link href="/business-ai-profile">
                    Complete Business AI Profile
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </Button>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {improvements.map((item) => (
                  <div key={item.label} className="flex items-center gap-2 rounded-md border border-[#d7cbbb] bg-white/70 px-3 py-2 text-sm">
                    {item.done ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden />
                    ) : (
                      <Clock3 className="h-4 w-4 text-[#b58d45]" aria-hidden />
                    )}
                    <span className={item.done ? "text-[#100f0d]" : "text-[#6b6257]"}>{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </ActivationWorkflowStep>
        </section>

        {activation?.status === "live" && (
          <Card className="border-emerald-200 bg-emerald-50">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-emerald-700" aria-hidden />
                <CardTitle className="text-emerald-900">Your Standard system is active</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-6 text-emerald-800">
                Complete your Business AI Profile to improve replies, missed-text handling, and lead routing.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
