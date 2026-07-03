-- Phase 5.5: Website Knowledge / Firecrawl Foundation — extracted pages.
-- website_crawl_pages holds individual pages discovered by a crawl job.
-- REVIEW-BEFORE-USE: approved_for_ai defaults to false and can only be set to
-- true via review_crawl_page (admin RPC below). Direct mutations from
-- authenticated are revoked. No crawl page content reaches ai_knowledge_sources
-- until an admin explicitly approves it.

create table public.website_crawl_pages (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.website_crawl_jobs(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null,
  page_url text not null,
  title text,
  extracted_text text,
  content_hash text,
  page_status public.website_crawl_page_status not null default 'pending',
  review_status public.website_crawl_review_status not null default 'needs_review',
  approved_for_ai boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint website_crawl_pages_location_tenant_fk foreign key (location_id, organization_id)
    references public.locations(id, organization_id),
  constraint website_crawl_pages_url_not_blank
    check (nullif(trim(page_url), '') is not null)
);

create index website_crawl_pages_job_idx on public.website_crawl_pages(job_id);
create index website_crawl_pages_location_idx on public.website_crawl_pages(location_id);
create index website_crawl_pages_approved_idx on public.website_crawl_pages(location_id)
  where approved_for_ai = true;

create trigger set_website_crawl_pages_updated_at
  before update on public.website_crawl_pages
  for each row execute function public.set_updated_at();

alter table public.website_crawl_pages enable row level security;

-- Customers can read their own location's pages (title/URL/status only; raw
-- extracted_text is never surfaced to customers — only to admin reviewers via
-- the service-role client in lib/admin/ai-front-desk-crawl-queries.ts).
create policy website_crawl_pages_location_read on public.website_crawl_pages for select
  using (public.can_access_location(location_id));

revoke insert, update, delete on public.website_crawl_pages from authenticated;
grant select on public.website_crawl_pages to authenticated;
grant all privileges on public.website_crawl_pages to service_role;

-- ─── INTERNAL: RE-SYNC CONSOLIDATED WEBSITE KNOWLEDGE SOURCE ────────────────
-- Called from review_crawl_page after any approve/reject action.
-- Idempotent: archives the existing active (location, website_knowledge, website)
-- row and inserts a new consolidated one reflecting all currently approved pages.
-- If zero pages are approved, only the archive step runs (no insert).
create or replace function public.sync_location_website_knowledge(
  target_organization_id uuid,
  target_location_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_approved_count integer;
  v_website_url text;
  v_crawl_job_id uuid;
  v_knowledge_id uuid;
begin
  -- Count all approved pages for this location (across any crawl job).
  select count(*) into v_approved_count
  from public.website_crawl_pages
  where location_id = target_location_id
    and approved_for_ai = true;

  -- Archive any existing active website knowledge source row.
  update public.ai_knowledge_sources
  set status = 'archived', updated_at = now()
  where location_id = target_location_id
    and origin = 'website'
    and source_type = 'website_knowledge'
    and status = 'active';

  if v_approved_count = 0 then
    return null; -- No approved pages → no active knowledge source row.
  end if;

  -- Derive the crawl job URL from the most recent job that has approved pages.
  select wj.website_url, wj.id
  into v_website_url, v_crawl_job_id
  from public.website_crawl_jobs wj
  inner join public.website_crawl_pages wp on wp.job_id = wj.id
  where wp.location_id = target_location_id
    and wp.approved_for_ai = true
  order by wj.created_at desc
  limit 1;

  insert into public.ai_knowledge_sources (
    organization_id, location_id, source_type, origin,
    title, summary, content, source_reference,
    priority, status, health, approved_for_ai, last_reviewed_at, metadata
  ) values (
    target_organization_id, target_location_id, 'website_knowledge', 'website',
    'Website Knowledge — ' || coalesce(v_website_url, 'website'),
    v_approved_count || ' page(s) approved from ' || coalesce(v_website_url, 'website'),
    jsonb_build_object(
      'website_url', v_website_url,
      'approved_page_count', v_approved_count,
      'crawl_job_id', v_crawl_job_id
    ),
    v_website_url,
    30, 'active', 'ready', true, now(),
    jsonb_build_object('item_count', v_approved_count)
  )
  returning id into v_knowledge_id;

  return v_knowledge_id;
end;
$$;

revoke all on function public.sync_location_website_knowledge(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.sync_location_website_knowledge(uuid, uuid) to service_role;

-- ─── ADMIN RPC: REVIEW A CRAWL PAGE ─────────────────────────────────────────
-- Platform admin/operations/support may approve or reject individual extracted
-- pages. Approving sets approved_for_ai = true and triggers a re-sync of the
-- consolidated ai_knowledge_sources row for this location's website knowledge.
-- Rejecting removes approved_for_ai and re-syncs (removing this page from the
-- count, potentially archiving the knowledge source if no pages remain approved).
-- This is the ONLY code path that sets approved_for_ai = true — direct table
-- mutations are revoked from authenticated users above.
create or replace function public.review_crawl_page(
  target_page_id uuid,
  review_action text  -- 'approve' or 'reject'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_page public.website_crawl_pages;
  v_reviewer_id uuid;
  v_knowledge_id uuid;
begin
  v_reviewer_id := auth.uid();
  if v_reviewer_id is null then raise exception 'Authentication required'; end if;

  if not public.has_platform_role(
    array['platform_admin', 'operations', 'support']::public.platform_role[]
  ) then
    raise exception 'Platform admin, operations, or support role required to review crawl pages';
  end if;

  if review_action not in ('approve', 'reject') then
    raise exception 'review_action must be ''approve'' or ''reject''';
  end if;

  select * into v_page from public.website_crawl_pages where id = target_page_id;
  if v_page.id is null then raise exception 'Page not found'; end if;

  if review_action = 'approve' then
    update public.website_crawl_pages
    set review_status = 'approved', approved_for_ai = true, updated_at = now()
    where id = target_page_id;

    v_knowledge_id := public.sync_location_website_knowledge(
      v_page.organization_id, v_page.location_id
    );

    insert into public.audit_logs (
      organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata
    ) values (
      v_page.organization_id, v_page.location_id, v_reviewer_id,
      'website_crawl.page_approved', 'website_crawl_page', target_page_id,
      jsonb_build_object('page_url', v_page.page_url, 'knowledge_source_id', v_knowledge_id)
    );

    return jsonb_build_object('status', 'approved', 'knowledge_source_id', v_knowledge_id);

  else  -- reject
    -- If previously approved, flip it back then re-sync (will decrement count).
    update public.website_crawl_pages
    set review_status = 'rejected', approved_for_ai = false, updated_at = now()
    where id = target_page_id;

    v_knowledge_id := public.sync_location_website_knowledge(
      v_page.organization_id, v_page.location_id
    );

    insert into public.audit_logs (
      organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata
    ) values (
      v_page.organization_id, v_page.location_id, v_reviewer_id,
      'website_crawl.page_rejected', 'website_crawl_page', target_page_id,
      jsonb_build_object('page_url', v_page.page_url)
    );

    return jsonb_build_object('status', 'rejected');
  end if;
end;
$$;

revoke all on function public.review_crawl_page(uuid, text) from public, anon;
grant execute on function public.review_crawl_page(uuid, text) to authenticated;
