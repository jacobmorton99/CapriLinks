import { NextResponse } from "next/server";

import { isProfileReviewAgentCronAuthorized } from "@/lib/profile-review-agent/internal-auth";
import { processProfileReviewAgentBatch } from "@/lib/profile-review-agent/worker";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const DEFAULT_TIMEOUT_MS = 25_000;

// Overridable only for tests that need to force the abort path deterministically
// (there is no slow real-provider path to trigger it organically while both
// shadow gates and provider secrets remain unset, by design).
function resolveTimeoutMs() {
  const raw = process.env.PROFILE_REVIEW_AGENT_CRON_TIMEOUT_MS;
  const parsed = raw ? Number(raw) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TIMEOUT_MS;
}

// Every status runProfileReviewWorkerBatch/processProfileReviewClaim can
// return today (lib/profile-review-agent/runtime.mjs). Listed explicitly so
// this route can never silently invent a new outcome category.
const OUTCOME_STATUSES = [
  "succeeded",
  "failed",
  "cancelled",
  "interrupted",
  "duplicate_delivery",
  "persistence_unconfirmed"
] as const;
type OutcomeStatus = (typeof OUTCOME_STATUSES)[number];

export async function GET(request: Request) {
  // Authorization is checked before any worker/processing code runs. Importing
  // this module (and therefore worker.ts) has no side effect on its own --
  // no provider is constructed and no database connection opens at import
  // time -- but nothing from it is *invoked* until this check passes.
  if (!isProfileReviewAgentCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), resolveTimeoutMs());

  try {
    const workerId = `cron-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const results = await processProfileReviewAgentBatch(workerId, {
      signal: controller.signal
    });

    const outcomes = Object.fromEntries(
      OUTCOME_STATUSES.map((status) => [status, 0])
    ) as Record<OutcomeStatus, number>;
    for (const result of results) {
      const status = result.status;
      if (
        typeof status === "string" &&
        (OUTCOME_STATUSES as readonly string[]).includes(status)
      ) {
        outcomes[status as OutcomeStatus] += 1;
      }
    }

    // Bounded, operational-only response: a status, a count, and per-outcome
    // counts. Never the underlying run ids, findings, prompts, customer data,
    // or raw provider/configuration error detail.
    return NextResponse.json({
      ok: true,
      claimed: results.length,
      outcomes
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Profile Review Agent batch processing failed" },
      { status: 500 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
