-- Silent, advisory-only AI pre-screen storage for submitted profile revisions.
-- See lib/profile/prescreen.ts (orchestration entry point, called right after
-- submit_business_ai_profile_revision succeeds) and lib/profile-prescreen/*
-- (provider-neutral pre-screen engine). This column is purely informational:
-- it never gates submission, approval, or rejection, and nothing in the admin
-- review UI reads it yet (silent-mode pilot — see docs/known-issues.md and
-- the growth-bottlenecks memory for why). Written directly by system code via
-- the service-role admin client (same pattern as the crawl-job processor),
-- not through a customer-facing RPC, since this is a system-generated
-- artifact rather than a customer action.
alter table public.business_ai_profile_revisions
  add column if not exists ai_prescreen jsonb;
