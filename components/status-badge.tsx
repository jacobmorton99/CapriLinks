import { CheckCircle2, OctagonAlert, TriangleAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";

const STATUS_ICON = {
  success: CheckCircle2,
  warning: TriangleAlert,
  danger: OctagonAlert
} as const;

// Explicit map for well-known status strings (checked before the heuristic fallback).
const STATUS_EXACT_MAP: Record<string, "success" | "warning" | "danger" | "secondary" | "outline"> = {
  // Active / live
  "active":              "success",
  "live":                "success",
  "completed":           "success",
  "succeeded":           "success",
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
  "queued":              "secondary",
  "running":             "secondary",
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
  const variant = explicit ?? heuristicVariant(normalized);
  const Icon = variant in STATUS_ICON ? STATUS_ICON[variant as keyof typeof STATUS_ICON] : null;

  return (
    <Badge variant={variant}>
      {Icon ? <Icon className="h-3 w-3" aria-hidden /> : null}
      {value}
    </Badge>
  );
}

// Heuristic fallback for ad-hoc strings not in STATUS_EXACT_MAP
function heuristicVariant(normalized: string) {
  return normalized.includes("active") ||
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
}
