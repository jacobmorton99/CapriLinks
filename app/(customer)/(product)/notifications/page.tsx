import { Bell } from "lucide-react";
import Link from "next/link";

import { MarkAllReviewedButton, MarkReviewedButton } from "@/components/mark-reviewed-buttons";
import { PortalPageHeader } from "@/components/portal-page-header";
import { PortalPagination } from "@/components/portal/portal-pagination";
import { PortalEmptyState } from "@/components/portal/portal-states";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPortalDateTime, titleCase } from "@/lib/portal/format";
import { getNotificationsData } from "@/lib/portal/notifications";
import { portalPageHref } from "@/lib/portal/pagination";

export default async function NotificationsPage({
  searchParams
}: {
  searchParams: Promise<{ cursor?: string; pageSize?: string }>;
}) {
  const params = await searchParams;
  const data = await getNotificationsData(params);
  const nextHref = portalPageHref("/notifications", data.page.nextCursor, data.page.pageSize);

  return (
    <>
      <PortalPageHeader
        title="Notifications"
        description={`${data.unreviewedCount} unreviewed event${data.unreviewedCount === 1 ? "" : "s"} for ${data.workspace.locationName}.`}
        action={<MarkAllReviewedButton unreviewedCount={data.unreviewedCount} />}
      />

      <div className="page-shell-body">
        {data.page.items.length ? (
          <Card>
            <CardHeader>
              <CardTitle>Recent updates</CardTitle>
              <CardDescription>Newest operational events first.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.page.items.map((notification) => {
                const isUnreviewed = !notification.reviewed_at && notification.requires_review;

                const inner = (
                  <div className="flex flex-1 items-start gap-3">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${isUnreviewed ? "bg-primary/10 text-primary ring-1 ring-primary/35" : "bg-secondary text-muted-foreground"}`}>
                      <Bell className="h-4 w-4" aria-hidden />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{notification.title}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">{notification.detail}</p>
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        {formatPortalDateTime(notification.created_at)} - {titleCase(notification.type)}
                      </p>
                    </div>
                  </div>
                );

                const badge = (
                  <StatusBadge
                    value={
                      notification.reviewed_at
                        ? "Reviewed"
                        : notification.requires_review
                        ? "Needs Review"
                        : "New"
                    }
                  />
                );

                const reviewButton = !notification.reviewed_at ? (
                  <MarkReviewedButton notificationId={notification.id} />
                ) : null;

                return (
                  <div
                    key={notification.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      isUnreviewed
                        ? "border-primary/40 bg-primary/10 shadow-sm"
                        : "border-border bg-card"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      {notification.action_url ? (
                        <Link className="flex-1 min-w-0 transition-opacity hover:opacity-80" href={notification.action_url}>
                          {inner}
                        </Link>
                      ) : (
                        inner
                      )}
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        {badge}
                        {reviewButton}
                      </div>
                    </div>
                  </div>
                );
              })}
              <PortalPagination nextHref={nextHref} />
            </CardContent>
          </Card>
        ) : (
          <PortalEmptyState
            title="No notifications"
            description="Operational events requiring awareness will appear here."
          />
        )}
      </div>
    </>
  );
}
