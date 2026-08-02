import type { PlanSlug } from "@/lib/site-data";

const STORAGE_KEY = "capriLinks:selectedPlan";
const EXPERIENCE_STORAGE_KEY = "capriLinks:packageExperience";
// "pro_plus" is retired from the public catalog (reconciliation doc §2). It is
// deliberately absent here so a stale stored value cannot resurrect a package
// that no longer exists.
const VALID_PLANS: readonly PlanSlug[] = ["standard", "pro"];

export type PackageExperienceContext = {
  planSlug: PlanSlug;
  businessName: string;
  businessCategory: string;
  serviceArea: string;
  locationName: string;
  locationCount: string;
  customerChannel: string;
  phoneEnvironment: string;
  desiredOutcome: string;
  customerRequest: string;
};

function isPlanSlug(value: string | null): value is PlanSlug {
  return value !== null && (VALID_PLANS as readonly string[]).includes(value);
}

/** Client-only. Safe to call during SSR — no-ops when `window` is unavailable. */
export function saveSelectedPlan(plan: PlanSlug) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, plan);
  } catch {
    // Storage can throw in private-browsing/blocked-storage contexts — never fail navigation over this.
  }
}

/** Client-only. Returns null during SSR or when nothing is stored. */
export function getStoredSelectedPlan(): PlanSlug | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isPlanSlug(value) ? value : null;
  } catch {
    return null;
  }
}

export function savePackageExperience(context: PackageExperienceContext) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(EXPERIENCE_STORAGE_KEY, JSON.stringify(context));
  } catch {
    // The funnel still works when storage is blocked; later steps simply
    // request the information again.
  }
}

export function getStoredPackageExperience(): PackageExperienceContext | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(EXPERIENCE_STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<PackageExperienceContext>;
    if (!isPlanSlug(value.planSlug ?? null)) return null;

    const requiredKeys: (keyof Omit<PackageExperienceContext, "planSlug">)[] = [
      "businessName",
      "businessCategory",
      "serviceArea",
      "locationName",
      "locationCount",
      "customerChannel",
      "phoneEnvironment",
      "desiredOutcome",
      "customerRequest"
    ];
    if (requiredKeys.some((key) => typeof value[key] !== "string")) return null;

    return value as PackageExperienceContext;
  } catch {
    return null;
  }
}
