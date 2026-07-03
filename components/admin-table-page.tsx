import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";

export function AdminTablePage({
  title,
  description,
  columns,
  rows
}: {
  title: string;
  description: string;
  columns: string[];
  rows: string[][];
}) {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-[#c7a15d]/25 bg-[#0b0a08] p-6 text-[#f4efe7] shadow-2xl shadow-black/10">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#c7a15d]">Platform Operations</p>
            <h1 className="mt-3 font-serif text-4xl font-semibold tracking-normal text-[#f4efe7]">{title}</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-[#b8afa2]">{description}</p>
          </div>
          <Button variant="outline" className="border-[#c7a15d]/30 bg-transparent text-[#d8b46f] hover:bg-[#c7a15d]/10 hover:text-[#f4efe7]">
            Export View
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          ["Records", String(rows.length), "Current filtered view"],
          ["Needs Review", String(rows.filter((row) => row.join(" ").toLowerCase().includes("review")).length), "Operational attention"],
          ["Healthy", String(rows.filter((row) => row.join(" ").toLowerCase().includes("healthy")).length), "No current blockers"]
        ].map(([label, value, detail]) => (
          <div key={label} className="rounded-lg border border-[#b58d45]/30 bg-[#f8f2e8] p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#9b7435]">{label}</p>
            <p className="mt-3 font-serif text-3xl font-semibold text-[#100f0d]">{value}</p>
            <p className="mt-1 text-xs text-[#6b6257]">{detail}</p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-[#b58d45]/30 bg-[#f8f2e8] shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#d7cbbb] px-5 py-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#100f0d]">{title}</h2>
            <p className="mt-1 text-sm text-[#6b6257]">Internal operational view</p>
          </div>
          <div className="rounded-md border border-[#d7cbbb] bg-[#eee6da] px-3 py-2 text-sm text-[#6b6257]">
            Search and filters ready
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
              <tr>
                {columns.map((column) => (
                  <th key={column} className="border-b border-slate-200 px-5 py-3 font-medium">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.join("-")} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  {row.map((cell, index) => (
                    <td key={`${cell}-${index}`} className="px-5 py-4 text-slate-700">
                      {index === row.length - 1 ? <StatusBadge value={cell} /> : cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
