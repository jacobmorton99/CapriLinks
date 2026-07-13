import Link from "next/link";

import {
  cancelRoleLabRunAction,
  replayRoleLabRunAction,
  reviewRoleLabRunAction
} from "@/app/actions/role-lab";
import { RoleLabForm } from "@/components/role-lab-form";
import { getRoleLabView } from "@/lib/workers/queries";

function readable(value: string | null | undefined) {
  return value ? value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : "Not available";
}

export default async function AdminRoleLabPage({ searchParams }: { searchParams: Promise<{ location?: string }> }) {
  const { location } = await searchParams;
  const view = await getRoleLabView(location);
  const context = view.context;
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      <section className="rounded-2xl border border-[#35312c] bg-[#090909] p-6 text-[#f5f5f1] shadow-2xl shadow-black/30">
        <Link href="/admin/workers" className="text-xs font-medium text-[#d8b46f] hover:underline">← AI Worker Registry</Link>
        <p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#c7a15d]">Call Intake Specialist</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold">Role Lab</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-[#a29f98]">Run tenant-safe synthetic checks or arm one real missed-call proof. Synthetic success never counts as live-provider completion.</p>
      </section>

      <section className="rounded-2xl border border-[#2b2925] bg-[#0b0a08] p-5 text-[#f5f5f1]">
        <RoleLabForm locations={view.locations} defaultLocationId={view.selectedLocationId} />
      </section>

      {context ? (
        <section className="grid gap-4 md:grid-cols-4">
          {[
            ["Package", context.planCode ? readable(context.planCode) : "Unresolved", context.readiness.standardEntitled],
            ["Active profile", context.profile?.business_name ?? "Missing", context.readiness.profileActive],
            ["Missed-call route", context.endpoint?.normalized_address ?? "Missing", context.readiness.routingVerified],
            ["Provider", process.env.VAPI_VOICE_PILOT_ENABLED === "true" ? "Feature gate enabled" : "External gate blocked", process.env.VAPI_VOICE_PILOT_ENABLED === "true"]
          ].map(([label, value, ready]) => (
            <div key={String(label)} className="rounded-xl border border-[#2b2925] bg-[#0b0a08] p-4 text-[#f5f5f1]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#716d66]">{label}</p>
              <p className="mt-2 text-sm font-medium">{String(value)}</p>
              <p className={`mt-2 text-xs ${ready ? "text-emerald-300" : "text-amber-300"}`}>{ready ? "Ready" : "Needs attention"}</p>
            </div>
          ))}
        </section>
      ) : null}

      <section className="space-y-4">
        <div><h2 className="text-lg font-semibold text-[#f5f5f1]">Saved runs</h2><p className="mt-1 text-sm text-[#8e867a]">Expected result, actual result, trace context, and evidence timeline stay linked to each run.</p></div>
        {view.runs.length === 0 ? <div className="rounded-xl border border-dashed border-[#35312c] p-8 text-center text-sm text-[#716d66]">No Call Intake Specialist runs for this location yet.</div> : view.runs.map((run) => (
          <article key={run.id} className="overflow-hidden rounded-2xl border border-[#2b2925] bg-[#0b0a08] text-[#f5f5f1]">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#23211e] p-5">
              <div><p className="text-[10px] uppercase tracking-[0.14em] text-[#c7a15d]">{readable(run.mode)} · {readable(run.scenario)}</p><h3 className="mt-2 font-medium">Run {run.id.slice(0, 8)}</h3><p className="mt-1 text-xs text-[#716d66]">{new Date(run.created_at).toLocaleString()}</p></div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-[#35312c] px-3 py-1 text-xs">{readable(run.status)}</span>
                {["created", "awaiting_provider_event", "running"].includes(run.status) ? <form action={cancelRoleLabRunAction}><input type="hidden" name="run_id" value={run.id} /><button className="text-xs text-rose-300 hover:underline">Cancel</button></form> : null}
                {run.mode === "synthetic" && ["passed", "failed", "cancelled", "expired"].includes(run.status) ? <form action={replayRoleLabRunAction}><input type="hidden" name="run_id" value={run.id} /><button className="text-xs text-[#d8b46f] hover:underline">Replay</button></form> : null}
              </div>
            </div>
            <div className="grid gap-5 p-5 lg:grid-cols-2">
              <div><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#716d66]">Expected</p><pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg bg-black/30 p-3 text-xs text-[#cfc6b8]">{JSON.stringify(run.expected_result, null, 2)}</pre></div>
              <div><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#716d66]">Actual</p><pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg bg-black/30 p-3 text-xs text-[#cfc6b8]">{JSON.stringify(run.actual_result, null, 2)}</pre></div>
            </div>
            <div className="border-t border-[#23211e] p-5"><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#716d66]">Evidence timeline</p><ol className="mt-4 space-y-3">{run.events.map((event) => <li key={event.id} className="flex gap-3 text-sm"><span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${event.status === "passed" ? "bg-emerald-400" : event.status === "failed" ? "bg-rose-400" : "bg-[#c7a15d]"}`} /><div><p className="font-medium">{event.title}</p>{event.detail ? <p className="mt-1 text-xs leading-5 text-[#8e867a]">{event.detail}</p> : null}</div></li>)}</ol></div>
            {["passed", "failed"].includes(run.status) ? (
              <form action={reviewRoleLabRunAction} className="grid gap-3 border-t border-[#23211e] p-5 sm:grid-cols-[1fr_auto_auto] sm:items-end">
                <input type="hidden" name="run_id" value={run.id} />
                <label className="text-xs text-[#8e867a]">Reviewer notes<input name="notes" defaultValue={run.reviewer_notes ?? ""} maxLength={2000} className="mt-2 h-10 w-full rounded-lg border border-[#35312c] bg-black/30 px-3 text-[#f5f5f1]" /></label>
                <button name="decision" value="accepted" className="h-10 rounded-lg border border-emerald-700/60 px-4 text-xs text-emerald-300">Accept evidence</button>
                <button name="decision" value="rejected" className="h-10 rounded-lg border border-rose-700/60 px-4 text-xs text-rose-300">Reject evidence</button>
                {run.reviewer_decision ? <p className="text-xs text-[#8e867a] sm:col-span-3">Current review: {readable(run.reviewer_decision)}</p> : null}
              </form>
            ) : null}
            <details className="border-t border-[#23211e] p-5 text-xs text-[#8e867a]"><summary className="cursor-pointer font-medium text-[#cfc6b8]">Advanced trace and entitlement detail</summary><pre className="mt-3 overflow-x-auto whitespace-pre-wrap">{JSON.stringify({ correlation_id: run.correlation_id, package_id: run.package_id, role_id: run.role_id, agent_id: run.agent_id, runtime_component: run.runtime_component, model: run.model, prompt_version: run.prompt_version, owner_team: run.owner_team, deployment_version: run.deployment_version, entitlement: run.entitlement_evidence, provider: run.provider_status, webhook_authenticated: run.callSession?.webhook_authenticated ?? null, assistant_request_latency_ms: run.callSession?.assistant_request_latency_ms ?? null, failure_category: run.failure_category }, null, 2)}</pre></details>
          </article>
        ))}
      </section>
    </div>
  );
}
