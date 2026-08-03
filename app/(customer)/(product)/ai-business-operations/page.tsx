import { notFound } from "next/navigation";

// The real underlying ai_business_operations entitlement (legacy pro_plus plan,
// now displayed as Enterprise — docs/caprilinks-phase0-reconciliation-2026-07.md
// §2) is contact-gated and its executable workflow/entitlement path is not
// launch-ready. Keep the legacy route non-discoverable and fail closed until
// a location-scoped, reviewed activation can be proven.
export default function AiBusinessOperationsPage() {
  notFound();
}
