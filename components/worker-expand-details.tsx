"use client";

import type { ReactNode } from "react";

import { trackFunnelEvent } from "@/lib/analytics/track-funnel";

/**
 * A single Worker's expandable detail row. Fires "worker_expanded" once, only
 * when the row is opened.
 *
 * Styling is supplied by the caller rather than baked in. This originally
 * carried dark-surface classes for its first host, but that host rendered
 * per-Worker availability badges and was rejected under the customer-facing
 * doctrine. The behaviour is worth keeping, so presentation is now the
 * caller's concern and the component works on light and dark surfaces alike.
 */
export function WorkerExpandDetails({
  roleId,
  summary,
  children,
  className,
  summaryClassName
}: {
  roleId: string;
  summary: ReactNode;
  children: ReactNode;
  className?: string;
  summaryClassName?: string;
}) {
  return (
    <details
      className={className}
      onToggle={(event) => {
        if ((event.target as HTMLDetailsElement).open) {
          trackFunnelEvent("worker_expanded", { workerRoleId: roleId });
        }
      }}
    >
      <summary className={summaryClassName}>{summary}</summary>
      {children}
    </details>
  );
}
