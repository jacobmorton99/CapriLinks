// Public self-serve launch categories are intentionally narrow. Expanding
// this list requires the vertical/compliance review described in the product
// source of truth; UI labels are never authority on their own.
export const SELF_SERVE_BUSINESS_CATEGORIES = Object.freeze([
  Object.freeze({ value: "restoration", label: "Restoration" }),
  Object.freeze({ value: "hvac", label: "HVAC" }),
  Object.freeze({ value: "plumbing", label: "Plumbing" })
]);

export function resolveSelfServeBusinessCategory(value) {
  const normalized = typeof value === "string" ? value.trim().toLowerCase() : "";
  return SELF_SERVE_BUSINESS_CATEGORIES.find((category) => category.value === normalized) ?? null;
}
