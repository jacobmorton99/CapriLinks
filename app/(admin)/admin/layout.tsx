import { AdminShell } from "@/components/admin-shell";
import { adminNavigation, hasAdminCapability, type PlatformRole } from "@/lib/auth/admin-permissions";
import { createClient } from "@/lib/supabase/server";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  const { data: assignments } = authData.user
    ? await supabase.from("user_platform_roles").select("role").eq("user_id", authData.user.id)
    : { data: [] };
  const roles = (assignments ?? []).map((assignment) => assignment.role as PlatformRole);
  const navigation = adminNavigation.filter((item) => hasAdminCapability(roles, item.capability));
  return <AdminShell navigation={navigation}>{children}</AdminShell>;
}
