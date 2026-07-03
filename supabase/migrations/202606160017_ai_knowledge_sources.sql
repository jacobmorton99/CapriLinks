-- Phase 5.2: AI Knowledge Source System.
-- Business AI Profile remains the single source of truth — every row here is
-- mechanically derived from a business_ai_profiles.approved_revision_id
-- snapshot. Nothing here ever reads a draft/in_review revision, so unapproved
-- profile content can never become AI-ready knowledge.
--
-- Health/status decisions are intentionally NOT finalized here: this table
-- stores raw facts (content, item_count) plus a generation-time snapshot
-- health. The canonical, tested health computation (including the "stale"
-- overlay, which depends on "now") lives in
-- lib/ai-front-desk/knowledge-policy.mjs and is recomputed at read time.

-- ─── ENUMS ──────────────────────────────────────────────────────────────────

create type public.ai_knowledge_source_type as enum (
  'business_identity',
  'services',
  'hours',
  'service_area',
  'faqs',
  'policies',
  'staff_directory',
  'communication_rules',
  'escalation_rules',
  'lead_qualification_rules',
  'website_knowledge'
);

-- Conflict-resolution tier (requirement: approved profile > manual entries >
-- approved website knowledge > imported/secondary). Only 'business_ai_profile'
-- is ever produced in this phase; the others are placeholders for Phase 5.5+.
create type public.ai_knowledge_source_origin as enum (
  'business_ai_profile',
  'manual',
  'website',
  'imported'
);

create type public.ai_knowledge_source_status as enum (
  'active',
  'archived'
);

create type public.ai_knowledge_health as enum (
  'missing',
  'incomplete',
  'needs_review',
  'ready',
  'stale'
);

-- ─── TABLE ──────────────────────────────────────────────────────────────────

create table public.ai_knowledge_sources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null,
  source_type public.ai_knowledge_source_type not null,
  origin public.ai_knowledge_source_origin not null default 'business_ai_profile',
  title text not null,
  summary text,
  content jsonb not null default '{}'::jsonb,
  source_reference text,
  profile_revision_id uuid references public.business_ai_profile_revisions(id) on delete set null,
  priority integer not null default 10,
  status public.ai_knowledge_source_status not null default 'active',
  health public.ai_knowledge_health not null default 'missing',
  approved_for_ai boolean not null default false,
  last_reviewed_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_knowledge_sources_location_tenant_fk foreign key (location_id, organization_id)
    references public.locations(id, organization_id),
  constraint ai_knowledge_sources_title_not_blank check (nullif(trim(title), '') is not null)
);

-- One active row per (location, source_type, origin) — lets a higher-priority
-- origin (e.g. a future manual override) coexist with the profile-derived row
-- for the same type without clobbering it. Many archived rows may accumulate
-- for audit history.
create unique index ai_knowledge_sources_one_active_per_origin_idx
on public.ai_knowledge_sources(location_id, source_type, origin)
where status = 'active';

create index ai_knowledge_sources_location_status_idx
on public.ai_knowledge_sources(location_id, status);

create trigger set_ai_knowledge_sources_updated_at before update on public.ai_knowledge_sources
for each row execute function public.set_updated_at();

alter table public.ai_knowledge_sources enable row level security;

create policy ai_knowledge_sources_location_read on public.ai_knowledge_sources for select
using (public.can_access_location(location_id));

revoke insert, update, delete on public.ai_knowledge_sources from authenticated;
grant select on public.ai_knowledge_sources to authenticated;
grant all privileges on public.ai_knowledge_sources to service_role;

