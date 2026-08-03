import { Fragment } from "react";
import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { getAdminWorkerRegistryView } from "@/lib/workers/queries";
import type { OperationalCheck } from "@/lib/workers/registry";

function readable(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

type Verdict = "Not built yet" | "Partially built" | "Built, not yet proven live" | "Fully operational";

function verdictFor(worker: {
  currentStatus: string;
  completionRequirements: readonly OperationalCheck[];
  provenLive: boolean;
}): Verdict {
  if (worker.currentStatus === "not_started") return "Not built yet";
  const builtChecksPass = worker.completionRequirements.length > 0
    && worker.completionRequirements.every((check) => check.verified);
  if (!builtChecksPass) return "Partially built";
  return worker.provenLive ? "Fully operational" : "Built, not yet proven live";
}

const VERDICT_BADGE_VARIANT: Record<Verdict, "outline" | "warning" | "success"> = {
  "Not built yet": "outline",
  "Partially built": "warning",
  "Built, not yet proven live": "warning",
  "Fully operational": "success"
};

function ChecklistItem({ label, done }: { label: string; done: boolean }) {
  return (
    <li className="flex items-start gap-2.5">
      {done
        ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#f5f5f1]" aria-hidden />
        : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#5d554b]" aria-hidden />}
      <span className={done ? "text-[#cfc6b8]" : "text-[#8e867a]"}>{label}</span>
    </li>
  );
}

export default async function AdminWorkersPage() {
  const workers = await getAdminWorkerRegistryView();
  return (
    <div className="page-shell">
      <section className="rounded-2xl border border-[#35312c] bg-[#090909] p-6 text-[#f5f5f1] shadow-2xl shadow-black/30">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#c7a15d]">Worker operating system</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold">AI Worker Registry</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-[#a29f98]">
              What&apos;s done, what&apos;s missing, and what each Worker needs to be fully connected and live.
              Status is checked fresh every time you load this page — nothing here is a stored label.
            </p>
          </div>
          <Link href="/admin/role-lab" className="rounded-full bg-[#c7a15d] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.12em] text-[#080705]">Open Role Lab</Link>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#2b2925] bg-[#0b0a08] text-[#f5f5f1]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-[#2b2925] bg-[#11100e] text-[10px] uppercase tracking-[0.14em] text-[#8e867a]">
              <tr><th className="px-5 py-4">Worker</th><th className="px-4 py-4">Package</th><th className="px-4 py-4">Status</th><th className="px-4 py-4">Owner</th><th className="px-4 py-4">Open incidents</th><th className="px-4 py-4">Next step</th></tr>
            </thead>
            <tbody className="divide-y divide-[#23211e]">
              {workers.map((worker) => {
                const verdict = verdictFor(worker);
                return (
                  <Fragment key={worker.roleId}>
                    <tr className={worker.currentStatus === "not_started" ? "text-[#716d66]" : "text-[#d8d0c2]"}>
                      <td className="px-5 py-4"><p className="font-medium text-[#f5f5f1]">{worker.publicTitle}</p><p className="mt-1 text-xs text-[#716d66]">{worker.roleId}</p></td>
                      <td className="px-4 py-4">{readable(worker.packageId)}</td>
                      <td className="px-4 py-4"><Badge variant={VERDICT_BADGE_VARIANT[verdict]}>{verdict}</Badge></td>
                      <td className="px-4 py-4">{readable(worker.defaultOwnerTeam)}</td>
                      <td className="px-4 py-4">{worker.openIncidents}</td>
                      <td className="px-4 py-4">
                        {worker.currentStatus === "not_started" ? (
                          <span className="text-[#5d554b]">&mdash;</span>
                        ) : worker.provenLive ? (
                          <span className="text-[#a29f98]">Proven live</span>
                        ) : (
                          <Link href="/admin/role-lab" className="font-medium text-[#d8b46f] hover:underline">Run a live test</Link>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={6} className="bg-[#0b0a08] p-0">
                        <details className="px-5 py-3">
                          <summary className="cursor-pointer text-xs font-medium text-[#cfc6b8] hover:text-[#f5f5f1]">
                            What&apos;s done, what&apos;s missing
                          </summary>
                          <div className="mt-4 pb-2">
                            {worker.currentStatus === "not_started" ? (
                              <p className="text-sm text-[#8e867a]">Not built yet &mdash; no runtime exists for this role.</p>
                            ) : (
                              <ul className="space-y-2 text-sm">
                                {worker.completionRequirements.map((check) => (
                                  <ChecklistItem key={check.label} label={check.label} done={check.verified} />
                                ))}
                                <ChecklistItem
                                  label={
                                    worker.provenLive
                                      ? "Proven with a real, live-traffic test"
                                      : "Not yet proven with a real, live-traffic test"
                                  }
                                  done={worker.provenLive}
                                />
                              </ul>
                            )}
                            {worker.latestRun && (
                              <p className="mt-3 text-xs text-[#5d554b]">
                                Latest test run: {readable(worker.latestRun.mode)} &middot; {readable(worker.latestRun.status)} &middot;{" "}
                                {new Date(worker.latestRun.created_at).toLocaleDateString()}
                              </p>
                            )}
                          </div>
                        </details>
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
