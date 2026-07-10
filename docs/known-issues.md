# Known Issues & Deferred Follow-ups

Tracked items that are known but deliberately out of scope for the work that discovered them — bugs and intentionally-deferred improvements alike. Each entry should include a reproduction (for bugs) or the scoping rationale (for deferred work), the affected migration/file, and any workaround found.

## `supabase db reset` fails from scratch at `202606160006_billing_foundation.sql`

**Discovered:** 2026-07-08, while validating the missed-call follow-up migration (`202606300001_missed_call_follow_up.sql`). Confirmed pre-existing and unrelated — migrations before and after it apply cleanly; only this file fails.

**Symptom:**

```
ERROR: unsafe use of new value "pending_payment" of enum type subscription_status (SQLSTATE 55P04)
At statement: 9
create unique index subscriptions_one_live_org_plan_idx
  on public.subscriptions(organization_id, billing_plan_id)
  where scope = 'organization'
    and billing_plan_id is not null
    and status in ('pending_payment', 'pending_activation', 'active', 'past_due', 'paused')
```

**Cause:** The migration adds `'pending_payment'` to the `subscription_status` enum with `ALTER TYPE ... ADD VALUE`, then uses that new value in an index predicate later in the same file. Postgres disallows using a newly added enum value before the transaction that added it has committed. The Supabase CLI applies each migration file as a single transaction, so this always fails on a clean `db reset`.

**Why not fixed here:** Out of scope for the missed-call MVP. Also risky to touch without checking how the hosted/production database actually ended up with this schema — it's possible the hosted migration was applied in a way that avoided this (e.g., one statement at a time via the dashboard SQL editor), and a same-file fix needs to account for that history, not just local dev.

**Workaround (used successfully to validate later migrations locally):** Apply migrations individually via `psql` instead of the CLI's transactional reset, which autocommits per statement and sidesteps the transaction boundary:

```bash
docker exec -i <db-container> psql -U postgres -v ON_ERROR_STOP=1 < supabase/migrations/<file>.sql
```

repeated in filename order for every migration from `202606160006_billing_foundation.sql` onward, followed by `supabase/seed.sql` the same way. Local Postgres container for this project is `supabase_db_business-ai-control-center` (port 55322) — note there is also an unrelated `supabase_db_CC_PROJECT` container (port 54322) on the same machine; don't confuse the two.

**Suggested real fix (not yet done):** Split `202606160006_billing_foundation.sql` into two migration files at the enum-add boundary, or insert an explicit `commit;` between the `alter type ... add value` statement and the index that uses it, verified against both a fresh local reset and the hosted migration history.

## Missed-call follow-up SMS has no per-contact throttling

**Scoped out of:** `202606300001_missed_call_follow_up.sql` (missed-call MVP), approved and merged 2026-07-08.

**Current behavior:** Repeat missed calls from the same caller reuse one open `channel='phone'` conversation (that dedup was explicitly required), but each individual missed call still enqueues its **own** automated follow-up SMS. If a caller redials several times in a short window — e.g. their call keeps dropping, or they redial impatiently — the contact receives one near-identical "sorry we missed you" text per call.

**Why deferred:** Explicitly scoped out of the MVP by design (smallest-safe-implementation approach); not a regression, just an intentional gap. The dedup that exists (conversation-level) was the requirement; message-level throttling was not.

**Proposed fix:** Before enqueueing the follow-up in `ingest_missed_call`, check whether an automated (`sender_type = 'system'`) outbound message already exists for the same `contact_id` within a short window (suggested: 15–30 minutes) and skip the enqueue if so — the missed call itself should still always be logged and the conversation/notification still updated; only the follow-up SMS should be suppressed. Needs a product decision on the exact window and on whether the notification copy should note "follow-up already sent recently" versus staying silent.

## `caprilinks-logo-mark.png` is temporary brand artwork, not production-ready identity

**Discovered:** 2026-07-09, during a public-site design audit.

**Symptom:** The logo mark looks soft/muddy at edges rather than crisp, especially at small (nav) size.

**Cause:** `public/images/caprilinks-logo-mark.png` is a 1072×1392 raster PNG, not a vector. Direct pixel sampling through the edge confirms a gray drop-shadow is baked into the RGB content itself (fades gold → gray → transparent, not gold → transparent), not just a soft alpha-cutout artifact — consistent with the asset originating from an AI image generator or a quick non-vector export rather than a proper vector logo. Tried three alpha-threshold cleanup passes to strip the halo programmatically; none worked, because the shadow is baked into pixel color, not just alpha — any threshold aggressive enough to remove the gray also eats into the gold letterform edges.

**Why not fixed here:** Not fixable at the code/asset-processing level — needs either the original source file (if one exists, re-exported flat with no baked shadow) or a fresh vector mark. Out of scope for a code change; this is a design-asset problem, not a bug.

**Interim mitigation applied:** Removed the redundant CSS `drop-shadow` in `components/brand-logo.tsx` (`BrandMark`) that was stacking on top of the asset's own baked-in shadow, making it look muddier than necessary. This does not fix the underlying asset, only stops compounding it.

**Follow-up task:** Replace `public/images/caprilinks-logo-mark.png` with a clean SVG/vector logo asset once available (flat gold, no baked-in shadow — let the CSS handle any shadow if one is wanted). Until then, treat the current PNG as placeholder/temporary brand artwork, not final production identity. The mark concept (gold "CL" monogram with a small chain-link accent) is fine and doesn't need to change — only the execution/asset quality does.
