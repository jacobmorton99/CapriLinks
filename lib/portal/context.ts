import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspace } from "@/lib/workspace";

export async function getPortalQueryContext() {
  const workspace = await getCurrentWorkspace();
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error("Authentication required");

  return {
    supabase,
    user: authData.user,
    workspace: workspace.current,
    workspaces: workspace.workspaces
  };
}
