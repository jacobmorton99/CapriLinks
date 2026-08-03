"use client";

import { useEffect } from "react";

import { saveSelectedPlan } from "@/lib/package-selection/storage";
import type { PlanSlug } from "@/lib/site-data";

/** Persists the plan shown on this page as the visitor's latest selection. Renders nothing. */
export function SavePlanSelection({ planSlug }: { planSlug: PlanSlug }) {
  useEffect(() => {
    saveSelectedPlan(planSlug);
  }, [planSlug]);

  return null;
}
