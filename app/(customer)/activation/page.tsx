import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  PhoneCall,
  PhoneForwarded,
  Sparkles
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { CreateProfileForm } from "@/components/create-profile-form";
import { CopyButton } from "@/components/copy-button";
import { LaunchConfirmationsForm } from "@/components/launch-confirmations-form";
import { PhoneEnvironmentForm } from "@/components/phone-environment-form";
import { PortalPageHeader } from "@/components/portal-page-header";
import { StandardJourneyNav } from "@/components/standard-journey-nav";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCustomerAccess } from "@/lib/access/customer-gate";
import { getActivationCapabilityStatuses } from "@/lib/activation/capability-status.mjs";
import { packageNameFromPlanCode, planSlugFromCode } from "@/lib/package-identity";
import { summarizeVerification } from "@/lib/phone-setup/catalog.mjs";
import { friendlyRevisionStatus, getCurrentProfileView, type ProfileRevisionView } from "@/lib/profile";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspace } from "@/lib/workspace";

type EndpointSummary = {
  id: string;
  status: string;
  normalized_address: string;
  provider_key: string;
  channel: string;
  capabilities: Database["public"]["Tables"]["communication_endpoints"]["Row"]["capabilities"];
};

type PhoneRoutingSetup = Database["public"]["Tables"]["phone_routing_setups"]["Row"];
type PhoneRoutingVerification = Database["public"]["Tables"]["phone_routing_verifications"]["Row"];

function textPresent(value: string | null | undefined) {
  return Boolean(value?.trim());
}

function hasRule(revision: ProfileRevisionView, phrase: string) {
  return revision.communicationRules.some((rule) => rule.toLowerCase().includes(phrase));
}

function profileReadinessFields(revision: ProfileRevisionView, planCode: string | null) {
  const planSlug = planSlugFromCode(planCode);
  const fields = [
    {
      label: "Business identity",
      done: textPresent(revision.businessIdentity.businessName) && textPresent(revision.businessIdentity.phone)
    },
    { label: "Primary goal", done: textPresent(revision.primaryGoal) },
    { label: "Business hours", done: revision.hours.length > 0 },
    { label: "Services offered", done: revision.services.length > 0 },
    { label: "Service area", done: revision.serviceAreas.length > 0 },
    { label: "Team contact", done: revision.staffDirectory.length > 0 },
    { label: "Communication rules", done: revision.communicationRules.length > 0 },
    { label: "Escalation & handoff rules", done: revision.escalationRules.length > 0 }
  ];
  // Pro now includes everything the earlier Pro+ tier did (AI Office Manager,
  // AI Dispatcher), and Enterprise is "everything in Pro" --
  // docs/caprilinks-phase0-reconciliation-2026-07.md §3 -- so both groups of
  // fields below apply to the same non-Standard packages, not a separate
  // deeper tier.
  const includesPro = planSlug === "pro" || planSlug === "enterprise";
  if (includesPro) {
    fields.push(
      { label: "AI Receptionist greeting", done: textPresent(revision.greeting) },
      { label: "Approved questions", done: revision.faqs.length > 0 },
      { label: "Approved policies", done: revision.policies.length > 0 },
      { label: "Qualification rules", done: revision.leadQualificationRules.length > 0 }
    );
  }
  if (includesPro) {
    fields.push(
      { label: "Scoped follow-through rules", done: revision.workflowRules.length > 0 },
      { label: "Scheduling-support rules", done: revision.schedulingRules.length > 0 },
      { label: "CRM-support rules", done: revision.crmRules.length > 0 }
    );
  }
  return fields;
}

