import { notFound } from "next/navigation";

// This legacy route corresponds to the ai_business_operations entitlement,
// now mapped to the self-serve Pro package (docs/caprilinks-phase0-reconciliation-2026-07.md
// §2), whose executable workflow/entitlement path is not launch-ready. Keep
// the legacy route non-discoverable and fail closed until a location-scoped,
// reviewed Pro activation can be proven.
export default function AiBusinessOperationsPage() {
  notFound();
}
