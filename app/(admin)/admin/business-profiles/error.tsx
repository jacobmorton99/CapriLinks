"use client";

import { Button } from "@/components/ui/button";

export default function ProfileReviewsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="page-shell"><div className="rounded-lg border border-red-200 bg-red-50 p-6"><h1 className="text-xl font-semibold text-red-900">Profile reviews could not be loaded</h1><p className="mt-2 text-sm text-red-700">No review decision or activation change was made.</p><Button className="mt-4" onClick={reset}>Try again</Button></div></div>;
}
