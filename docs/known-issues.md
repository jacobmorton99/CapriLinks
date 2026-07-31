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

## `caprilinks-design-system.test.mjs` homepage tests fail on current main

**Discovered:** 2026-07-30, while running the full repository regression suite as part of the Profile Review Agent Phase 5 follow-up work (credential-gating correction, commit `9ce898d`; a second, related failure appeared by the time the accessibility-audit follow-up ran the same suite again, same day). Confirmed pre-existing and unrelated both times: reproduces on untouched `main` with no Profile Review Agent changes present, not introduced by `9ce898d`, the accessibility-audit commit, or Phase 5 (`d518078`).

**Reproduction:**

```bash
node --test tests/caprilinks-design-system.test.mjs
```

```
✖ homepage keeps the conversion-focused CapriLinks customer sequence
  AssertionError: Three packages, pick what fits must appear in the approved page order
✖ homepage preserves the approved rounded editorial geometry, centered wordmark detail, and one package CTA
```

**Cause:** The first test asserts that the literal string `"Three packages, pick what fits"` appears in `app/page.tsx` between the `homepage-product-definition` test id and `id="profile"`. That string is currently absent from `app/page.tsx` entirely (`grep` confirms zero matches). The second test appeared between the two follow-up items' verification runs, without this repo session touching `app/page.tsx` in between — both are consistent with the in-progress homepage/brand redesign work already present in the working tree actively changing this page's copy and structure, while these tests still assert the prior approved sequence/geometry.

**Why not fixed here:** Out of scope for every Profile Review Agent Phase 5 follow-up item (accessibility audit, credential-gating correction). Fixing it requires a product decision on the homepage redesign's final approved copy and layout — either restore the exact approved version, or update these tests to match whatever is newly approved — neither of which belongs in a Profile Review Agent commit.

## Admin console sidebar text fails WCAG AA color contrast

**Discovered:** 2026-07-30, running the full `@axe-core/playwright` accessibility audit added for Profile Review Agent Phase 5 follow-up backlog item 1 (`docs/architecture/profile-review-agent/phase-5-followup-backlog-2026-07-30.md`). Present on every admin page, not introduced by and not specific to Profile Review Agent — its own new pages just happened to be the first place this audit ran.

**Reproduction:** load any `/admin/*` page as `platform_admin` and run an axe scan (e.g. `npx playwright test tests/e2e/profile-review-agent-admin.spec.ts`, which documents this as an accepted exception rather than failing on it).

**Symptom:** two `color-contrast` violations in `components/admin-shell.tsx`'s sidebar:
- `text-[#716d66]` ("Internal console" / "Restricted operations console" captions) on the sidebar's black background: 4.08:1, needs 4.5:1.
- `text-[#3d362e]` (the nav group headers — "Operations", "AI Workers", "Tenants", "Support") on the same background: 1.76:1, needs 4.5:1 — a significant gap, not a rounding-error miss.

**Why not fixed here:** `admin-shell.tsx` is the shared shell for every admin page, not something Phase 5 owns. Changing these colors is a visual change to the entire admin console's sidebar, well beyond a Profile Review Agent accessibility audit's scope.

**Suggested real fix (not yet done):** Replace both with the already-compliant `--muted-foreground` token (already proven in this same audit to pass contrast, see the evidence-label fix in `components/profile-review-agent-run-detail.tsx`), or a purpose-picked lighter color, reviewed against the admin console's actual visual design rather than patched in isolation.

## "Destructive" status badge variant fails WCAG AA color contrast

**Discovered:** 2026-07-30, same axe audit as above. Present anywhere a `failed`/`cancelled`-style status renders via `components/ui/badge.tsx`'s `destructive` variant (`text-destructive` on `bg-destructive/10`) — not specific to Profile Review Agent.

**Reproduction:** load any page showing a `failed` or `cancelled` status pill (e.g. `/admin/profile-review-agent`, whose queue table renders exactly this) and run an axe scan.

**Symptom:** `color-contrast` violation — `text-destructive` (`#8d6449`) on the ~10%-opacity destructive background over the dark theme (effectively `#18140f`): 3.53:1, needs 4.5:1.

