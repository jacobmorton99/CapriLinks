import { getPricingPlan, type PlanSlug } from "@/lib/site-data";

// Price-lineage mapping (docs/caprilinks-phase0-reconciliation-2026-07.md §2 and §9b
// item 3): new Standard ($599) carries old Pro's (ai_front_desk) position; new Pro
// ($1,499) carries old Pro+'s (ai_business_operations) position. communication_hub
// (the old $399 tier) is retired from the public ladder — it maps to no current
// public package rather than being silently relabeled as the new, more capable
// Standard. "pro_plus" is retired as a target slug entirely.
const INTERNAL_PLAN_CODE_TO_SLUG: Readonly<Record<string, PlanSlug | null>> = {
  communication_hub: null,
  communication_hub_monthly: null,
  communication_hub_annual: null,
  ai_front_desk: "standard",
  ai_front_desk_monthly: "standard",
  ai_front_desk_annual: "standard",
  ai_business_operations: "pro",
  ai_business_operations_monthly: "pro",
  ai_business_operations_annual: "pro"
};

const RETIRED_LEGACY_PLAN_CODES = new Set(["communication_hub", "communication_hub_monthly", "communication_hub_annual"]);

export function planSlugFromCode(planCode: string | null | undefined): PlanSlug | null {
  if (!planCode) return null;
  if (planCode === "standard" || planCode === "pro") return planCode;
  const normalized = planCode.toLowerCase();
  return normalized in INTERNAL_PLAN_CODE_TO_SLUG ? INTERNAL_PLAN_CODE_TO_SLUG[normalized] : null;
}

// True for the retired old-$399 tier's real database plan codes specifically —
// distinct from "no plan code yet" (also represented as null by planSlugFromCode).
// Callers that grant capability by tier must not let a retired-legacy account ride
// the same fallback as a brand-new customer into the new, more capable Standard.
export function isRetiredLegacyPlanCode(planCode: string | null | undefined): boolean {
  if (!planCode) return false;
  return RETIRED_LEGACY_PLAN_CODES.has(planCode.toLowerCase());
}

export function packageNameFromPlanCode(planCode: string | null | undefined, fallback = "CapriLinks") {
  if (isRetiredLegacyPlanCode(planCode)) return "Legacy Standard";
  const slug = planSlugFromCode(planCode);
  return slug ? (getPricingPlan(slug)?.name ?? fallback) : fallback;
}

export function isSelfServePackageSlug(value: string | null | undefined): value is "standard" | "pro" {
  return value === "standard" || value === "pro";
}
