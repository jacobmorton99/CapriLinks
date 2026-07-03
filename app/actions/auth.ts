"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Writes an auth.login audit event for the currently authenticated session.
// Called from client components after a successful signInWithPassword because the
// login RPC (signInWithPassword) runs entirely client-side and cannot write
// server-side audit events on its own.
// Swallows all errors: audit failure must never block a successful login.
export async function recordLoginAudit(): Promise<void> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const admin = createAdminClient();
    await admin.from("audit_logs").insert({
      actor_user_id: user.id,
      action: "auth.login",
      entity_type: "user",
      entity_id: user.id,
      metadata: { method: "password" }
    });
  } catch {
    // Audit failure must never break the login flow
  }
}