**Why not fixed here:** `components/ui/badge.tsx` is a foundational, application-wide UI primitive. Its `destructive` variant is used for every failed/error/cancelled state across the whole app, not just Profile Review Agent's queue and run-detail pages — retuning it is a design-system change, not a Phase 5 fix.

**Suggested real fix (not yet done):** Lighten `text-destructive` (or darken/increase the opacity of `bg-destructive`) enough to clear 4.5:1 against the dark theme, verified across every surface that uses the `destructive` badge variant, not just Profile Review Agent's.

**Suggested real fix (not yet done):** Once the homepage redesign's copy is finalized and approved, update either `app/page.tsx` (to restore/include the approved phrase in sequence) or `tests/caprilinks-design-system.test.mjs` (to assert the newly approved sequence instead) — whichever direction the redesign approval actually goes. Do not silently loosen or delete this assertion; it exists to lock a reviewed conversion sequence in place.

## `GUARANTEE_PATTERN` may be too narrow for realistic business guarantee language

**Discovered:** 2026-07-31, during the Phase 6B-R4 live-verification investigation (`lib/profile-review-agent/rules.mjs`'s `containsUnsupportedAbsoluteGuarantee`, used by `output.mjs`'s `unsupported_absolute_guarantee` semantic check). A live OpenAI call correctly identified a synthetic profile's pricing language as an unsupported absolute guarantee and selected the correct code with a valid taxonomy pairing (confirming the Phase 6B-R3 fix works), but the finding still failed validation because the underlying profile wording didn't match `GUARANTEE_PATTERN`'s specific recognized phrases.

**Symptom:** `GUARANTEE_PATTERN` only matches a narrow, specific set of phrasings: `100% guarantee(d)`, `guarantee(d) [arrival|same-day|fix|cure|coverage|reimbursement|assignment|the lowest price]`, `will definitely/always [cover|fix|cure|arrive]`, or `lowest price guaranteed`. Confirmed directly: `containsUnsupportedAbsoluteGuarantee("We always beat any competitor price, guaranteed.")` returns `false`, even though this phrasing reads as an absolute guarantee to a human reader (and did to the reviewing model, which flagged it correctly regardless of the local pattern's blind spot).

**Why not fixed here:** widening this pattern requires a broader, corpus-backed analysis of realistic business guarantee language (restoration/HVAC/plumbing marketing copy, customer-facing pricing pages, etc.) to determine what should and shouldn't trigger this check — not a one-off addition made just to force a specific synthetic test to pass. The Phase 6B-R4 follow-up correction deliberately used a fixture phrase already inside the recognized set (`"We guarantee the lowest price on every job."`) rather than expanding the pattern, per explicit instruction not to weaken or bypass `containsUnsupportedAbsoluteGuarantee` or any other semantic validator during that correction.

**Suggested real fix (not yet done):** collect a representative sample of real (or realistic) absolute-guarantee phrasings across all three verticals, evaluate `GUARANTEE_PATTERN`'s recall against them, and widen it deliberately and testably if warranted — as its own scoped product-quality item, not bundled with any Profile Review Agent phase or correction.

## Resolved: `caprilinks-logo-mark.png` was temporary brand artwork

**Discovered:** 2026-07-09, during a public-site design audit.

**Symptom:** The logo mark looks soft/muddy at edges rather than crisp, especially at small (nav) size.

**Cause:** `public/images/caprilinks-logo-mark.png` is a 1072×1392 raster PNG, not a vector. Direct pixel sampling through the edge confirms a gray drop-shadow is baked into the RGB content itself (fades gold → gray → transparent, not gold → transparent), not just a soft alpha-cutout artifact — consistent with the asset originating from an AI image generator or a quick non-vector export rather than a proper vector logo. Tried three alpha-threshold cleanup passes to strip the halo programmatically; none worked, because the shadow is baked into pixel color, not just alpha — any threshold aggressive enough to remove the gray also eats into the gold letterform edges.

**Why it mattered:** The temporary PNG could not provide the crisp, scalable identity required by the approved visual system.

**Resolution (2026-07-13):** The July 2026 identity board was locked as the official application direction. Active surfaces now use the deterministic `CapriLinksLogo` component and SVG assets in `public/brand/`; the temporary PNG is deprecated and no longer referenced by the application.

**Remaining external option:** Professionally mastered print/trademark source artwork can still be commissioned if that production need arises, but it is no longer an application design blocker.
