export type SelfServeBusinessCategory = Readonly<{
  value: "restoration" | "hvac" | "plumbing";
  label: "Restoration" | "HVAC" | "Plumbing";
}>;

export const SELF_SERVE_BUSINESS_CATEGORIES: readonly SelfServeBusinessCategory[];
export function resolveSelfServeBusinessCategory(value: unknown): SelfServeBusinessCategory | null;
