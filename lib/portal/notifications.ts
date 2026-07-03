import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getPortalQueryContext } from "@/lib/portal/context";
import { createPortalPage, decodePortalCursor, keysetFilter, normalizePageSize } from "@/lib/portal/pagination";

// Lightweight count for the nav badge — never throws, returns 0 on any failure.
export async function getUnreviewedNotificationCount(locationId: string, userId: string): Promise<number> {
  try {
    const supabase = await createClient();
    const { count } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("location_id", locationId)
      .or(`recipient_user_id.is.null,recipient_user_id.eq.${userId}`)
      .is("reviewed_at", null);
    return count ?? 0;
  } catch {
    return 0;
  }
}

export async function getNotificationsData(input: { cursor?: string; pageSize?: string }) {
  const { supabase, workspace, user } = await getPortalQueryContext();
  const pageSize = normalizePageSize(input.pageSize);
  const cursor = decodePortalCursor(input.cursor);

  let query = supabase
    .from("notifications")
    .select("id,type,title,detail,requires_review,reviewed_at,action_url,metadata,created_at")
    .eq("location_id", workspace.locationId)
    .or(`recipient_user_id.is.null,recipient_user_id.eq.${user.id}`)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pageSize + 1);
  if (cursor) query = query.or(keysetFilter("created_at", cursor));

  const [rowsResult, unreadResult] = await Promise.all([
    query,
    supabase.from("notifications").select("id", { count: "exact", head: true })
      .eq("location_id", workspace.locationId)
      .or(`recipient_user_id.is.null,recipient_user_id.eq.${user.id}`)
      .is("reviewed_at", null)
  ]);
  if (rowsResult.error) throw rowsResult.error;
  if (unreadResult.error) throw unreadResult.error;

  return {
    workspace,
    unreviewedCount: unreadResult.count ?? 0,
    page: createPortalPage(rowsResult.data ?? [], pageSize, (notification) => notification.created_at)
  };
}
