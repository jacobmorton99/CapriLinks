"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import {
  parseProfileReviewRuntimeConfiguration
} from "@/lib/profile-review-agent/contract.mjs";

export type ProfileReviewRerunActionState = {
  message: string;
  error: boolean;
  runId?: string;
};

export type ProfileReviewDispositionActionState = {
  message: string;
  error: boolean;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DISPOSITION_VALUES = new Set(["accepted", "dismissed", "escalated"]);

// record_profile_review_agent_disposition is not present in the generated
// Supabase types for the same reason documented in
// lib/profile-review-agent/admin-queries.ts and database.ts — the generated
// types do not contain the Profile Review Agent's newer RPCs.
type DispositionRpcClient = {
  rpc(
    functionName: "record_profile_review_agent_disposition",
    args: Record<string, unknown>
  ): PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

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

  // requireSecrets: false is deliberate here. The OpenAI API key and safety
  // HMAC secret are only ever consumed at provider-dispatch time, inside the
  // worker (lib/profile-review-agent/runtime.mjs), which independently
  // rechecks both immediately before constructing a provider and is
  // unaffected by this option. The RPC this action calls does not read
  // either secret. This intentionally mirrors submitProfileRevisionForReview
  // (lib/profile-review-agent/submission.ts), which already lets the
  // automatic submission path enqueue based on appGateEnabled alone. The one
  // remaining difference from that path: automatic submission silently skips
  // queuing a run when configuration is incomplete, while this manual rerun
  // enqueues a run that will wait, unclaimed, until configuration is
  // complete and a worker claims it -- an intentional, operationally safe
  // difference, not an oversight.
  const configuration = parseProfileReviewRuntimeConfiguration(
    process.env,
    { requireSecrets: false }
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

// Records a human disposition (accept/dismiss/escalate) against one finding.
// This never approves or rejects the underlying Business AI Profile — it is
// purely an internal review annotation. The RPC itself independently
// re-checks profile_review_agent_manage and appends to the dedicated,
// append-only agent audit ledger; this action does not, and must not,
// perform any direct table write.
export async function recordProfileReviewAgentDispositionAction(
  _previous: ProfileReviewDispositionActionState,
  formData: FormData
): Promise<ProfileReviewDispositionActionState> {
  const runId = String(formData.get("run_id") ?? "");
  const findingId = String(formData.get("finding_id") ?? "");
  const disposition = String(formData.get("disposition") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  const supersedesDispositionId = String(
    formData.get("supersedes_disposition_id") ?? ""
  );

  if (!UUID_PATTERN.test(runId) || !UUID_PATTERN.test(findingId)) {
    return {
      message: "The Profile Review Agent disposition request is invalid.",
      error: true
    };
  }
  if (!DISPOSITION_VALUES.has(disposition)) {
    return {
      message: "Select accept, dismiss, or escalate.",
      error: true
    };
  }
  if (!note || note.length > 2000) {
    return {
      message: "Provide a note between 1 and 2000 characters.",
      error: true
    };
  }
  if (supersedesDispositionId && !UUID_PATTERN.test(supersedesDispositionId)) {
    return {
      message: "The Profile Review Agent disposition request is invalid.",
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

  const { error } = await (
    supabase as unknown as DispositionRpcClient
  ).rpc("record_profile_review_agent_disposition", {
    target_run_id: runId,
    target_finding_id: findingId,
    target_disposition: disposition,
    note,
    supersedes_disposition_id: supersedesDispositionId || null
  });
  if (error) {
    return {
      message: "The disposition could not be recorded.",
      error: true
    };
  }

  revalidatePath(`/admin/profile-review-agent/${runId}`);
  return {
    message:
      disposition === "escalated"
        ? "Finding escalated and recorded."
        : `Finding marked ${disposition} and recorded.`,
    error: false
  };
}
