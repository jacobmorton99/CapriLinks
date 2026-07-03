-- Phase 5.5: Website Knowledge / Firecrawl Foundation — crawl jobs.
-- website_crawl_jobs tracks a customer-submitted URL for website knowledge
-- ingestion. The actual crawling is provider-driven (noop in Phase 5.5,
-- Firecrawl in Phase 5.6+). No content from a crawl job ever reaches
-- ai_knowledge_sources until admin review approves individual pages
-- (see 202606260003_website_crawl_pages.sql).

create table public.website_crawl_jobs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null,
  website_url text not null,
  crawl_status public.website_crawl_status not null default 'pending',
  review_status public.website_crawl_review_status not null default 'needs_review',
  submitted_by uuid references auth.users(id) on delete set null,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  error_message text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint website_crawl_jobs_location_tenant_fk foreign key (location_id, organization_id)
    references public.locations(id, organization_id),
  constraint website_crawl_jobs_url_not_blank
    check (nullif(trim(website_url), '') is not null)
);

-- At most one non-terminal job per location at a time. Terminal = failed or
-- rejected. A new submission is blocked while any pending/processing/completed
-- job exists for the same location.
create unique index website_crawl_jobs_one_active_per_location_idx
  on public.website_crawl_jobs(location_id)
  where crawl_status in ('pending', 'processing', 'completed');

create index website_crawl_jobs_location_idx on public.website_crawl_jobs(location_id);
create index website_crawl_jobs_org_idx on public.website_crawl_jobs(organization_id);

create trigger set_website_crawl_jobs_updated_at
  before update on public.website_crawl_jobs
  for each row execute function public.set_updated_at();

alter table public.website_crawl_jobs enable row level security;

-- Owners and admins can read their own location's crawl jobs (status + URL only;
-- error_message is included to show why a crawl failed, not confidential).
create policy website_crawl_jobs_location_read on public.website_crawl_jobs for select
  using (public.can_access_location(location_id));

revoke insert, update, delete on public.website_crawl_jobs from authenticated;
grant select on public.website_crawl_jobs to authenticated;
grant all privileges on public.website_crawl_jobs to service_role;

-- ─── PUBLIC RPC: SUBMIT A WEBSITE CRAWL JOB ─────────────────────────────────
-- Owner/admin of the organization submits a website URL for crawling.
-- This is additive only — it never touches ai_knowledge_sources. The actual
-- crawl and the approval workflow are admin-only operations.
create or replace function public.submit_website_crawl(
  target_location_id uuid,
  website_url text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_organization_id uuid;
  v_user_id uuid;
  v_job_id uuid;
  v_clean_url text;
begin
  v_user_id := auth.uid();
  if v_user_id is null then raise exception 'Authentication required'; end if;

  v_clean_url := nullif(trim(website_url), '');
  if v_clean_url is null then raise exception 'Website URL is required'; end if;

  select organization_id into v_organization_id
  from public.locations where id = target_location_id;
  if v_organization_id is null then raise exception 'Location not found'; end if;

  if not public.has_organization_capability(v_organization_id, target_location_id, 'change_settings') then
    raise exception 'Owner or admin access required to submit a website crawl';
  end if;

  -- Block if an active (non-terminal) job already exists.
  if exists (
    select 1 from public.website_crawl_jobs
    where location_id = target_location_id
      and crawl_status in ('pending', 'processing', 'completed')
  ) then
    raise exception 'A crawl job for this location is already active. Wait for it to complete or have it rejected before submitting a new one.';
  end if;

  insert into public.website_crawl_jobs (organization_id, location_id, website_url, submitted_by)
  values (v_organization_id, target_location_id, v_clean_url, v_user_id)
  returning id into v_job_id;

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata
  ) values (
    v_organization_id, target_location_id, v_user_id,
    'website_crawl.submitted', 'website_crawl_job', v_job_id,
    jsonb_build_object('website_url', v_clean_url)
  );

  return jsonb_build_object('status', 'submitted', 'job_id', v_job_id);
end;
$$;

revoke all on function public.submit_website_crawl(uuid, text) from public, anon;
grant execute on function public.submit_website_crawl(uuid, text) to authenticated;

-- ─── ADMIN RPC: REJECT A CRAWL JOB ─────────────────────────────────────────
-- Platform admin or operations may reject an entire crawl job (spam, wrong URL,
-- policy violation). All unreviewed pages in the job are also rejected.
-- Previously individually-approved pages are left as-is (they remain in
-- ai_knowledge_sources and must be rejected individually if needed).
create or replace function public.reject_website_crawl_job(target_job_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.website_crawl_jobs;
  v_reviewer_id uuid;
begin
  v_reviewer_id := auth.uid();
  if v_reviewer_id is null then raise exception 'Authentication required'; end if;

  if not public.has_platform_role(
    array['platform_admin', 'operations']::public.platform_role[]
  ) then
    raise exception 'Platform admin or operations role required to reject crawl jobs';
  end if;

  select * into v_job from public.website_crawl_jobs where id = target_job_id;
  if v_job.id is null then raise exception 'Crawl job not found'; end if;

  update public.website_crawl_jobs
  set crawl_status = 'rejected', review_status = 'rejected',
      reviewed_by = v_reviewer_id, reviewed_at = now(), updated_at = now()
  where id = target_job_id;

  -- Reject all pages that haven't been individually reviewed yet.
  update public.website_crawl_pages
  set review_status = 'rejected', approved_for_ai = false, updated_at = now()
  where job_id = target_job_id
    and review_status = 'needs_review';

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata
  ) values (
    v_job.organization_id, v_job.location_id, v_reviewer_id,
    'website_crawl.job_rejected', 'website_crawl_job', target_job_id,
    jsonb_build_object('website_url', v_job.website_url)
  );

  return jsonb_build_object('status', 'rejected');
end;
$$;

revoke all on function public.reject_website_crawl_job(uuid) from public, anon;
grant execute on function public.reject_website_crawl_job(uuid) to authenticated;
