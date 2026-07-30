"use server";

import { createClient } from "@/lib/supabase/server";
import {
  parseProfileReviewRuntimeConfiguration
} from "@/lib/profile-review-agent/contract.mjs";

export type ProfileReviewRerunActionState = {
  message: string;
  error: boolean;
  runId?: string;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Phase 3A exposes only the authorized server action. No admin UI is added.
// The stable manual_request_id must be generated when a future form is
// rendered and reused for retries; this action never creates a fresh ID.
export async function requestProfileReviewAgentRerunAction(
  _previous: ProfileReviewRerunActionState,
  formData: FormData
): Promise<ProfileReviewRerunActionState> {
  const runId = String(formData.get("run_id") ?? "");
  const manualRequestId = String(
    formData.get("manual_request_id") ?? ""
  );
  const reason = String(formData.get("reason") ?? "").trim();

  if (!UUID_PATTERN.test(runId) || !UUID_PATTERN.test(manualRequestId)) {
    return {
      message: "The Profile Review Agent rerun request is invalid.",
      error: true
    };
  }
  if (!reason || reason.length > 2000) {
    return {
      message: "Provide a rerun reason between 1 and 2000 characters.",
      error: true
    };
  }

  const configuration = parseProfileReviewRuntimeConfiguration(
    process.env
  );
  if (!configuration.valid || !configuration.appGateEnabled) {
    return {
      message: "Profile Review Agent shadow execution is disabled.",
      error: true
    };
  }

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) {
    return { message: "Authentication required.", error: true };
  }

  const { data: allowed, error: capabilityError } =
    await supabase.rpc("has_admin_capability", {
      required_capability: "profile_review_agent_manage"
    });
  if (capabilityError || !allowed) {
    return {
      message: "Profile Review Agent management access is required.",
      error: true
    };
  }

  const { data, error } = await supabase.rpc(
    "request_profile_review_agent_rerun",
    {
      target_run_id: runId,
      target_manual_request_id: manualRequestId,
      reason
    }
  );
  if (error || typeof data !== "string" || !UUID_PATTERN.test(data)) {
    return {
      message: "The Profile Review Agent rerun could not be requested.",
      error: true
    };
  }

  return {
    message: "Profile Review Agent rerun queued in shadow mode.",
    error: false,
    runId: data
  };
}
