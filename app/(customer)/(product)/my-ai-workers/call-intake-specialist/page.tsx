import Link from "next/link";
import { notFound } from "next/navigation";

import { CustomerWorkerTestForm } from "@/components/customer-worker-test-form";
import { PortalPageHeader } from "@/components/portal-page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCustomerWorkersView } from "@/lib/workers/queries";

export default async function CallIntakeSpecialistPage() {
  const view = await getCustomerWorkersView();
  const worker = view.workers.find((item) => item.roleId === "standard.call_intake_specialist");
  if (!worker || !view.context) notFound();
  const ready = view.context.readiness.standardEntitled && view.context.readiness.profileActive && view.context.readiness.routingVerified;
  const latestRun = view.runs[0] ?? null;
  const status = latestRun?.status === "passed" ? "Active" : ready ? "Ready to test" : "Setup needed";
  // Displayed as "AI Receptionist" (the canonical customer-facing name for this
  // Worker -- docs/caprilinks-phase0-reconciliation-2026-07.md §3.1) while the
  // route and underlying roleId lookup stay standard.call_intake_specialist,
  // the real database/route-keyed identifier this real Vapi runtime uses.
  return <><PortalPageHeader title="AI Receptionist" description="Your missed-call Worker: what it does, what it needs, recent proof, and one clear test." /><div className="page-shell-body space-y-5">
    <Card><CardHeader><CardTitle>1. What this Worker does</CardTitle><CardDescription>{worker.plainDescription}</CardDescription></CardHeader><CardContent><p className="text-sm leading-6 text-muted-foreground">It asks for the caller’s name, callback number, reason for calling, requested service, location, urgency, and preferred callback time. It does not answer FAQs, quote prices, diagnose, schedule, or act as a live receptionist.</p></CardContent></Card>
    <Card><CardHeader><CardTitle>2. Status</CardTitle><CardDescription>{status}</CardDescription></CardHeader><CardContent className="grid gap-3 sm:grid-cols-3">{[["Teach Your AI", view.context.readiness.profileActive], ["Standard service", view.context.readiness.standardEntitled], ["Missed-call route", view.context.readiness.routingVerified]].map(([label, done]) => <div key={String(label)} className="rounded-lg border p-3"><p className="text-sm font-medium">{String(label)}</p><p className={`mt-1 text-xs ${done ? "text-emerald-700" : "text-amber-700"}`}>{done ? "Ready" : "Needs attention"}</p></div>)}</CardContent></Card>
    <Card><CardHeader><CardTitle>3. Teach This Worker</CardTitle><CardDescription>Role-specific focus stays here; shared business facts remain in Teach Your AI.</CardDescription></CardHeader><CardContent><p className="text-sm leading-6 text-muted-foreground">This Worker uses the approved callback, urgency, service, and handoff rules from your Business AI Profile. Update shared hours, services, locations, or policies only in Teach Your AI so every approved Worker uses one source of truth.</p><Link href="/business-ai-profile" className="mt-3 inline-block text-sm font-medium text-[#9b783c] hover:underline">Open Teach Your AI</Link></CardContent></Card>
    <Card><CardHeader><CardTitle>4. Recent Work</CardTitle><CardDescription>Completed intake records for this location.</CardDescription></CardHeader><CardContent className="space-y-3">{view.intakes.length ? view.intakes.map((intake) => <div key={intake.id} className="rounded-lg border p-3"><div className="flex items-center justify-between gap-3"><p className="text-sm font-medium">{intake.summary || intake.reason_for_call || "Voice intake captured"}</p><span className="text-xs text-muted-foreground">{new Date(intake.created_at).toLocaleString()}</span></div><p className="mt-1 text-xs text-muted-foreground">{intake.service_requested || "Service not yet reviewed"} · {intake.urgency || "Urgency not yet reviewed"}</p>{intake.conversation_id ? <Link href={`/communication-hub?conversation=${intake.conversation_id}`} className="mt-2 inline-block text-xs font-medium text-[#9b783c] hover:underline">Open conversation</Link> : null}</div>) : <p className="text-sm text-muted-foreground">No completed call intake yet.</p>}</CardContent></Card>
    <Card><CardHeader><CardTitle>5. Test Worker</CardTitle><CardDescription>Start a 30-minute test window, call your normal business number, and let the reviewed no-answer route forward naturally.</CardDescription></CardHeader><CardContent className="space-y-3"><CustomerWorkerTestForm disabled={!ready} />{latestRun ? <p className="text-xs text-muted-foreground">Latest test: {latestRun.status.replaceAll("_", " ")} · {new Date(latestRun.created_at).toLocaleString()}</p> : null}{!ready ? <Link href="/activation" className="text-sm font-medium text-[#9b783c] hover:underline">Finish Managed Activation</Link> : null}</CardContent></Card>
  </div></>;
}
