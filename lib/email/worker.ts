import "server-only";

import { claimEmailBatch, releaseExpiredLeases } from "./outbox";
import { dispatchOutboxItem } from "./dispatch";
import type { EmailWorkerOutcome } from "./types";

export async function processEmailOutbox(batchSize = 10): Promise<EmailWorkerOutcome[]> {
  // Reclaim any leases that expired before the previous worker could complete
  await releaseExpiredLeases();

  const items = await claimEmailBatch(batchSize, 300);
  if (items.length === 0) return [];

  // Process each item sequentially to avoid exhausting provider rate limits
  const outcomes: EmailWorkerOutcome[] = [];
  for (const item of items) {
    try {
      const outcome = await dispatchOutboxItem(item);
      outcomes.push(outcome);
    } catch (err) {
      // Unexpected error in the dispatch layer — item lease will expire and be reclaimed
      outcomes.push({
        outboxId: item.id,
        status:   "failed",
        error:    err instanceof Error ? err.message : "Unexpected worker error"
      });
    }
  }

  return outcomes;
}
