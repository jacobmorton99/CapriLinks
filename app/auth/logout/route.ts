import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  const supabase = await createClient();

  // Capture the user ID before signOut clears the session
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const admin = createAdminClient();
      await admin.from("audit_logs").insert({
        actor_user_id: user.id,
        action: "auth.logout",
        entity_type: "user",
        entity_id: user.id,
        metadata: {}
      });
    }
  } catch {
    // Audit failure must never block logout
  }

  await supabase.auth.signOut();
  const response = NextResponse.redirect(new URL("/login", request.url), 303);
  response.cookies.delete("bacc_location_id");
  response.cookies.delete("bacc_dev_admin");
  response.cookies.delete("bacc_dev_customer");
  return response;
}
