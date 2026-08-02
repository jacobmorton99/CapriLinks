import { getPricingPlan, type PlanSlug } from "@/lib/site-data";

// Current commercial package identity follows price-point lineage: the old
// AI Front Desk plan is Standard, the old AI Business Operations plan is Pro,
// and the retired Communication Hub plan has no current public package. Voice
// runtime code must consume this resolver instead of maintaining its own map.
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

const RETIRED_LEGACY_PLAN_CODES = new Set([
  "communication_hub",
  "communication_hub_monthly",
  "communication_hub_annual"
]);

export function planSlugFromCode(planCode: string | null | undefined): PlanSlug | null {
  if (!planCode) return null;
  if (planCode === "standard" || planCode === "pro") return planCode;
  const normalized = planCode.toLowerCase();
  return normalized in INTERNAL_PLAN_CODE_TO_SLUG ? INTERNAL_PLAN_CODE_TO_SLUG[normalized] : null;
}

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
