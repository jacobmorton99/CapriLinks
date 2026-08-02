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
import {
  CustomerActivationApprovalPanel,
  CustomerActivationConfigurationReview
} from "@/components/customer-activation-configuration-review";
import { LaunchConfirmationsForm } from "@/components/launch-confirmations-form";
import { PhoneEnvironmentForm } from "@/components/phone-environment-form";
import { PortalPageHeader } from "@/components/portal-page-header";
import { StandardJourneyNav } from "@/components/standard-journey-nav";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCustomerAccess } from "@/lib/access/customer-gate";
import { parseCustomerActivationApprovalContext } from "@/lib/activation/customer-approval";
import { getActivationCapabilityStatuses } from "@/lib/activation/capability-status.mjs";
import { isRetiredLegacyPlanCode, packageNameFromPlanCode, planSlugFromCode } from "@/lib/package-identity";
import { summarizeVerification } from "@/lib/phone-setup/catalog.mjs";
import {
  friendlyRevisionStatus,
  getCurrentProfileView,
  mapRevision,
  type ProfileRevisionView
} from "@/lib/profile";
import { calculateProfileCompleteness } from "@/lib/profile-schema";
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
type ActivationTargetSubscription = Pick<
  Database["public"]["Tables"]["subscriptions"]["Row"],
  "id" | "status" | "grace_period_ends_at" | "updated_at" | "entitlements"
>;
type ActivationSetupService = Pick<
  Database["public"]["Tables"]["activated_services"]["Row"],
  | "business_ai_profile_id"
  | "profile_revision_id"
  | "service_type"
  | "status"
  | "subscription_id"
>;

const REQUIRED_VERIFICATION_SCENARIOS = [
  "no_answer",
  "caller_id",
  "voicemail_conflict",
  "team_notification",
  "lead_creation",
  "rollback"
] as const;

function textPresent(value: string | null | undefined) {
  return Boolean(value?.trim());
}

function hasRule(revision: ProfileRevisionView, phrase: string) {
  return revision.communicationRules.some((rule) => rule.toLowerCase().includes(phrase));
}

