import { notFound } from "next/navigation";

// Reporting stays hidden until real, reconciled Worker-performance data is
// available. This also keeps Performance Analyst out of the product surface.
export default function ReportsPage() {
  notFound();
}
