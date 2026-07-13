import { notFound } from "next/navigation";

// Pro+ is contact-gated and its executable workflow/entitlement path is not
// launch-ready. Keep the legacy route non-discoverable and fail closed until
// a location-scoped, reviewed Pro+ activation can be proven.
export default function AiBusinessOperationsPage() {
  notFound();
}
