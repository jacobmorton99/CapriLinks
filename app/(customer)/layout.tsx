import { CustomerShell } from "@/components/customer-shell";
import { getCustomerAccess } from "@/lib/access/customer-gate";
import { getUnreviewedNotificationCount } from "@/lib/portal/notifications";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspace } from "@/lib/workspace";

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  const workspace = await getCurrentWorkspace();
  const supabase  = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [access, unreviewedCount] = await Promise.all([
    getCustomerAccess(workspace.current.organizationId, workspace.current.locationId),
    user
      ? getUnreviewedNotificationCount(workspace.current.locationId, user.id)
      : Promise.resolve(0)
  ]);

  return (
    <CustomerShell workspace={workspace} access={access} unreviewedCount={unreviewedCount}>
      {children}
    </CustomerShell>
  );
}
