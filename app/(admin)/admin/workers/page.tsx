import Link from "next/link";

import { getAdminWorkerRegistryView } from "@/lib/workers/queries";

function readable(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default async function AdminWorkersPage() {
  const workers = await getAdminWorkerRegistryView();
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      <section className="rounded-2xl border border-[#35312c] bg-[#090909] p-6 text-[#f5f5f1] shadow-2xl shadow-black/30">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#c7a15d]">Worker operating system</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold">AI Worker Registry</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-[#a29f98]">Business responsibilities, build state, ownership, evidence, and next proof. Planned roles are visible here but have no runtime authority.</p>
          </div>
          <Link href="/admin/role-lab" className="rounded-full bg-[#c7a15d] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.12em] text-[#080705]">Open Role Lab</Link>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#2b2925] bg-[#0b0a08] text-[#f5f5f1]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-[#2b2925] bg-[#11100e] text-[10px] uppercase tracking-[0.14em] text-[#8e867a]">
              <tr><th className="px-5 py-4">Worker</th><th className="px-4 py-4">Package</th><th className="px-4 py-4">Status</th><th className="px-4 py-4">Owner</th><th className="px-4 py-4">Runtime</th><th className="px-4 py-4">Open incidents</th><th className="px-4 py-4">Next proof</th></tr>
            </thead>
            <tbody className="divide-y divide-[#23211e]">
              {workers.map((worker) => (
                <tr key={worker.roleId} className={worker.currentStatus === "not_started" ? "text-[#716d66]" : "text-[#d8d0c2]"}>
                  <td className="px-5 py-4"><p className="font-medium text-[#f5f5f1]">{worker.publicTitle}</p><p className="mt-1 text-xs text-[#716d66]">{worker.roleId}</p></td>
                  <td className="px-4 py-4">{readable(worker.packageId)}</td>
                  <td className="px-4 py-4"><span className="rounded-full border border-[#35312c] px-2.5 py-1 text-xs">{readable(worker.currentStatus)}</span></td>
                  <td className="px-4 py-4">{readable(worker.defaultOwnerTeam)}</td>
                  <td className="px-4 py-4">{readable(worker.runtimeType)}</td>
                  <td className="px-4 py-4">{worker.openIncidents}</td>
                  <td className="px-4 py-4">
                    {worker.currentStatus === "ready_for_testing" ? <Link href="/admin/role-lab" className="font-medium text-[#d8b46f] hover:underline">Real missed-call evidence</Link> : <span>Current Worker must complete first</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
