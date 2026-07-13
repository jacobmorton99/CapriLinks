import { getPricingPlan, type PlanSlug } from "@/lib/site-data";

const INTERNAL_PLAN_CODE_TO_SLUG: Readonly<Record<string, PlanSlug>> = {
  communication_hub: "standard",
  communication_hub_monthly: "standard",
  communication_hub_annual: "standard",
  ai_front_desk: "pro",
  ai_front_desk_monthly: "pro",
  ai_front_desk_annual: "pro",
  ai_business_operations: "pro_plus",
  ai_business_operations_monthly: "pro_plus",
  ai_business_operations_annual: "pro_plus"
};

export function planSlugFromCode(planCode: string | null | undefined): PlanSlug | null {
  if (!planCode) return null;
  if (planCode === "standard" || planCode === "pro" || planCode === "pro_plus") return planCode;
  return INTERNAL_PLAN_CODE_TO_SLUG[planCode.toLowerCase()] ?? null;
}

export function packageNameFromPlanCode(planCode: string | null | undefined, fallback = "CapriLinks") {
  const slug = planSlugFromCode(planCode);
  return slug ? getPricingPlan(slug).name : fallback;
}

export function isSelfServePackageSlug(value: string | null | undefined): value is "standard" | "pro" {
  return value === "standard" || value === "pro";
}
