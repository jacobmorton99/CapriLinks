"use client";

import type { ReactNode } from "react";

import { trackFunnelEvent } from "@/lib/analytics/track-funnel";

/** A single Worker's expandable detail row. Fires "worker_expanded" only when opened. */
export function WorkerExpandDetails({
  roleId,
  summary,
  children
}: {
  roleId: string;
  summary: ReactNode;
  children: ReactNode;
}) {
  return (
    <details
      className="group rounded-2xl border border-[#2a2925] bg-[#0b0a08] px-4 py-3 transition-colors open:border-[#c7a15d]/35 open:bg-[#100f0d] open:pb-4"
      onToggle={(event) => {
        if ((event.target as HTMLDetailsElement).open) {
          trackFunnelEvent("worker_expanded", { workerRoleId: roleId });
        }
      }}
    >
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c7a15d]">
        {summary}
      </summary>
      {children}
    </details>
  );
}
