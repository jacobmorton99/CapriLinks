import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function ProfileReviewNotFound() {
  return <div className="page-shell"><div className="rounded-lg border bg-white p-6"><h1 className="text-xl font-semibold">Profile revision not found</h1><p className="mt-2 text-sm text-slate-600">It may have been removed or is outside your platform access.</p><Button asChild className="mt-4"><Link href="/admin/business-profiles">Return to review queue</Link></Button></div></div>;
}