function profileReadinessFields(revision: ProfileRevisionView, planCode: string | null) {
  const planSlug = planSlugFromCode(planCode);
  // Must mirror components/profile-editor.tsx and app/actions/profile.ts
  // exactly. Pro now includes everything the earlier Pro+ tier did (AI Office
  // Manager, AI Dispatcher) and Enterprise is "everything in Pro"
  // (docs/caprilinks-phase0-reconciliation-2026-07.md §3), so both extra field
  // groups unlock together for any non-Standard package. If this drifts, the
  // page shows readiness fields the server then discards. A retired-legacy
  // plan code must not inherit the elevated Standard (§9b item 3).
  const isRetiredLegacy = isRetiredLegacyPlanCode(planCode);
  const includesPro = !isRetiredLegacy && (planSlug === "pro" || planSlug === "enterprise");
  const includesProPlus = includesPro;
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
  if (includesPro) {
    fields.push(
      { label: "AI Receptionist greeting", done: textPresent(revision.greeting) },
      { label: "Approved questions", done: revision.faqs.length > 0 },
      { label: "Approved policies", done: revision.policies.length > 0 },
      { label: "Qualification rules", done: revision.leadQualificationRules.length > 0 }
    );
  }
  if (includesProPlus) {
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
  // Real live-answering runtime today is keyed to the ai_front_desk entitlement,
  // which now maps to "standard" (reconciliation doc §2) — only a retired-legacy
  // (communication_hub) plan code is genuinely missed-call-only. See §9b item 3.
  const isMissedCallOnly = isRetiredLegacyPlanCode(planCode);
  return [
    {
      label: isMissedCallOnly ? "Missed-call route authorized" : "Answering route authorized",
      detail: isMissedCallOnly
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
  customerApproved: boolean;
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
  if (!input.customerApproved) {
    return {
      label: "Customer Approval Needed",
      next: "Review the exact configuration and verification evidence, then authorize activation for this location.",
      progress: 92
    };
  }
  return {
    label: "Approved for Activation",
    next: "Customer approval is recorded. CapriLinks can complete the final go-live transaction.",
    progress: 97
  };
}

function hasEvidence(value: Database["public"]["Tables"]["phone_routing_verifications"]["Row"]["evidence"]) {
  if (value === null || value === undefined) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
}

function hasFreshVerificationEvidence(
  verifications: PhoneRoutingVerification[],
  freshnessBoundary: string | null
) {
  if (!freshnessBoundary) return false;
  const boundaryTime = new Date(freshnessBoundary).getTime();
  if (!Number.isFinite(boundaryTime)) return false;
  if (verifications.some((item) => item.status === "failed")) return false;

  return REQUIRED_VERIFICATION_SCENARIOS.every((scenario) =>
    verifications.some((item) => {
      if (item.scenario !== scenario || !item.verified_at) return false;
      const verifiedTime = new Date(item.verified_at).getTime();
      if (!Number.isFinite(verifiedTime) || verifiedTime < boundaryTime) return false;
      if (item.status === "passed") return hasEvidence(item.evidence);
      return (
        scenario === "voicemail_conflict" &&
        item.status === "not_applicable" &&
        Boolean(item.notes?.trim())
      );
    })
  );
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
        <p className={`text-sm font-semibold ${done ? "text-emerald-800" : "text-[#2f2a24]"}`}>{label}</p>
        <p className="mt-1 text-xs leading-5 text-[#6b6257]">{detail}</p>
      </div>
      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${done ? "bg-emerald-100 text-emerald-800" : "bg-[#eadfce] text-[#c7a15d]"}`}>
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
      <div className="border-t border-white/10 bg-[#f8f2e8] p-4 text-[#2f2a24]">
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

async function getActivationTargetRevision(revisionId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("business_ai_profile_revisions")
    .select("*")
    .eq("id", revisionId)
    .maybeSingle();
  if (error) throw error;
  return data
    ? {
        revision: mapRevision(data as unknown as Record<string, unknown>),
        approvedAt: data.approved_at
      }
    : null;
}

async function getActivationReadinessData(
  locationId: string,
  targetSubscriptionId: string | null
) {
  if (!targetSubscriptionId) {
    return {
      subscription: null as ActivationTargetSubscription | null,
      services: [] as ActivationSetupService[]
    };
  }
  const supabase = await createClient();
  const [subscriptionResult, servicesResult] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("id,status,grace_period_ends_at,updated_at,entitlements")
      .eq("id", targetSubscriptionId)
      .maybeSingle(),
    supabase
      .from("activated_services")
      .select(
        "business_ai_profile_id,profile_revision_id,service_type,status,subscription_id"
      )
      .eq("location_id", locationId)
  ]);
  if (subscriptionResult.error) throw subscriptionResult.error;
  if (servicesResult.error) throw servicesResult.error;
  return {
    subscription:
      (subscriptionResult.data as ActivationTargetSubscription | null) ?? null,
    services: (servicesResult.data ?? []) as ActivationSetupService[]
  };
}

async function getCustomerApprovalContext(activationId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "get_customer_activation_approval_context",
    { target_activation_id: activationId }
  );
  if (error) {
    return { context: null, error: error.message };
  }
  return {
    context: parseCustomerActivationApprovalContext(data),
    error: null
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
  const { profile, revision, activation, editable } = profileView;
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

  const canLoadApprovalContext = Boolean(
    activation?.id &&
      activation.target_subscription_id &&
      connectionData.phoneRoutingSetup?.id &&
      connectionData.phoneEndpoint
  );
  const [activationTarget, activationReadinessData, approvalResult] =
    await Promise.all([
      activation?.profile_revision_id
        ? getActivationTargetRevision(activation.profile_revision_id)
        : Promise.resolve(null),
      getActivationReadinessData(
        current.locationId,
        activation?.target_subscription_id ?? null
      ),
      canLoadApprovalContext && activation
        ? getCustomerApprovalContext(activation.id)
        : Promise.resolve({ context: null, error: null })
    ]);
  const reviewedRevision = activationTarget?.revision ?? revision;
  const reviewedCompleteness = calculateProfileCompleteness(reviewedRevision);
  const readiness = profileReadinessFields(reviewedRevision, current.planCode);
  const readinessAllDone = readiness.every((item) => item.done);
  const profileApproved = Boolean(
    activation &&
      reviewedRevision.id === activation.profile_revision_id &&
      reviewedRevision.status === "approved"
  );
  const confirmations = launchConfirmationItems(reviewedRevision, current.planCode);
  const confirmationsDone = confirmations.every((item) => item.done);
  const verificationSummary = summarizeVerification(connectionData.verifications);
  const phoneDestinationReady = Boolean(connectionData.phoneEndpoint);
  const phoneSetup = connectionData.phoneRoutingSetup;
  const forwardingConnected = Boolean(
    phoneSetup?.status === "verified" &&
      phoneDestinationReady &&
      phoneSetup.forwarding_method !== "unknown" &&
      phoneSetup.instruction_version?.trim() &&
      phoneSetup.instruction_snapshot &&
      typeof phoneSetup.instruction_snapshot === "object" &&
      Object.keys(phoneSetup.instruction_snapshot).length > 0 &&
      phoneSetup.rollback_instructions?.trim()
  );
  const approvalContext = approvalResult.context;
  const customerApproved = Boolean(approvalContext?.customer_approved);
  const snapshotPlanCode = approvalContext?.configuration.target_subscription?.plan_code;
  const activationPlanSlug =
    planSlugFromCode(
      typeof snapshotPlanCode === "string" ? snapshotPlanCode : current.planCode
    ) ?? "standard";
  const subscription = activationReadinessData.subscription;
  const subscriptionEligible = Boolean(
    subscription &&
      ["trialing", "active", "past_due"].includes(subscription.status) &&
      (subscription.status !== "past_due" ||
        (subscription.grace_period_ends_at &&
          new Date(subscription.grace_period_ends_at).getTime() > Date.now()))
  );
  const approvedAt = activationTarget?.approvedAt ?? null;
  const freshnessBoundary =
    approvedAt && subscription?.updated_at
      ? new Date(
          Math.max(
            new Date(approvedAt).getTime(),
            new Date(subscription.updated_at).getTime()
          )
        ).toISOString()
      : null;
  const verificationEvidenceReady = hasFreshVerificationEvidence(
    connectionData.verifications,
    freshnessBoundary
  );
  const testCallDone = verificationSummary.ready && verificationEvidenceReady;
  const targetPackage =
    approvalContext?.configuration.billing_plan?.package;
  const targetPackageServiceReady = Boolean(
    typeof targetPackage === "string" &&
      activation &&
      activationReadinessData.services.some(
        (service) =>
          service.business_ai_profile_id === profile.id &&
          service.service_type === targetPackage &&
          (service.status === "setup" || service.status === "active") &&
          (service.status === "active" ||
            (service.profile_revision_id === activation.profile_revision_id &&
              service.subscription_id === activation.target_subscription_id))
      )
  );
  const internalVerificationReady =
    subscriptionEligible &&
    profileApproved &&
    targetPackageServiceReady &&
    forwardingConnected &&
    testCallDone &&
    confirmationsDone;
  const rawCapabilityStatuses = getActivationCapabilityStatuses({
    phoneSetupStatus: connectionData.phoneRoutingSetup?.status ?? null,
    phoneDestinationReady,
    verifications: connectionData.verifications,
    smsCapabilities: (connectionData.smsEndpoint?.capabilities as Record<string, unknown> | null) ?? null
  });
  const capabilityStatuses = verificationEvidenceReady
    ? rawCapabilityStatuses
    : {
        ...rawCapabilityStatuses,
        aiCalls:
          rawCapabilityStatuses.aiCalls.state === "ready"
            ? { state: "in_progress", label: "Evidence review needed" }
            : rawCapabilityStatuses.aiCalls,
        teamNotifications: {
          state: "in_progress",
          label: "Evidence review needed"
        },
        leadCapture: {
          state: "in_progress",
          label: "Evidence review needed"
        }
      };
  const live = activation?.status === "live";
  const canEditConfirmations = editable && reviewedRevision.status === "draft";
  const canApproveActivation = current.role === "owner" || current.role === "admin";

  const status = activationStatus({
    accessLevel: access.level,
    activationRecordStatus: activation?.status,
    revisionStatus: reviewedRevision.status,
    profileApproved,
    phoneRoutingStatus: connectionData.phoneRoutingSetup?.status,
    phoneDestinationReady,
    verificationReady: verificationSummary.ready,
    customerApproved
  });

  return (
    <>
      <PortalPageHeader
        title={`${currentPackageLabel} Activation`}
        description="Review and test the exact Worker configuration, approve activation, and track verified go-live."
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
                  <p className="font-semibold text-white">{profileApproved ? "Approved" : friendlyRevisionStatus(reviewedRevision.status)}</p>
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
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c7a15d]">Capability status</p>
              <h2 id="capability-status-heading" className="mt-2 font-serif text-2xl font-semibold text-[#2f2a24]">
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
                  <p className="text-xs font-semibold text-[#2f2a24]">{label as string}</p>
                  <p className={`mt-2 text-sm font-semibold ${value.state === "ready" ? "text-emerald-700" : value.state === "action_required" ? "text-red-700" : "text-[#c7a15d]"}`}>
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
            title="Setup Brief & CapriLinks configuration"
            detail="Complete the Business AI Profile; CapriLinks reviews and pins the exact revision used for this activation."
            state={profileApproved ? "ready" : reviewedRevision.status === "in_review" ? "waiting" : "active"}
            defaultOpen={!profileApproved}
          >
            <div className="grid gap-5 xl:grid-cols-[0.75fr_1.25fr]">
              <div>
                <div className="flex items-center gap-3">
                  <Sparkles className="h-5 w-5 text-[#b58d45]" aria-hidden />
                  <div>
                    <p className="font-semibold text-[#2f2a24]">Business AI Profile</p>
                    <p className="mt-1 text-sm text-[#6b6257]">{friendlyRevisionStatus(reviewedRevision.status)} &middot; {reviewedCompleteness}% complete</p>
                  </div>
                </div>
                <div className="mt-4 h-2 rounded-full bg-[#eadfce]">
                  <div
                    className="h-2 rounded-full bg-[#b58d45]"
                    style={{ width: `${reviewedCompleteness}%` }}
                  />
                </div>
                <p className="mt-4 text-sm leading-6 text-[#6b6257]">
                  {profileReadinessMessage(reviewedRevision, readinessAllDone)}
                </p>
                <Button asChild variant="outline" className="mt-4">
                  <Link href="/business-ai-profile">
                    {profileApproved || reviewedRevision.status === "in_review" ? "View Business AI Profile" : "Complete Business AI Profile"}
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
                    <span className={item.done ? "text-[#2f2a24]" : "text-[#6b6257]"}>{item.label}</span>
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
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c7a15d]">1 · Public</p>
                  <p className="mt-1 text-sm font-semibold text-[#2f2a24]">Your existing business number</p>
                  <p className="mt-1 text-xs leading-5 text-[#6b6257]">Customers keep calling the number they already know.</p>
                </div>
                <ArrowRight className="hidden h-4 w-4 text-[#c7a15d] sm:block" aria-hidden />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c7a15d]">2 · Routing rule</p>
                  <p className="mt-1 text-sm font-semibold text-[#2f2a24]">Conditional or no-answer path</p>
                  <p className="mt-1 text-xs leading-5 text-[#6b6257]">Your team gets the first chance to answer where the package requires it.</p>
                </div>
                <ArrowRight className="hidden h-4 w-4 text-[#c7a15d] sm:block" aria-hidden />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c7a15d]">3 · Hidden</p>
                  <p className="mt-1 text-sm font-semibold text-[#2f2a24]">CapriLinks destination</p>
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
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#c7a15d]">Hidden CapriLinks destination</p>
                        {connectionData.phoneEndpoint ? (
                          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <p className="break-all font-mono text-xl font-semibold tracking-normal text-[#2f2a24] sm:text-2xl">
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
                            Instruction version: <span className="font-semibold text-[#2f2a24]">{connectionData.phoneRoutingSetup.instruction_version}</span>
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
                    <LaunchConfirmationsForm revision={reviewedRevision} planCode={current.planCode} />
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
            title="Customer review"
            detail="Review the exact pinned profile, package roster and availability, responses, rules, route, and recorded evidence."
            state={customerApproved ? "ready" : profileApproved ? "active" : "waiting"}
            defaultOpen={profileApproved && !customerApproved}
          >
            <CustomerActivationConfigurationReview
              revision={reviewedRevision}
              planSlug={activationPlanSlug}
              context={approvalContext}
            />
          </ActivationWorkflowStep>

          <ActivationWorkflowStep
            number="04"
            title="Testing"
            detail="Run the applicable customer call, supported message, and realistic request scenarios with CapriLinks before approval."
            state={testCallDone ? "ready" : connectionData.phoneRoutingSetup?.instruction_version ? "active" : "waiting"}
            defaultOpen={Boolean(connectionData.phoneRoutingSetup?.instruction_version && !testCallDone)}
          >
            <div className="space-y-4">
              <p className="rounded-lg border border-[#d7cbbb] bg-white/75 p-4 text-sm leading-6 text-[#6b6257]">
                Pre-live testing is coordinated during managed activation.
                CapriLinks records the resulting evidence here; a standalone
                customer simulator is not enabled for activation-pending
                accounts.
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                <ChecklistRow
                  label="Place the no-answer test call"
                  detail="Call the public business line, let the configured path trigger, and assess the actual caller experience."
                  done={testCallDone}
                  owner="Customer"
                />
                <ChecklistRow
                  label="Run realistic request scenarios"
                  detail="Use representative customer requests to review intake, escalation, notifications, lead creation, and rollback behavior."
                  done={testCallDone}
                  owner="Shared"
                />
                <ChecklistRow
                  label="Test supported messages when included"
                  detail="Messaging has a separate endpoint, consent, and carrier-readiness gate; it does not block a verified voice launch when it is not included."
                  done={capabilityStatuses.outboundSms.state === "ready"}
                  owner="If included"
                />
                <ChecklistRow
                  label="Required fresh evidence recorded"
                  detail="CapriLinks requires evidence newer than both the approved profile and target subscription update for no answer, caller ID, voicemail, notification, lead creation, and rollback."
                  done={verificationEvidenceReady}
                  owner="CapriLinks"
                />
              </div>
            </div>
          </ActivationWorkflowStep>

          <ActivationWorkflowStep
            number="05"
            title="Internal verification"
            detail={`The exact readiness checks CapriLinks repeats before ${currentPackageLabel} can be approved and marked live.`}
            state={live || internalVerificationReady ? "ready" : profileApproved ? "active" : "waiting"}
            defaultOpen={profileApproved && !internalVerificationReady}
          >
            <div className="space-y-4">
              <p className="rounded-lg border border-[#d7cbbb] bg-white/75 p-4 text-xs leading-5 text-[#6b6257]">
                These indicators explain the current page state. The approval
                RPC and final go-live transaction independently revalidate the
                exact tenant, subscription, service setup, route, endpoint,
                evidence freshness, consent confirmations, and configuration
                fingerprint.
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                {[
                  ["Target subscription service-eligible", subscriptionEligible],
                  ["Business AI Profile approved", profileApproved],
                  ["Target package setup prepared", targetPackageServiceReady],
                  ["Phone routing configuration verified", forwardingConnected],
                  ["Required fresh test evidence passed", verificationEvidenceReady],
                  ["Authorization and compliance confirmations accepted", confirmationsDone]
                ].map(([label, done]) => (
                  <ChecklistRow
                    key={String(label)}
                    label={String(label)}
                    detail={done ? "Recorded for activation review." : "Pending before customer approval."}
                    done={Boolean(done)}
                    owner="Review"
                  />
                ))}
              </div>
            </div>
          </ActivationWorkflowStep>

          <ActivationWorkflowStep
            number="06"
            title="Customer approval"
            detail="An owner or admin reviews the exact fingerprinted configuration and authorizes activation."
            state={customerApproved ? "ready" : internalVerificationReady ? "active" : "waiting"}
            defaultOpen={internalVerificationReady && !customerApproved}
          >
            <CustomerActivationApprovalPanel
              context={approvalContext}
              canApprove={canApproveActivation}
              ready={internalVerificationReady}
            />
          </ActivationWorkflowStep>

          <ActivationWorkflowStep
            number="07"
            title="Go live"
            detail={live ? `Your ${currentPackageLabel} system is active.` : "The portal unlocks after the approved configuration completes the final go-live transaction."}
            state={live ? "ready" : customerApproved ? "active" : "waiting"}
            defaultOpen={live || customerApproved}
          >
            {live ? (
              <div className="flex items-start gap-3">
                <ClipboardCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
                <div>
                  <p className="font-semibold text-[#2f2a24]">Your {currentPackageLabel} system is active.</p>
                  <p className="mt-1 text-sm leading-6 text-[#6b6257]">
                    The customer portal is available for active Workers,
                    conversations, leads, tasks, notifications, usage, billing,
                    and items needing attention.
                  </p>
                  <Button asChild variant="outline" className="mt-3">
                    <Link href="/dashboard">
                      Open Customer Portal
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {[
                  ["Target subscription service-eligible", subscriptionEligible],
                  ["Business AI Profile approved", profileApproved],
                  ["Target package setup prepared", targetPackageServiceReady],
                  ["Phone routing verified", forwardingConnected],
                  ["Required fresh evidence completed", verificationEvidenceReady],
                  ["Launch confirmations accepted", confirmationsDone],
                  ["Customer activation approval recorded", customerApproved]
                ]
                  .filter(([, done]) => !done)
                  .map(([label]) => (
                    <div key={String(label)} className="flex items-center gap-2 text-sm text-[#6b6257]">
                      <PhoneCall className="h-4 w-4 shrink-0 text-[#b58d45]" aria-hidden />
                      Waiting on: {label}
                    </div>
                  ))}
                {internalVerificationReady && customerApproved ? (
                  <p className="text-sm leading-6 text-[#6b6257]">
                    Customer approval is recorded. CapriLinks can now complete
                    the final database-validated go-live transaction.
                  </p>
                ) : null}
              </div>
            )}
          </ActivationWorkflowStep>
        </section>
      </div>
    </>
  );
}
