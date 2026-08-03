-- Minimal first-party conversion-funnel capture for the public website package
-- flow (Homepage -> Packages -> Worker expansion -> Package comparison ->
-- Package selection -> Account creation handoff). Anonymous, no PII. Written
-- only by the service-role admin client from app/api/analytics/funnel/route.ts
-- (same pattern as other system-generated artifacts in this codebase) — never
-- through a customer-facing RPC, so RLS stays enabled with no public policies.
create table if not exists public.website_funnel_events (
  id uuid primary key default gen_random_uuid(),
  event_name text not null check (event_name in ('packages_viewed', 'worker_expanded', 'package_selected', 'signup_started')),
  plan_slug text check (plan_slug is null or plan_slug in ('standard', 'pro', 'pro_plus')),
  worker_role_id text,
  path text,
  session_id text,
  created_at timestamptz not null default now()
);

create index if not exists website_funnel_events_event_name_idx on public.website_funnel_events (event_name, created_at desc);
create index if not exists website_funnel_events_session_id_idx on public.website_funnel_events (session_id);

alter table public.website_funnel_events enable row level security;
-- No policies: only the service-role admin client (which bypasses RLS) may read or write.
