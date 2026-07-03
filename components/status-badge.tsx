import { Badge } from "@/components/ui/badge";

// Explicit map for well-known status strings (checked before the heuristic fallback).
const STATUS_EXACT_MAP: Record<string, "success" | "warning" | "danger" | "secondary" | "outline"> = {
  // Active / live
  "active":              "success",
  "live":                "success",
  "completed":           "success",
  "approved":            "success",
  "ready":               "success",
  "done":                "success",
  "won":                 "success",
  "booked":              "success",
  "healthy":             "success",
  "current":             "success",
  // In-progress / neutral positive
  "in testing":          "secondary",
  "in review":           "secondary",
  "under review":        "secondary",
  "setup":               "secondary",
  "pending":             "secondary",
  "in progress":         "secondary",
  "processing":          "secondary",
  "submitted":           "secondary",
  "draft":               "secondary",
  "trialing":            "secondary",
  "activation pending":  "secondary",
  // Warning / attention
  "needs review":        "warning",
  "action required":     "warning",
  "past due":            "warning",
  "stale":               "warning",
  "needs refresh":       "warning",
  "incomplete":          "warning",
  "high":                "warning",
  "needs":               "warning",
  // Blocked / error
  "payment required":    "danger",
  "suspended":           "danger",
  "cancelled":           "danger",
  "failed":              "danger",
  "rejected":            "danger",
  "past_due":            "danger",
  "expired":             "danger",
  // Neutral / not started
  "not started":         "outline",
  "not ready":           "outline",
  "missing":             "outline",
  "open":                "outline",
  "new":                 "outline",
};

export function StatusBadge({ value }: { value: string }) {
  const normalized = value.toLowerCase().trim();

  // Exact-match lookup first
  const explicit = STATUS_EXACT_MAP[normalized];
  if (explicit) return <Badge variant={explicit}>{value}</Badge>;

  // Heuristic fallback for ad-hoc strings
  const variant =
    normalized.includes("active") ||
    normalized.includes("booked") ||
    normalized.includes("ready") ||
    normalized.includes("won") ||
    normalized.includes("done") ||
    normalized.includes("completed") ||
    normalized.includes("current") ||
    normalized.includes("healthy") ||
    normalized.includes("approved")
      ? "success"
      : normalized.includes("suspend") ||
          normalized.includes("cancel") ||
          normalized.includes("fail") ||
          normalized.includes("reject") ||
          normalized.includes("payment required") ||
          normalized.includes("expired")
        ? "danger"
        : normalized.includes("need") ||
            normalized.includes("high") ||
            normalized.includes("action") ||
            normalized.includes("past due") ||
            normalized.includes("stale") ||
            normalized.includes("incomplete")
          ? "warning"
          : normalized.includes("pending") ||
              normalized.includes("review") ||
              normalized.includes("progress") ||
              normalized.includes("submitted") ||
              normalized.includes("draft")
            ? "secondary"
            : "outline";

  return <Badge variant={variant}>{value}</Badge>;
}