function profileReadinessMessage(revision: ProfileRevisionView, allFieldsDone: boolean) {
  if (revision.status === "in_review") {
    return "Your Business AI Profile has been submitted and is being reviewed by our team.";
  }
  if (revision.status === "approved") {
    return "Your Business AI Profile has been approved. Continue with the steps below to finish activation.";
  }
  if (revision.status === "rejected") {
    return revision.rejectionReason
      ? `Your Business AI Profile needs updates before it can be approved: ${revision.rejectionReason}`
      : "Your Business AI Profile needs updates before it can be approved.";
  }
  if (allFieldsDone) {
    return "Your profile looks ready. Submit it for review from the Business AI Profile page to move activation forward.";
  }
  return "Complete the remaining sections on your Business AI Profile so our team can review and approve it.";
}

function launchConfirmationItems(revision: ProfileRevisionView, planCode: string | null) {
  const isStandard = planSlugFromCode(planCode) === "standard";
  return [
    {
      label: isStandard ? "Missed-call route authorized" : "Answering route authorized",
      detail: isStandard
        ? "You've authorized the reviewed route after your team does not answer."
        : "You've authorized the reviewed live-answering or overflow route for this location.",
      done: hasRule(revision, "reviewed phone routing authorized") || hasRule(revision, "missed-call follow-up confirmed")
    },
    {
      label: "Phone number authorization",
      detail: "You've confirmed you own or are authorized to use this business phone number.",
      done: hasRule(revision, "authorized to use the business phone number")
    },
    {
      label: "Compliance responsibility accepted",
      detail: "You've acknowledged responsibility for customer communication consent and compliance.",
      done: hasRule(revision, "compliance responsibility")
    }
  ];
}

