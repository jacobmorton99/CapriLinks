import { PageHeading } from "@/components/page-heading";
import { ProfileReviewAgentQueueTable } from "@/components/profile-review-agent-queue-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getProfileReviewAgentRunQueue } from "@/lib/profile-review-agent/admin-queries";

export default async function ProfileReviewAgentQueuePage() {
  const runs = await getProfileReviewAgentRunQueue();

  const blockerCount = runs.filter((run) => run.recommendedResult === "changes_required").length;
  const staleCount = runs.filter((run) => run.isStale).length;
  const activeCount = runs.filter((run) => run.status === "queued" || run.status === "running").length;

  return (
    <div className="page-shell">
      <PageHeading
        title="Profile Review Agent"
        description="Advisory-only findings from the automated profile reviewer. This surface never approves or rejects a Business AI Profile — human review remains authoritative."
      />

      <section className="grid gap-4 md:grid-cols-3">
        <Card className="border-t-2 border-t-amber-400">
          <CardHeader>
            <CardDescription>Runs with blockers</CardDescription>
            <CardTitle className="text-3xl text-amber-600">{blockerCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Queued or running</CardDescription>
            <CardTitle className="text-3xl">{activeCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Stale (superseded revision)</CardDescription>
            <CardTitle className="text-3xl">{staleCount}</CardTitle>
          </CardHeader>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Run queue</CardTitle>
          <CardDescription>Most recently queued runs appear first.</CardDescription>
        </CardHeader>
        <CardContent className="px-0 pb-0">
          <ProfileReviewAgentQueueTable runs={runs} />
        </CardContent>
      </Card>
    </div>
  );
}
