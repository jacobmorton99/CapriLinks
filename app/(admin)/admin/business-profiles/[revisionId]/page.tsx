import { ActivationForm } from "@/components/activation-form";
import { ActionNotice } from "@/components/action-notice";
import { AdminReviewForm } from "@/components/admin-review-form";
import { PageHeading } from "@/components/page-heading";
import { ProfileReadOnly } from "@/components/profile-read-only";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActivationReadinessForAdmin } from "@/lib/admin/queries";
import { getProfileReviewDetail } from "@/lib/profile";

export default async function BusinessProfileReviewDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ revisionId: string }>;
  searchParams: Promise<{ success?: string }>;
}) {
  const { revisionId } = await params;
  const { success } = await searchParams;
  const [detail, activationReadiness] = await Promise.all([
    getProfileReviewDetail(revisionId),
    getActivationReadinessForAdmin(revisionId)
  ]);
  const { revision, profile, organization, location, activation, completeness } = detail;

  const canReview     = revision.status === "in_review";
  const activationPending = activation?.status === "activation_pending";
  const canActivate = activationPending && Boolean(profile) &&
    activationReadiness?.id === activation.id && activationReadiness.readyToActivate;

  return (
    <div className="page-shell">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeading
          title="Profile Review"
          description={`${organization?.name ?? "Organization"} — ${location?.name ?? "Location"} — Version ${revision.versionNumber}`}
        />
        <StatusBadge value={revision.status.replaceAll("_", " ")} />
      </div>

      <ActionNotice
        message={success === "activated" ? "Service marked live. Runtime services now use this approved revision." : null}
      />

      {/* Rejection notice */}
      {revision.rejectionReason && (
        <Card className="border-red-200 bg-red-50">
          <CardHeader>
            <CardTitle className="text-red-900">Rejection reason</CardTitle>
            <CardDescription className="text-red-700">{revision.rejectionReason}</CardDescription>
          </CardHeader>
        </Card>
      )}

      {/* Split layout: profile content (left) + sticky review panel (right) */}
      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        {/* Profile content */}
        <ProfileReadOnly revision={revision} />

        {/* Sticky right panel */}
        <div className="space-y-4 xl:sticky xl:top-7 xl:h-fit">
          {/* Submission metadata */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Submission details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <MetaRow label="Organization" value={organization?.name ?? "—"} />
              <MetaRow label="Location" value={location?.name ?? "—"} />
              <MetaRow label="Version" value={String(revision.versionNumber)} />
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Status</span>
                <StatusBadge value={revision.status.replaceAll("_", " ")} />
              </div>
              <MetaRow label="Profile completeness" value={`${completeness}%`} />
              {revision.submittedAt && (
                <MetaRow
                  label="Submitted"
                  value={new Date(revision.submittedAt).toLocaleDateString()}
                />
              )}
            </CardContent>
          </Card>

          {/* Review form — approve or reject */}
          {canReview && (
            <Card>
              <CardHeader>
                <CardTitle>Review Decision</CardTitle>
                <CardDescription>
                  Approval locks this revision and queues it for activation. Rejection returns it to the customer with your reason.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <AdminReviewForm revisionId={revision.id} />
              </CardContent>
            </Card>
          )}

          {/* Activation form — mark live */}
          {canActivate && profile && (
            <Card className="border-emerald-200">
              <CardHeader>
                <CardTitle>Manual Activation</CardTitle>
                <CardDescription>
                  This revision is approved and locked. Mark it live after completing operational checks.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ActivationForm profileId={profile.id} revisionId={revision.id} />
              </CardContent>
            </Card>
          )}

          {activationPending && !canActivate && (
            <Card className="border-amber-200 bg-amber-50">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-amber-900">Activation checks incomplete</CardTitle>
                <CardDescription className="text-amber-800">
                  Final activation stays locked until the exact paid package,
                  approved revision, configured phone destination, fresh
                  verification evidence, required consent confirmations, and
                  matching customer approval all pass review.
                </CardDescription>
              </CardHeader>
            </Card>
          )}

          {/* Approved but no activation record yet */}
          {!canReview && !activationPending && (
            <Card className="border-slate-200 bg-slate-50">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-slate-600">No action needed</CardTitle>
                <CardDescription>
                  This revision has been {revision.status.replaceAll("_", " ")} and no further action is required here.
                </CardDescription>
              </CardHeader>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-slate-800">{value}</span>
    </div>
  );
}
