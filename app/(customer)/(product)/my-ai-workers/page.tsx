import Link from "next/link";
import { ArrowRight, Bot } from "lucide-react";

import { PortalPageHeader } from "@/components/portal-page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCustomerWorkersView } from "@/lib/workers/queries";
import type { WorkerDefinition } from "@/lib/workers/registry";

const PACKAGE_LABELS: Record<string, string> = {
  standard: "Standard",
  pro: "Pro",
  enterprise: "Enterprise"
};

export default async function MyAiWorkersPage() {
  const view = await getCustomerWorkersView();
  return <><PortalPageHeader title="My AI Workers" description="See who is responsible for each part of your business and what each Worker does." /><div className="page-shell-body"><div className="grid gap-4 lg:grid-cols-2">{(view.workers as readonly WorkerDefinition[]).map((worker) => {
    // The canonical AI Receptionist entry inherits the real Vapi runtime from
    // the legacy standard.call_intake_specialist roleId
    // (docs/caprilinks-phase0-reconciliation-2026-07.md §3.1) -- this is the
    // one Worker card with a real, trustworthy account-level status today.
    // No other Worker gets a substitute badge -- see the 2026-07-31 customer
    // Worker dashboard correction: where no genuine operational state exists,
    // show name, ownership, description, and package relationship only.
    const current = worker.roleId === "standard.ai_receptionist";
    const status = current
      ? (view.runs.some((run) => run.status === "passed") ? "Active" : view.context?.readiness.routingVerified && view.context.readiness.profileActive && view.context.readiness.standardEntitled ? "Ready to test" : "Setup needed")
      : null;
    const packageLabel = PACKAGE_LABELS[worker.packageId] ?? worker.packageId;
    return <Card key={worker.roleId} className="overflow-hidden"><CardHeader><div className="flex items-start justify-between gap-4"><div className="flex gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#c7a15d]/10 text-[#c7a15d]"><Bot className="h-5 w-5" /></div><div><CardTitle>{worker.publicTitle}</CardTitle>{worker.ownershipStatement ? <p className="mt-0.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#9b783c]">{worker.ownershipStatement}</p> : null}<CardDescription className="mt-1">{worker.plainDescription}</CardDescription></div></div>{status ? <span className="shrink-0 rounded-full border px-2.5 py-1 text-xs">{status}</span> : null}</div></CardHeader><CardContent>{current ? <Link href="/my-ai-workers/call-intake-specialist" className="inline-flex items-center gap-2 text-sm font-medium text-[#9b783c] hover:underline">Open Worker <ArrowRight className="h-4 w-4" /></Link> : <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Included in {packageLabel}</p>}</CardContent></Card>;
  })}</div></div></>;
}
