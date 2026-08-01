import { notFound } from "next/navigation";

// Integrations are scoped Pro/Enterprise work, not a generic customer capability.
// Do not expose a placeholder that implies CRM/calendar/payment connections.
export default function IntegrationsPage() {
  notFound();
}
