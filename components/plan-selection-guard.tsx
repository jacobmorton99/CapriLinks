"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { getStoredSelectedPlan } from "@/lib/package-selection/storage";

/**
 * Restores a package selection that a bookmark, browser back/forward, or a
 * dropped query string lost between /packages and this page. Runs once on
 * mount; if the URL already carries an explicit `plan`, it always wins and
 * this is a no-op. Renders nothing.
 */
export function PlanSelectionGuard({ requestedPlan }: { requestedPlan?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (requestedPlan) return;
    const stored = getStoredSelectedPlan();
    if (!stored) return;

    const params = new URLSearchParams(searchParams.toString());
    params.set("plan", stored);
    router.replace(`${pathname}?${params.toString()}`);
    // Only ever run this correction once per mount — deliberately not re-running on searchParams changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
