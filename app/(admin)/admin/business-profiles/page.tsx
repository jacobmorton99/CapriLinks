import Link from "next/link";
import { ArrowRight, FileCheck2 } from "lucide-react";

import { PageHeading } from "@/components/page-heading";
import { ActionNotice } from "@/components/action-notice";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getProfileReviewQueue } from "@/lib/profile";

const successMessages: Record<string, string> = {
  approved: "Profile revision approved. It is now pending manual activation.",
  rejected: "Profile revision rejected and returned with the required reason."
};

export default async function BusinessProfileReviewsPage({
  searchParams
}: {
  searchParams: Promise<{ success?: string }>;
}) {
  const { success } = await searchParams;
  const reviews = await getProfileReviewQueue();

  return (
    <div className="page-shell">
      <PageHeading
        title="Business Profile Reviews"
        description="Review submitted Business AI Profile revisions before managed activation."
      />

      <ActionNotice message={success ? successMessages[success] : null} />

      <section className="grid gap-4 md:grid-cols-3">
        <Card className="border-t-2 border-t-amber-400">
          <CardHeader>
            <CardDescription>Waiting for review</CardDescription>
            <CardTitle className="text-3xl text-amber-600">{reviews.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Submitted today</CardDescription>
            <CardTitle className="text-3xl">
              {reviews.filter((r) => r.submittedAt && new Date(r.submittedAt).toDateString() === new Date().toDateString()).length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Oldest pending</CardDescription>
            <CardTitle className="text-lg">
              {reviews[0]?.submittedAt
                ? new Date(reviews[0].submittedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Review Queue</CardTitle>
          <CardDescription>Oldest submissions appear first.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {reviews.length > 0 ? (
            reviews.map((review) => (
              <div
                key={review.id}
                className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4 transition-colors hover:bg-slate-50 md:grid-cols-[1fr_140px_auto] md:items-center"
              >
                <div>
                  <p className="font-semibold text-slate-900">{review.businessName}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {review.organizationName} · {review.locationName} · Version {review.versionNumber}
                    {review.submittedAt && (
                      <> · Submitted {new Date(review.submittedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</>
                    )}
                  </p>
                </div>
                <StatusBadge value="in review" />
                <Button asChild size="sm">
                  <Link href={`/admin/business-profiles/${review.id}`}>
                    Review
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </Button>
              </div>
            ))
          ) : (
            <div className="py-14 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                <FileCheck2 className="h-6 w-6 text-slate-400" aria-hidden />
              </div>
              <p className="mt-3 font-medium text-slate-600">No profiles waiting for review.</p>
              <p className="mt-1 text-sm text-muted-foreground">New submissions will appear here.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
