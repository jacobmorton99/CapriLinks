import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const allowedPaths = new Set(["/business-ai-profile", "/get-started", "/reset-password", "/activation", "/onboarding", "/admin", "/admin/business-profiles"]);
const invitationPathPattern = /^\/invitations\/[0-9a-f]{64}$/;

function safeNextPath(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/business-ai-profile";
  const path = value.split("?")[0];
  return allowedPaths.has(path) || invitationPathPattern.test(path) ? value : "/business-ai-profile";
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Write audit event for successful session established via callback link.
      // next=/get-started means email confirmation; next=/reset-password means
      // password reset flow — both actions produce a valid session.
      if (data.session?.user) {
        try {
          const admin = createAdminClient();
          const action = next === "/reset-password" ? "auth.password_reset_session" : "auth.login";
          await admin.from("audit_logs").insert({
            actor_user_id: data.session.user.id,
            action,
            entity_type: "user",
            entity_id: data.session.user.id,
            metadata: { method: "email_link", next }
          });
        } catch {
          // Audit failure must never block the redirect
        }
      }
      return NextResponse.redirect(new URL(next, request.url));
    }
  }

  return NextResponse.redirect(new URL("/login?error=auth_callback", request.url));
}