function activationStatus(input: {
  accessLevel: string;
  activationRecordStatus?: string | null;
  revisionStatus: ProfileRevisionView["status"];
  profileApproved: boolean;
  phoneRoutingStatus?: string | null;
  phoneDestinationReady: boolean;
  verificationReady: boolean;
}) {
  if (
    input.activationRecordStatus === "live" &&
    input.phoneRoutingStatus === "verified" &&
    input.phoneDestinationReady &&
    input.verificationReady
  ) {
    return {
      label: "Active",
      next: "Your system is active. Keep improving your Business AI Profile to sharpen approved replies and routing.",
      progress: 100
    };
  }
  if (input.activationRecordStatus === "live") {
    return {
      label: "Routing Review Required",
      next: "The activation record is live, but the current phone route no longer has complete verified evidence. Contact CapriLinks support before relying on it.",
      progress: 85
    };
  }
  if (input.accessLevel === "pending_payment" || input.accessLevel === "no_subscription") {
    return {
      label: "Pending Payment",
      next: "Complete payment to unlock setup.",
      progress: 15
    };
  }
  if (!input.profileApproved) {
    if (input.revisionStatus === "in_review") {
      return {
        label: "Profile In Review",
        next: "Your Business AI Profile is being reviewed by our team before setup can continue.",
        progress: 30
      };
    }
    if (input.revisionStatus === "rejected") {
      return {
        label: "Profile Needs Updates",
        next: "Update your Business AI Profile based on our team's feedback, then resubmit for review.",
        progress: 25
      };
    }
    return {
      label: "Profile Incomplete",
      next: "Complete your Business AI Profile and submit it for review so our team can prepare activation.",
      progress: 20
    };
  }
  if (!input.phoneRoutingStatus) {
    return {
      label: "Phone Environment Needed",
      next: "Select the phone environment so CapriLinks can prepare the correct routing path.",
      progress: 45
    };
  }
  if (input.phoneRoutingStatus === "needs_discovery") {
    return {
      label: "Provider Review",
      next: "CapriLinks is reviewing the provider and preparing versioned routing instructions.",
      progress: 55
    };
  }
  if (["instructions_ready", "customer_configuring", "verification_required"].includes(input.phoneRoutingStatus)) {
    return {
      label: "Routing Verification Pending",
      next: "Follow the reviewed instructions, then complete the applicable voice and rollback checks.",
      progress: 70
    };
  }
  if (input.phoneRoutingStatus === "blocked") {
    return {
      label: "Routing Needs Attention",
      next: "A verification check failed. CapriLinks will resolve the route before activation.",
      progress: 65
    };
  }
  if (input.phoneRoutingStatus === "rolled_back") {
    return {
      label: "Routing Rolled Back",
      next: "The prior phone path was restored. A new setup and test are required before activation.",
      progress: 55
    };
  }
  if (input.phoneRoutingStatus !== "verified" || !input.verificationReady) {
    return {
      label: "Verification Pending",
      next: "Phone routing is not complete until the required evidence checks pass.",
      progress: 78
    };
  }
  return {
    label: "Ready for Review",
    next: "Your profile and connection activity are ready for our team to review for activation.",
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

function PaymentNotice({ accessLevel, planLabel }: { accessLevel: string; planLabel: string }) {
  if (accessLevel === "pending_activation") {
    return (
      <Card className="border-amber-200 bg-amber-50">
        <CardContent className="flex flex-col gap-3 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">Subscription activation pending</p>
            <p className="mt-1 text-amber-800">
              Payment is confirmed. Our team is finishing the account setup before {planLabel} goes live.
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
              Complete billing first, then return here to finish {planLabel} activation.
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

async function getActivationConnectionData(locationId: string) {
  const supabase = await createClient();
  const [
    { data: location, error: locationError },
    { data: endpoints, error: endpointError },
    { data: phoneRoutingSetup, error: phoneRoutingError }
  ] = await Promise.all([
    supabase.from("locations").select("timezone").eq("id", locationId).maybeSingle(),
    supabase
      .from("communication_endpoints")
      .select("id,status,normalized_address,provider_key,channel,capabilities")
      .eq("location_id", locationId),
    supabase
      .from("phone_routing_setups")
      .select("*")
      .eq("location_id", locationId)
      .maybeSingle()
  ]);
  if (locationError) throw locationError;
  if (endpointError) throw endpointError;
  if (phoneRoutingError) throw phoneRoutingError;

  const phoneEndpoints = (endpoints ?? []).filter((item) => item.channel === "phone");
  const phoneEndpoint = phoneRoutingSetup?.destination_endpoint_id
    ? phoneEndpoints.find(
        (item) => item.id === phoneRoutingSetup.destination_endpoint_id && item.status === "active"
      ) ?? null
    : null;
  const smsEndpoints = (endpoints ?? []).filter((item) => item.channel === "sms");
  const smsEndpoint = smsEndpoints.find((item) => item.status === "active") ?? smsEndpoints[0] ?? null;
  const verificationResult = phoneRoutingSetup
    ? await supabase
        .from("phone_routing_verifications")
        .select("*")
        .eq("phone_routing_setup_id", phoneRoutingSetup.id)
    : { data: [], error: null };
  if (verificationResult.error) throw verificationResult.error;

  return {
    timezone: location?.timezone ?? null,
    phoneEndpoint: phoneEndpoint as EndpointSummary | null,
    smsEndpoint: smsEndpoint as EndpointSummary | null,
    phoneRoutingSetup: phoneRoutingSetup as PhoneRoutingSetup | null,
    verifications: (verificationResult.data ?? []) as PhoneRoutingVerification[]
  };
}

export default async function ActivationPage() {
  const { current } = await getCurrentWorkspace();
  const [access, profileView, connectionData] = await Promise.all([
    getCustomerAccess(current.organizationId, current.locationId),
    getCurrentProfileView(),
    getActivationConnectionData(current.locationId)
  ]);
  const currentPackageLabel = packageNameFromPlanCode(current.planCode);
  const { profile, revision, activation, editable, completeness } = profileView;
  const paymentNotice = <PaymentNotice accessLevel={access.level} planLabel={currentPackageLabel} />;

  if (!profile || !revision) {
    return (
      <>
        <PortalPageHeader
          title={`${currentPackageLabel} Activation`}
          description="Start with the essentials. We handle the system setup after payment."
        />
        <div className="page-shell-body">
          {paymentNotice}
          <StandardJourneyNav active="activation" />
          <Card className="overflow-hidden">
            <div className="border-b border-[#c7a15d]/20 bg-[#0b0a08] px-6 py-7 text-[#f4efe7]">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#c7a15d]">Plan: {currentPackageLabel}</p>
              <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight">Complete your Business AI Profile first.</h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-[#cfc6b8]">
                Payment unlocks setup. Activation is a launch checklist that tracks your profile, phone connection, test call, and go-live status.
              </p>
            </div>
            <CardHeader>
              <CardTitle>Create your managed setup</CardTitle>
              <CardDescription>
                Start with the business name. Then you&apos;ll build out your Business AI Profile and track launch progress here.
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

  const readiness = profileReadinessFields(revision, current.planCode);
  const readinessAllDone = readiness.every((item) => item.done);
  const profileApproved = Boolean(activation);
  const confirmations = launchConfirmationItems(revision, current.planCode);
  const confirmationsDone = confirmations.every((item) => item.done);
  const verificationSummary = summarizeVerification(connectionData.verifications);
  const phoneDestinationReady = Boolean(connectionData.phoneEndpoint);
  const forwardingConnected = connectionData.phoneRoutingSetup?.status === "verified" && phoneDestinationReady;
  const testCallDone = verificationSummary.ready;
  const capabilityStatuses = getActivationCapabilityStatuses({
    phoneSetupStatus: connectionData.phoneRoutingSetup?.status ?? null,
    phoneDestinationReady,
    verifications: connectionData.verifications,
    smsCapabilities: (connectionData.smsEndpoint?.capabilities as Record<string, unknown> | null) ?? null
  });
  const live = activation?.status === "live";
  const canEditConfirmations = editable && revision.status === "draft";

  const status = activationStatus({
    accessLevel: access.level,
    activationRecordStatus: activation?.status,
    revisionStatus: revision.status,
    profileApproved,
    phoneRoutingStatus: connectionData.phoneRoutingSetup?.status,
    phoneDestinationReady,
    verificationReady: verificationSummary.ready
  });

  return (
    <>
      <PortalPageHeader
        title={`${currentPackageLabel} Activation`}
        description="Your launch checklist: profile readiness, phone connection, a test call, verification, and go-live."
      />

      <div className="page-shell-body">
        {paymentNotice}
        <StandardJourneyNav active="activation" />
        <section className="relative overflow-hidden rounded-xl border border-[#c7a15d]/25 bg-[#0b0a08] px-6 py-7 text-[#f4efe7] shadow-2xl shadow-black/15">
          <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[#d8b46f]/10" aria-hidden />
          <div className="relative z-10 grid gap-6 lg:grid-cols-[1fr_0.72fr] lg:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">Plan: {currentPackageLabel}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <h2 className="font-serif text-4xl font-semibold leading-tight">Activation status</h2>
                <StatusBadge value={status.label} />
              </div>
              <p className="mt-4 max-w-2xl text-sm leading-6 text-[#cfc6b8]">{status.next}</p>
              <p className="mt-3 max-w-2xl text-xs leading-5 text-[#9f968a]">
                Your package covers only its approved capabilities. Managed activation confirms what is configured, tested, and ready for this location.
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
                  <p className="font-semibold text-white">{profileApproved ? "Approved" : friendlyRevisionStatus(revision.status)}</p>
                  <p className="mt-1 text-[#8f8578]">Profile</p>
                </div>
                <div className="rounded-md border border-white/10 bg-white/[0.04] p-3">
                  <p className="font-semibold text-white">{connectionData.phoneEndpoint ? "Provisioned" : "Pending"}</p>
                  <p className="mt-1 text-[#8f8578]">Number</p>
                </div>
                <div className="rounded-md border border-white/10 bg-white/[0.04] p-3">
                  <p className="font-semibold text-white">{testCallDone ? "Verified" : "Needed"}</p>
                  <p className="mt-1 text-[#8f8578]">Test call</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="capability-status-heading" className="rounded-xl border border-[#d7cbbb] bg-[#f8f2e8] p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9b7435]">Capability status</p>
              <h2 id="capability-status-heading" className="mt-2 font-serif text-2xl font-semibold text-[#100f0d]">
                One account, separate readiness states.
              </h2>
            </div>
            <p className="max-w-xl text-xs leading-5 text-[#6b6257]">
              Outbound SMS carrier approval is a dependency for texting only. It does not block verified AI calls, lead capture, or team notifications.
            </p>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["AI calls", capabilityStatuses.aiCalls, "Phone route and voice checks"],
              ["Team notifications", capabilityStatuses.teamNotifications, "Delivery evidence"],
              ["Lead capture", capabilityStatuses.leadCapture, "Structured record evidence"],
              ["Outbound SMS", capabilityStatuses.outboundSms, "Separate A2P/carrier gate"]
            ].map(([label, capability, detail]) => {
              const value = capability as { state: string; label: string };
              return (
                <div key={label as string} className="rounded-lg border border-[#d7cbbb] bg-white/75 p-4">
                  <p className="text-xs font-semibold text-[#100f0d]">{label as string}</p>
                  <p className={`mt-2 text-sm font-semibold ${value.state === "ready" ? "text-emerald-700" : value.state === "action_required" ? "text-red-700" : "text-[#9b7435]"}`}>
                    {value.label}
                  </p>
                  <p className="mt-1 text-[11px] leading-4 text-[#6b6257]">{detail as string}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="space-y-4">
          <ActivationWorkflowStep
            number="01"
            title="Teach Your AI — Business AI Profile"
            detail="Your profile must be complete and approved before we can activate your system."
            state={profileApproved ? "ready" : revision.status === "in_review" ? "waiting" : "active"}
            defaultOpen={!profileApproved}
          >
            <div className="grid gap-5 xl:grid-cols-[0.75fr_1.25fr]">
              <div>
                <div className="flex items-center gap-3">
                  <Sparkles className="h-5 w-5 text-[#b58d45]" aria-hidden />
                  <div>
                    <p className="font-semibold text-[#100f0d]">Business AI Profile</p>
                    <p className="mt-1 text-sm text-[#6b6257]">{friendlyRevisionStatus(revision.status)} &middot; {completeness}% complete</p>
                  </div>
                </div>
                <div className="mt-4 h-2 rounded-full bg-[#eadfce]">
                  <div
                    className="h-2 rounded-full bg-[#b58d45]"
                    style={{ width: `${completeness}%` }}
                  />
                </div>
                <p className="mt-4 text-sm leading-6 text-[#6b6257]">
                  {profileReadinessMessage(revision, readinessAllDone)}
                </p>
                <Button asChild variant="outline" className="mt-4">
                  <Link href="/business-ai-profile">
                    {profileApproved || revision.status === "in_review" ? "View Business AI Profile" : "Complete Business AI Profile"}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </Button>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {readiness.map((item) => (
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

          <ActivationWorkflowStep
            number="02"
            title="Phone environment & routing"
            detail="Keep your existing number public and route the right calls to a hidden CapriLinks destination."
            state={forwardingConnected && confirmationsDone ? "ready" : profileApproved ? "active" : "waiting"}
            defaultOpen={profileApproved && (!forwardingConnected || !confirmationsDone)}
          >
            <div className="space-y-5">
              <div className="grid gap-3 rounded-xl border border-[#b58d45]/35 bg-[#f4ead8] p-4 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9b7435]">1 · Public</p>
                  <p className="mt-1 text-sm font-semibold text-[#100f0d]">Your existing business number</p>
                  <p className="mt-1 text-xs leading-5 text-[#6b6257]">Customers keep calling the number they already know.</p>
                </div>
                <ArrowRight className="hidden h-4 w-4 text-[#9b7435] sm:block" aria-hidden />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9b7435]">2 · Routing rule</p>
                  <p className="mt-1 text-sm font-semibold text-[#100f0d]">Conditional or no-answer path</p>
                  <p className="mt-1 text-xs leading-5 text-[#6b6257]">Your team gets the first chance to answer where the package requires it.</p>
                </div>
                <ArrowRight className="hidden h-4 w-4 text-[#9b7435] sm:block" aria-hidden />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9b7435]">3 · Hidden</p>
                  <p className="mt-1 text-sm font-semibold text-[#100f0d]">CapriLinks destination</p>
                  <p className="mt-1 text-xs leading-5 text-[#6b6257]">Used for routing and testing, not as the number you advertise.</p>
                </div>
              </div>

              <div className="rounded-xl border border-[#d7cbbb] bg-white/65 p-4">
                <PhoneEnvironmentForm
                  environmentType={connectionData.phoneRoutingSetup?.environment_type}
                  providerSlug={connectionData.phoneRoutingSetup?.provider_slug}
                  providerName={connectionData.phoneRoutingSetup?.provider_name}
                  customerNotes={connectionData.phoneRoutingSetup?.customer_notes}
                  disabled={!editable || live}
                />
                {live ? (
                  <p className="mt-3 text-xs leading-5 text-[#6b6257]">
                    Phone routing is locked after go-live. Contact CapriLinks support to review a carrier or routing change without bypassing launch evidence.
                  </p>
                ) : null}
              </div>

              <div className="grid gap-4 xl:grid-cols-[0.85fr_1.15fr]">
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#d7cbbb] bg-[#f8f2e8] p-4">
                    <div className="flex items-start gap-3">
                      <PhoneForwarded className="mt-1 h-5 w-5 text-[#b58d45]" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9b7435]">Hidden CapriLinks destination</p>
                        {connectionData.phoneEndpoint ? (
                          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <p className="break-all font-mono text-xl font-semibold tracking-normal text-[#100f0d] sm:text-2xl">
                              {connectionData.phoneEndpoint.normalized_address}
                            </p>
                            <CopyButton value={connectionData.phoneEndpoint.normalized_address} />
                          </div>
                        ) : (
                          <p className="mt-3 text-sm leading-6 text-[#6b6257]">
                            CapriLinks will provision the destination after reviewing this location&apos;s package and phone environment.
                          </p>
                        )}
                        {connectionData.phoneRoutingSetup?.instruction_version ? (
                          <p className="mt-3 text-xs leading-5 text-[#6b6257]">
                            Instruction version: <span className="font-semibold text-[#100f0d]">{connectionData.phoneRoutingSetup.instruction_version}</span>
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
                      <div className="flex gap-3">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden />
                        <p className="text-xs leading-5 text-amber-800">
                          Do not use a universal star code. Carrier features, portal labels, and PBX rules vary; use the version reviewed for this exact setup and keep the rollback path available.
                        </p>
                      </div>
                    </div>
                  </div>

                  {canEditConfirmations ? (
                    <LaunchConfirmationsForm revision={revision} planCode={current.planCode} />
                  ) : (
                    <div className="space-y-2">
                      {confirmations.map((item) => (
                        <ChecklistRow key={item.label} {...item} owner="Customer" />
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <ChecklistRow
                    label="Phone environment selected"
                    detail="Customer identifies the line or phone-system environment and provider where known."
                    done={Boolean(connectionData.phoneRoutingSetup)}
                    owner="Customer"
                  />
                  <ChecklistRow
                    label="Destination and instructions prepared"
                    detail="CapriLinks provisions the hidden destination and versions the provider-specific instruction snapshot."
                    done={Boolean(connectionData.phoneEndpoint && connectionData.phoneRoutingSetup?.instruction_version)}
                    owner="CapriLinks"
                  />
                  <ChecklistRow
                    label="Routing evidence verified"
                    detail="CapriLinks records the applicable call, caller-ID, voicemail, notification, lead, disclosure, and rollback results."
                    done={forwardingConnected && testCallDone}
                    owner="Shared"
                  />
                </div>
              </div>
            </div>
          </ActivationWorkflowStep>

          <ActivationWorkflowStep
            number="03"
            title="Voice test & evidence"
            detail="Run the applicable call scenarios and record real evidence before activation."
            state={testCallDone ? "ready" : connectionData.phoneRoutingSetup?.instruction_version ? "active" : "waiting"}
            defaultOpen={Boolean(connectionData.phoneRoutingSetup?.instruction_version && !testCallDone)}
          >
            <div className="grid gap-3 md:grid-cols-2">
              <ChecklistRow
                label="Place the no-answer test call"
                detail="Call the public business line, let the configured path trigger, and assess the actual caller experience."
                done={testCallDone}
                owner="Customer"
              />
              <ChecklistRow
                label="Required evidence recorded"
                detail="CapriLinks verifies no answer, caller ID, voicemail, notification, lead creation, and rollback; busy and unreachable are tested when applicable."
                done={testCallDone}
                owner="CapriLinks"
              />
            </div>
          </ActivationWorkflowStep>

          <ActivationWorkflowStep
            number="04"
            title="Internal verification"
            detail={`The final evidence checks CapriLinks uses before ${currentPackageLabel} is marked live.`}
            state={live ? "ready" : profileApproved && forwardingConnected && testCallDone ? "active" : "waiting"}
            defaultOpen={profileApproved && forwardingConnected && testCallDone && !live}
          >
            <div className="grid gap-3 md:grid-cols-2">
              {[
                ["Payment confirmed", access.level !== "pending_payment" && access.level !== "no_subscription"],
                ["Business AI Profile approved", profileApproved],
                ["Phone routing verified", forwardingConnected],
                ["Required test evidence passed", testCallDone],
                ["Launch confirmations accepted", confirmationsDone]
              ].map(([label, done]) => (
                <ChecklistRow key={String(label)} label={String(label)} detail={done ? "Ready for activation review." : "Pending before activation."} done={Boolean(done)} owner="Review" />
              ))}
            </div>
          </ActivationWorkflowStep>

          <ActivationWorkflowStep
            number="05"
            title="Go-live status"
            detail={live ? `Your ${currentPackageLabel} system is active.` : "What's left before your system goes live."}
            state={live ? "ready" : "waiting"}
            defaultOpen={live}
          >
            {live ? (
              <div className="flex items-start gap-3">
                <ClipboardCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
                <div>
                  <p className="font-semibold text-[#100f0d]">Your {currentPackageLabel} system is active.</p>
                  <p className="mt-1 text-sm leading-6 text-[#6b6257]">
                    Keep teaching your Business AI Profile to sharpen approved replies, intake, and routing.
                  </p>
                  <Button asChild variant="outline" className="mt-3">
                    <Link href="/business-ai-profile">
                      Improve Business AI Profile
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {[
                  ["Business AI Profile approved", profileApproved],
                  ["Phone routing verified", forwardingConnected],
                  ["Required voice evidence completed", testCallDone]
                ]
                  .filter(([, done]) => !done)
                  .map(([label]) => (
                    <div key={String(label)} className="flex items-center gap-2 text-sm text-[#6b6257]">
                      <PhoneCall className="h-4 w-4 shrink-0 text-[#b58d45]" aria-hidden />
                      Waiting on: {label}
                    </div>
                  ))}
                {profileApproved && forwardingConnected && testCallDone && (
                  <p className="text-sm leading-6 text-[#6b6257]">
                    Everything is ready. Our team will complete final review and activate your system.
                  </p>
                )}
              </div>
            )}
          </ActivationWorkflowStep>
        </section>
      </div>
    </>
  );
}