-- ─── GENERATION: INTERNAL HELPER ────────────────────────────────────────────
-- Archives the previous active business_ai_profile-origin row for this type
-- (if any) and inserts the new snapshot. No auth check — only ever called
-- from sync_ai_knowledge_sources, which the public RPC and the approval RPC
-- both already gate. Mirrors the has_organization_capability /
-- user_has_organization_capability internal-helper split.
create or replace function public.upsert_ai_knowledge_source(
  target_organization_id uuid,
  target_location_id uuid,
  target_revision_id uuid,
  target_source_type public.ai_knowledge_source_type,
  target_title text,
  target_summary text,
  target_content jsonb,
  target_item_count integer,
  target_health public.ai_knowledge_health
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.ai_knowledge_sources
  set status = 'archived', updated_at = now()
  where location_id = target_location_id
    and source_type = target_source_type
    and origin = 'business_ai_profile'
    and status = 'active';

  insert into public.ai_knowledge_sources (
    organization_id, location_id, source_type, origin, title, summary, content,
    source_reference, profile_revision_id, priority, status, health, approved_for_ai,
    last_reviewed_at, metadata
  ) values (
    target_organization_id, target_location_id, target_source_type, 'business_ai_profile',
    target_title, target_summary, target_content,
    'business_ai_profile_revision', target_revision_id, 10, 'active', target_health, true,
    now(), jsonb_build_object('item_count', target_item_count)
  );
end;
$$;

revoke all on function public.upsert_ai_knowledge_source(
  uuid, uuid, uuid, public.ai_knowledge_source_type, text, text, jsonb, integer, public.ai_knowledge_health
) from public, anon, authenticated;
grant execute on function public.upsert_ai_knowledge_source(
  uuid, uuid, uuid, public.ai_knowledge_source_type, text, text, jsonb, integer, public.ai_knowledge_health
) to service_role;

-- ─── GENERATION: SYNC FROM THE APPROVED REVISION ───────────────────────────
-- Internal — no auth check of its own. Always reads business_ai_profiles
-- .approved_revision_id, never a draft/in_review revision, so unapproved
-- content can never become a knowledge source. Snapshot health here is a
-- generation-time best effort; lib/ai-front-desk/knowledge-policy.mjs is the
-- canonical, tested computation the UI actually displays.
create or replace function public.sync_ai_knowledge_sources(
  target_organization_id uuid,
  target_location_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.business_ai_profiles;
  v_revision public.business_ai_profile_revisions;
  v_count integer;
begin
  select * into v_profile from public.business_ai_profiles where location_id = target_location_id;
  if v_profile.id is null or v_profile.approved_revision_id is null then
    return jsonb_build_object('status', 'no_approved_revision', 'generated', 0);
  end if;

  select * into v_revision from public.business_ai_profile_revisions where id = v_profile.approved_revision_id;
  if v_revision.id is null then
    return jsonb_build_object('status', 'no_approved_revision', 'generated', 0);
  end if;

  -- business_identity: item_count = how many of {business_name, phone, address} are present (0-3)
  v_count := (case when nullif(trim(v_revision.business_information->>'business_name'), '') is not null then 1 else 0 end)
    + (case when nullif(trim(v_revision.business_information->>'phone'), '') is not null then 1 else 0 end)
    + (case when nullif(trim(v_revision.business_information->>'address'), '') is not null then 1 else 0 end);
  perform public.upsert_ai_knowledge_source(
    target_organization_id, target_location_id, v_revision.id, 'business_identity',
    'Business Identity', coalesce(nullif(trim(v_revision.business_information->>'business_name'), ''), 'Not set'),
    coalesce(v_revision.business_information, '{}'::jsonb), v_count,
    case when v_count = 0 then 'missing' when v_count < 3 then 'incomplete' else 'ready' end
  );

  v_count := jsonb_array_length(coalesce(v_revision.services, '[]'::jsonb));
  perform public.upsert_ai_knowledge_source(
    target_organization_id, target_location_id, v_revision.id, 'services',
    'Services', v_count || ' service(s) listed', coalesce(v_revision.services, '[]'::jsonb), v_count,
    case when v_count = 0 then 'missing' when v_count = 1 then 'incomplete' else 'ready' end
  );

  v_count := jsonb_array_length(coalesce(v_revision.hours, '[]'::jsonb));
  perform public.upsert_ai_knowledge_source(
    target_organization_id, target_location_id, v_revision.id, 'hours',
    'Hours', v_count || ' schedule entr(y/ies)', coalesce(v_revision.hours, '[]'::jsonb), v_count,
    case when v_count = 0 then 'missing' when v_count = 1 then 'incomplete' else 'ready' end
  );

  v_count := jsonb_array_length(coalesce(v_revision.service_areas, '[]'::jsonb));
  perform public.upsert_ai_knowledge_source(
    target_organization_id, target_location_id, v_revision.id, 'service_area',
    'Service Area', v_count || ' area(s) listed', coalesce(v_revision.service_areas, '[]'::jsonb), v_count,
    case when v_count = 0 then 'missing' when v_count = 1 then 'incomplete' else 'ready' end
  );

  v_count := jsonb_array_length(coalesce(v_revision.faqs, '[]'::jsonb));
  perform public.upsert_ai_knowledge_source(
    target_organization_id, target_location_id, v_revision.id, 'faqs',
    'FAQs', v_count || ' FAQ(s) answered', coalesce(v_revision.faqs, '[]'::jsonb), v_count,
    case when v_count = 0 then 'missing' when v_count = 1 then 'incomplete' else 'ready' end
  );

  v_count := jsonb_array_length(coalesce(v_revision.policies, '[]'::jsonb));
  perform public.upsert_ai_knowledge_source(
    target_organization_id, target_location_id, v_revision.id, 'policies',
    'Policies', v_count || ' polic(y/ies) documented', coalesce(v_revision.policies, '[]'::jsonb), v_count,
    case when v_count = 0 then 'missing' when v_count = 1 then 'incomplete' else 'ready' end
  );

  v_count := jsonb_array_length(coalesce(v_revision.staff_directory, '[]'::jsonb));
  perform public.upsert_ai_knowledge_source(
    target_organization_id, target_location_id, v_revision.id, 'staff_directory',
    'Staff Directory', v_count || ' staff member(s) listed', coalesce(v_revision.staff_directory, '[]'::jsonb), v_count,
    case when v_count = 0 then 'missing' when v_count = 1 then 'incomplete' else 'ready' end
  );

  v_count := jsonb_array_length(coalesce(v_revision.communication_rules, '[]'::jsonb));
  perform public.upsert_ai_knowledge_source(
    target_organization_id, target_location_id, v_revision.id, 'communication_rules',
    'Communication Rules', v_count || ' rule(s) defined', coalesce(v_revision.communication_rules, '[]'::jsonb), v_count,
    case when v_count = 0 then 'missing' else 'ready' end
  );

  v_count := jsonb_array_length(coalesce(v_revision.escalation_rules, '[]'::jsonb));
  perform public.upsert_ai_knowledge_source(
    target_organization_id, target_location_id, v_revision.id, 'escalation_rules',
    'Escalation Rules', v_count || ' rule(s) defined', coalesce(v_revision.escalation_rules, '[]'::jsonb), v_count,
    case when v_count = 0 then 'missing' else 'ready' end
  );

  v_count := jsonb_array_length(coalesce(v_revision.lead_qualification_rules, '[]'::jsonb));
  perform public.upsert_ai_knowledge_source(
    target_organization_id, target_location_id, v_revision.id, 'lead_qualification_rules',
    'Lead Qualification Rules', v_count || ' rule(s) defined', coalesce(v_revision.lead_qualification_rules, '[]'::jsonb), v_count,
    case when v_count = 0 then 'missing' else 'ready' end
  );

  -- Placeholder for real website crawling (Phase 5.5+) — today this is the
  -- profile's existing freeform "knowledge_sources" reference list, which is
  -- unvalidated customer input, so it always needs human review when present.
  v_count := jsonb_array_length(coalesce(v_revision.knowledge_sources, '[]'::jsonb));
  perform public.upsert_ai_knowledge_source(
    target_organization_id, target_location_id, v_revision.id, 'website_knowledge',
    'Website Knowledge', v_count || ' reference(s) recorded', coalesce(v_revision.knowledge_sources, '[]'::jsonb), v_count,
    case when v_count = 0 then 'missing' else 'needs_review' end
  );

  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    target_organization_id, target_location_id, auth.uid(), 'ai_knowledge_sources.synced',
    'business_ai_profile_revision', v_revision.id, jsonb_build_object('revision_version', v_revision.version_number)
  );

  return jsonb_build_object('status', 'generated', 'generated', 11, 'profile_revision_id', v_revision.id);
end;
$$;

revoke all on function public.sync_ai_knowledge_sources(uuid, uuid) from public, anon, authenticated;
grant execute on function public.sync_ai_knowledge_sources(uuid, uuid) to service_role;

-- ─── GENERATION: PUBLIC RPC ─────────────────────────────────────────────────
-- Owner/admin of the organization (mirrors update_location's change_settings
-- check) or platform operations/support staff may trigger a refresh.
create or replace function public.generate_ai_knowledge_sources(target_location_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_organization_id uuid;
  v_result jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select organization_id into v_organization_id from public.locations where id = target_location_id;
  if v_organization_id is null then raise exception 'Location not found'; end if;

  if not (
    public.has_organization_capability(v_organization_id, target_location_id, 'change_settings')
    or public.has_platform_role(array['platform_admin', 'operations', 'support']::public.platform_role[])
  ) then
    raise exception 'Owner, admin, or platform operations access required';
  end if;

  v_result := public.sync_ai_knowledge_sources(v_organization_id, target_location_id);
  return v_result;
end;
$$;

revoke all on function public.generate_ai_knowledge_sources(uuid) from public, anon;
grant execute on function public.generate_ai_knowledge_sources(uuid) to authenticated;
