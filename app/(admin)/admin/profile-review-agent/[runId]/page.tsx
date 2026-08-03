import { notFound } from "next/navigation";

import { PageHeading } from "@/components/page-heading";
import { ProfileReviewAgentRunDetailView } from "@/components/profile-review-agent-run-detail";
import { getProfileReviewAgentRunDetail } from "@/lib/profile-review-agent/admin-queries";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function ProfileReviewAgentRunDetailPage({
  params
}: {
  params: Promise<{ runId: string }>;
}) {
  const { runId } = await params;
  // A malformed/forged identifier must present identically to a real,
  // inaccessible one — a plain 404, never a distinguishing error.
  if (!UUID_PATTERN.test(runId)) notFound();

  const detail = await getProfileReviewAgentRunDetail(runId);
  if (!detail) notFound();

  return (
    <div className="page-shell">
      <PageHeading
        title={detail.run.businessName ?? "Profile Review Agent run"}
        description={`${detail.run.organizationName ?? "Organization"} — ${detail.run.locationName ?? "Location"} — Revision v${detail.run.revisionVersion}`}
      />
      <ProfileReviewAgentRunDetailView detail={detail} />
    </div>
  );
}
