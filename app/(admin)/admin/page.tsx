import { redirect } from "next/navigation";

import { getAdminLandingPath, type PlatformRole } from "@/lib/auth/admin-permissions";
import { createClient } from "@/lib/supabase/server";

export default async function AdminOverviewPage() {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) redirect("/admin/login");
  const { data: assignments } = await supabase
    .from("user_platform_roles")
    .select("role")
    .eq("user_id", authData.user.id);
  redirect(getAdminLandingPath((assignments ?? []).map((assignment) => assignment.role as PlatformRole)));
}
