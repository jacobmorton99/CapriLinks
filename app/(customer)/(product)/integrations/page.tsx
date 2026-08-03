import { notFound } from "next/navigation";

// Integrations are scoped Enterprise work (docs/caprilinks-phase0-reconciliation-2026-07.md
// §2), not a generic customer capability. Do not expose a placeholder that implies
// CRM/calendar/payment connections.
export default function IntegrationsPage() {
  notFound();
}
