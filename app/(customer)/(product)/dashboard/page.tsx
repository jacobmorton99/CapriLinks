import {
  ArrowRight,
  BellDot,
  CalendarCheck,
  CheckCircle2,
  Circle,
  MessageSquareText,
  PhoneForwarded,
  ShieldCheck,
  Sparkles,
  UsersRound
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { PageHeading } from "@/components/page-heading";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatPortalDate, formatPortalDateTime, titleCase } from "@/lib/portal/format";
import { getDashboardData } from "@/lib/portal/dashboard";
import { packageNameFromPlanCode, planSlugFromCode } from "@/lib/package-identity";

function setupReadinessLabel(status: string | null | undefined) {
  if (status === "healthy") return "Ready for service";
  if (status === "needs_review") return "Ready for team review";
  if (status === "action_required") return "Needs setup details";
  return status ? titleCase(status) : "Not started";
}

export default async function DashboardPage() {
  const data = await getDashboardData();
  const currentPackageLabel = packageNameFromPlanCode(data.workspace.planCode);
  const currentPackageSlug = planSlugFromCode(data.workspace.planCode);
  // AI Office Manager and AI Dispatcher (CRM/task/workflow coordination) are
  // now part of Pro itself, not a separate higher tier
  // (docs/caprilinks-phase0-reconciliation-2026-07.md §3); Enterprise includes
  // everything in Pro.
  const includesPro = currentPackageSlug === "pro" || currentPackageSlug === "enterprise";

  const hasProfile     = Boolean(data.profile);
  const activeServices = data.services.filter((s) => s.status === "active");
  const isOperational  = activeServices.length > 0;

  // ─── STATE 1: No profile yet ──────────────────────────────────────────────
  if (!hasProfile) {
    return (
      <div className="page-shell">
        {/* Welcome hero */}
        <div className="relative overflow-hidden rounded-xl border border-[#c7a15d]/25 bg-[#0b0a08] px-6 py-8 text-[#f4efe7] shadow-2xl shadow-black/15">
          <div className="relative z-10">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#c7a15d]">Welcome</p>
            <h2 className="mt-3 font-serif text-4xl font-semibold leading-tight">
              Welcome, {data.workspace.locationName}
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-[#cfc6b8]">
              Start managed activation. Teach the approved business context, identify the phone environment, and complete real voice checks before go-live.
            </p>
            <Button
              asChild
              className="mt-6 bg-[#d8b46f] font-semibold text-[#050505] hover:bg-[#c7a15d]"
            >
              <Link href="/activation">
                Start {currentPackageLabel} activation
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Button>
          </div>
          <div className="absolute inset-y-0 right-0 hidden w-1/3 border-l border-[#c7a15d]/10 bg-[linear-gradient(135deg,rgba(216,180,111,0.14),transparent)] md:block" aria-hidden />
        </div>

        {/* How it works */}
        <Card>
          <CardHeader>
            <CardTitle>How managed activation works</CardTitle>
            <CardDescription>A visible path from business context to verified capabilities.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {/* Step 1: active */}
            <div className="flex items-start gap-4 rounded-xl border border-[#b58d45]/40 bg-[#f8f2e8] p-4">
              <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#c7a15d] text-sm font-bold text-[#050505]">
                1
              </span>
              <div className="flex-1">
                <p className="font-semibold text-[#100f0d]">Complete essentials</p>
                <p className="mt-0.5 text-sm text-[#6b6257]">
                  Add your business basics, alert contact, and missed-call follow-up confirmations.
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-[#eadfce] px-2.5 py-1 text-[11px] font-semibold text-[#9b7435]">
                Start here
              </span>
            </div>

            {/* Steps 2 to 4 */}
            {([
              {
                step: 2,
                label: "Connect the right phone path",
                detail: "Keep your public number and configure the reviewed route for your actual phone environment."
              },
              {
                step: 3,
                label: "We verify and activate",
                detail: "Our team records voice, caller-ID, voicemail, notification, lead, and rollback evidence before go-live."
              },
              {
                step: 4,
                label: `Your ${currentPackageLabel} capabilities go live`,
                detail: "Only the package capabilities that are configured and verified are activated."
              }
            ] as const).map((item) => (
              <div key={item.step} className="flex items-start gap-4 rounded-xl border border-[#e8e0d4] bg-[#faf6f0] p-4">
                <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#ede5d8] text-sm font-semibold text-[#9b8c7a]">
                  {item.step}
                </span>
                <div>
                  <p className="font-medium text-[#4a4038]">{item.label}</p>
                  <p className="mt-0.5 text-sm text-[#7d7469]">{item.detail}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <NotificationsCard count={data.metrics.unreviewedNotifications} />
      </div>
    );
  }

  // ─── STATE 2: Profile exists, service not yet active ──────────────────────
  if (!isOperational) {
    const profileSubmitted  = ["in_review", "approved", "superseded"].includes(data.profile!.status);
    const profileApproved   = Boolean(data.profile!.approved_revision_id);
    const activationPending = data.activation?.status === "activation_pending" || data.activation?.status === "live";
    const serviceLive       = data.activation?.status === "live";
    const routingVerified = data.phoneRouting?.status === "verified" && data.phoneRouting.destinationReady;

    const steps: { label: string; done: boolean; hint: string; waiting: "you" | "team" | "done" }[] = [
      {
        label:   "Business AI Profile essentials saved",
        done:    data.profile!.profile_strength >= 25 || profileSubmitted,
        hint:    "Complete the essentials on Managed Activation.",
        waiting: data.profile!.profile_strength >= 25 || profileSubmitted ? "done" : "you"
      },
      {
        label:   "Phone routing evidence verified",
        done:    routingVerified,
        hint:    "Select the phone environment, follow reviewed instructions, and complete the applicable tests.",
        waiting: routingVerified ? "done" : "you"
      },
      {
        label:   "Activation review by our team",
        done:    profileApproved || activationPending,
        hint:    "We verify payment, essentials, forwarding, alert delivery, and compliance.",
        waiting: profileApproved || activationPending ? "done" : "team"
      },
      {
        label:   `${currentPackageLabel} system is active`,
        done:    serviceLive,
        hint:    "Missed-call capture and lead alerts are running.",
        waiting: serviceLive ? "done" : "team"
      }
    ];

    const completedSteps     = steps.filter((s) => s.done).length;
    const strength            = data.profile!.profile_strength;
    const setupBriefNeedsSubmission = !profileSubmitted;

    return (
      <div className="page-shell">
        <PageHeading
          title={`${currentPackageLabel} Activation`}
          description={`Finish the essentials for ${data.workspace.locationName}. We handle the system setup and activation review.`}
        />

        {/* 2 setup-relevant stat cards */}
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Activation progress
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold">
                {completedSteps}
                <span className="text-lg text-muted-foreground">/{steps.length}</span>
              </p>
              <div className="mt-2 h-1.5 rounded-full bg-muted">
                <div
                  className="h-1.5 rounded-full bg-[#c7a15d] transition-all"
                  style={{ width: `${(completedSteps / steps.length) * 100}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">steps complete</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Setup readiness
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold">
                {strength}
                <span className="text-lg text-muted-foreground">%</span>
              </p>
              <div className="mt-2 h-1.5 rounded-full bg-muted">
                <div
                  className={`h-1.5 rounded-full transition-all ${
                    strength >= 80 ? "bg-emerald-500" : strength >= 50 ? "bg-amber-400" : "bg-red-400"
                  }`}
                  style={{ width: `${strength}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs capitalize text-muted-foreground">
                {setupReadinessLabel(data.profile!.profile_health)}
              </p>
            </CardContent>
          </Card>
        </div>

        <section className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
          {/* Setup checklist — current step highlighted inline */}
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
              <div>
                <CardTitle>Activation Checklist</CardTitle>
                <CardDescription>Your path from essentials to active missed-call capture.</CardDescription>
              </div>
              <StatusBadge value={data.activation?.status?.replaceAll("_", " ") ?? data.profile!.status.replaceAll("_", " ")} />
            </CardHeader>
            <CardContent className="space-y-2">
              {steps.map((step, i) => {
                const isCurrentStep = !step.done && steps.slice(0, i).every((s) => s.done);
                return (
                  <div
                    key={step.label}
                    className={`flex items-start gap-3 rounded-lg border p-3.5 ${
                      step.done
                        ? "border-emerald-200 bg-emerald-50/50"
                        : isCurrentStep && step.waiting === "you"
                        ? "border-[#b58d45]/40 bg-[#f8f2e8]"
                        : ""
                    }`}
                  >
                    {step.done
                      ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                      : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" aria-hidden />}
                    <div className="flex-1">
                      <p className="text-sm font-medium">{step.label}</p>
                      {!step.done && (
                        <p className="mt-0.5 text-xs text-muted-foreground">{step.hint}</p>
                      )}
                      {isCurrentStep && step.waiting === "you" && (
                        <Button asChild size="sm" className="mt-3">
                  <Link href="/activation">
                            {setupBriefNeedsSubmission ? "Continue activation" : "View activation"}
                            <ArrowRight className="h-4 w-4" aria-hidden />
                          </Link>
                        </Button>
                      )}
                    </div>
                    {!step.done && (
                      <Badge
                        variant={step.waiting === "you" ? "default" : "secondary"}
                        className="shrink-0 text-xs"
                      >
                        {step.waiting === "you" ? "Your turn" : "Our team"}
                      </Badge>
                    )}
                  </div>
                );
              })}
              <div className="pt-1">
                <Button asChild variant="secondary" size="sm">
                  <Link href="/activation">Open Managed Activation</Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Pro/Enterprise operational tasks */}
          {includesPro ? <Card>
            <CardHeader>
              <CardTitle>Open Tasks</CardTitle>
              <CardDescription>Tasks ordered by priority.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.attentionTasks.length ? (
                data.attentionTasks.map((task) => (
                  <Link
                    key={task.id}
                    href={`/tasks/${task.id}`}
                    className="flex items-start justify-between gap-3 rounded-md border p-3 transition-colors hover:bg-muted/60"
                  >
                    <div>
                      <p className="text-sm font-medium">{task.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {task.owner_label ?? "Unassigned"} · {formatPortalDate(task.due_at)}
                      </p>
                    </div>
                    <StatusBadge value={titleCase(task.priority)} />
                  </Link>
                ))
              ) : (
                <div className="flex flex-col items-center gap-2 py-8 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100">
                    <CalendarCheck className="h-5 w-5 text-slate-400" aria-hidden />
                  </div>
                  <p className="text-sm text-slate-500">No open tasks.</p>
                </div>
              )}
            </CardContent>
          </Card> : null}
        </section>
      </div>
    );
  }

  // ─── STATE 3: Operational dashboard ────────────────────────────────────────
  const metrics = [
    { label: "Messages today", value: String(data.metrics.conversationsToday), detail: "Customer messages received today", icon: MessageSquareText },
    { label: "New leads", value: String(data.metrics.newLeads), detail: "New contacts captured so far", icon: UsersRound },
    ...(includesPro
      ? [{ label: "Open tasks", value: String(data.metrics.openTasks), detail: "Tasks open or in progress", icon: CalendarCheck }]
      : []),
    { label: "Notifications", value: String(data.metrics.unreviewedNotifications), detail: "Items waiting for your attention", icon: BellDot }
  ];

  return (
    <div className="page-shell">
      {/* Heading with live status pill */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeading
          title={`${currentPackageLabel} Dashboard`}
          description={`Verified services, customer activity, and next actions for ${data.workspace.locationName}.`}
        />
        <span className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
          Service running
        </span>
      </div>

      <section className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="overflow-hidden border-emerald-200">
          <div className="border-b border-emerald-200 bg-emerald-50 px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 text-emerald-700" aria-hidden />
                <div>
                  <p className="font-semibold text-emerald-950">Your {currentPackageLabel} service record is active</p>
                  <p className="mt-0.5 text-sm text-emerald-800">
                    Keep teaching the Business AI Profile to improve approved replies, intake, and lead context.
                  </p>
                </div>
              </div>
              <StatusBadge value="Active" />
            </div>
          </div>
          <CardContent className="grid gap-3 p-5 sm:grid-cols-3">
            <StatusTile
              icon={<PhoneForwarded className="h-4 w-4" aria-hidden />}
              label="Phone routing evidence"
              value={data.phoneRouting?.status === "verified" && data.phoneRouting.destinationReady ? "Verified" : "Needs review"}
              good={data.phoneRouting?.status === "verified" && data.phoneRouting.destinationReady}
            />
            <StatusTile
              icon={<BellDot className="h-4 w-4" aria-hidden />}
              label="Notification inbox"
              value={data.metrics.unreviewedNotifications > 0 ? `${data.metrics.unreviewedNotifications} to review` : "Up to date"}
              good={data.metrics.unreviewedNotifications === 0}
            />
            <StatusTile
              icon={<Sparkles className="h-4 w-4" aria-hidden />}
              label="Profile completion"
              value={`${data.profile!.profile_strength}%`}
              good={data.profile!.profile_strength >= 70}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Next recommended action</CardTitle>
            <CardDescription>Keep improving the approved profile without bypassing managed review.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-muted-foreground">
              {data.profile!.profile_strength >= 80
                ? "Your profile is in good shape. Review new leads and notifications as they come in."
                : currentPackageSlug === "standard"
                  ? "Add business hours, services, service areas, and call-handling details to improve missed-call intake."
                  : currentPackageSlug === "pro"
                    ? "Add business hours, services, approved FAQs, and routing details to improve live intake."
                    : "Add approved service knowledge, routing, handoff, and workflow details for the scoped Pro setup."}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild size="sm">
                <Link href={data.profile!.profile_strength >= 80 ? "/leads" : "/business-ai-profile"}>
                  {data.profile!.profile_strength >= 80 ? "Review leads" : "Improve profile"}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/activation">View activation details</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* 4 metric cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Card key={metric.label}>
              <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {metric.label}
                </CardTitle>
                <Icon className="h-4 w-4 text-primary" aria-hidden />
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold tracking-normal">{metric.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{metric.detail}</p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      {/* Business AI Profile + open tasks */}
      <section className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
            <div>
              <CardTitle>Teach Your AI</CardTitle>
              <CardDescription>{data.profile!.business_name}</CardDescription>
            </div>
            <StatusBadge value={titleCase(data.profile!.status)} />
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
              <div>
                <p className="text-4xl font-semibold tracking-normal">
                  {data.profile!.profile_strength}
                  <span className="text-xl text-muted-foreground">%</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Setup readiness</p>
                <div className="mt-2 h-1.5 rounded-full bg-muted">
                  <div
                    className={`h-1.5 rounded-full transition-all ${
                      data.profile!.profile_strength >= 80 ? "bg-emerald-500" : "bg-amber-400"
                    }`}
                    style={{ width: `${data.profile!.profile_strength}%` }}
                  />
                </div>
              </div>
              <div className="space-y-3">
                <p className="text-sm capitalize text-muted-foreground">
                  {setupReadinessLabel(data.profile!.profile_health)}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link href="/business-ai-profile">
                      View Business AI Profile
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </Button>
                  <Button asChild variant="secondary" size="sm">
                    <Link href="/activation">View setup status</Link>
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {includesPro ? <Card>
          <CardHeader>
            <CardTitle>Open Tasks</CardTitle>
            <CardDescription>Work ordered by priority and due date.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.attentionTasks.length ? (
              data.attentionTasks.map((task) => (
                <Link
                  key={task.id}
                  href={`/tasks/${task.id}`}
                  className="flex items-start justify-between gap-3 rounded-md border p-3 transition-colors hover:bg-muted/60"
                >
                  <div>
                    <p className="text-sm font-medium">{task.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {task.owner_label ?? "Unassigned"} · {formatPortalDate(task.due_at)}
                    </p>
                  </div>
                  <StatusBadge value={titleCase(task.priority)} />
                </Link>
              ))
            ) : (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100">
                  <CalendarCheck className="h-5 w-5 text-slate-400" aria-hidden />
                </div>
                <p className="text-sm text-slate-500">No open tasks.</p>
              </div>
            )}
          </CardContent>
        </Card> : null}
      </section>

      {/* Recent messages + recent leads */}
      <section className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Messages</CardTitle>
            <CardDescription>Latest customer threads.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.recentConversations.length ? (
              data.recentConversations.map((conversation) => (
                <div
                  key={conversation.id}
                  className="flex items-start justify-between gap-4 border-b pb-3 last:border-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-medium">{conversation.customer_name}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {conversation.summary ?? "No summary yet"}
                    </p>
                    <Badge className="mt-2" variant="secondary">{titleCase(conversation.channel)}</Badge>
                  </div>
                  <div className="shrink-0 text-right">
                    <StatusBadge value={titleCase(conversation.status)} />
                    <p className="mt-2 text-xs text-muted-foreground">
                      {formatPortalDateTime(conversation.last_activity_at)}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100">
                  <MessageSquareText className="h-5 w-5 text-slate-400" aria-hidden />
                </div>
                <p className="text-sm text-slate-500">Your first message will appear here.</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Leads</CardTitle>
            <CardDescription>Recently updated opportunities.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.recentLeads.length ? (
              data.recentLeads.map((lead) => (
                <Link
                  key={lead.id}
                  href={`/leads/${lead.id}`}
                  className="grid gap-2 rounded-md border p-3 transition-colors hover:bg-muted/60 sm:grid-cols-[1fr_auto]"
                >
                  <div>
                    <p className="text-sm font-medium">{lead.name}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {lead.next_step ?? "No next step recorded"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 sm:justify-end">
                    <StatusBadge value={titleCase(lead.stage)} />
                    <span className="text-sm font-semibold">{formatCurrency(lead.estimated_value)}</span>
                  </div>
                </Link>
              ))
            ) : (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100">
                  <UsersRound className="h-5 w-5 text-slate-400" aria-hidden />
                </div>
                <p className="text-sm text-slate-500">New leads will appear here once your service is live.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

function NotificationsCard({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-4 space-y-0">
        <div>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>
            {count} item{count === 1 ? "" : "s"} waiting for your attention.
          </CardDescription>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/notifications">
            View all
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </Button>
      </CardHeader>
    </Card>
  );
}

function StatusTile({
  icon,
  label,
  value,
  good
}: {
  icon: ReactNode;
  label: string;
  value: string;
  good: boolean;
}) {
  return (
    <div className="rounded-lg border bg-white/70 p-3">
      <div className={`flex h-8 w-8 items-center justify-center rounded-full ${good ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
        {icon}
      </div>
      <p className="mt-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-1 text-sm font-semibold ${good ? "text-emerald-700" : "text-amber-700"}`}>{value}</p>
    </div>
  );
}
