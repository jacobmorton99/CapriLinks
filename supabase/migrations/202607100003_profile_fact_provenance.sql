-- Phase 2b of AI-Guided Profile Setup: additive provenance storage
-- foundation. Tracks where a business-profile draft array item (a service,
-- an FAQ, ...) came from and whether the customer has verified it, keyed
-- off the stable per-item `id` Phase 2a taught the editor to generate and
-- preserve (lib/profile-schema.ts, components/profile-editor.tsx).
--
-- Deliberately narrow: no Firecrawl extraction, no AI drafting, no
-- onboarding/profile-editor UI wiring in this slice — nothing yet calls
-- record_profile_fact_provenance. This migration only proves the storage
-- shape and the revision-copy behavior are correct in isolation.
--
-- Service-role-only for now (RLS enabled, zero policies — same pattern as
-- call_sessions/voice_assistant_configs in 202607100002). No customer or
-- admin UI reads this yet; add scoped policies when a UI needs to.
--
-- Runtime safety: nothing here is read by get_active_business_ai_profile_
-- revision, sync_ai_knowledge_sources, or the live answer engine — an
-- unconfirmed (or even a rejected) provenance record has zero path to
-- affecting what the AI assistant says. See
-- tests/profile-fact-provenance.test.mjs's boundary test.

-- Source and verification are independent dimensions (a fact can be
-- website-sourced AND customer-confirmed at the same time) — see the
-- AI-Guided Profile Setup plan's provenance model section.
create type public.profile_fact_source as enum (
  'customer_entered',
  'website_crawl',
  'vertical_template',
  'platform_admin',
  'existing_approved_profile',
  'ai_inferred'
);

create type public.profile_fact_verification_state as enum (
  'unreviewed',
  'customer_confirmed',
  'customer_corrected',
  'admin_verified',
  'rejected'
);

-- One row per (revision, field, item). `item_id` references the `id` a
-- draft array item (services[i].id, faqs[i].id, ...) carries — Phase 2a's
-- additive identity. There is no SQL foreign key to that id: it lives
-- inside a jsonb array element, not a row, so the reference is enforced at
-- the application layer (record_profile_fact_provenance is only ever
-- called, in future phases, with an item_id that was just generated for an
-- item actually being written into the revision's jsonb columns in the
-- same save). A legacy item with no id structurally cannot be referenced
-- here — that is intentional, not a gap: see Phase 2a's plan notes on why
-- ids are never retroactively assigned during ordinary parsing/saving.
create table public.profile_fact_provenance (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.business_ai_profile_revisions(id) on delete cascade,
  field_name text not null,
  item_id uuid not null,
  source public.profile_fact_source not null,
  verification_state public.profile_fact_verification_state not null default 'unreviewed',
  confidence text,
  created_by uuid references auth.users(id),
  confirmed_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  constraint profile_fact_provenance_unique unique (revision_id, field_name, item_id)
);
create index profile_fact_provenance_revision_idx on public.profile_fact_provenance(revision_id);

alter table public.profile_fact_provenance enable row level security;

-- Multiple evidence records may support one fact (e.g. two different
-- crawled pages both mentioning the same service, or a template match plus
-- a crawl match) — a one-to-many child table, not a single jsonb blob on
-- the provenance row, so evidence can be added/attributed independently of
-- the provenance row itself and without a schema change per evidence kind.
create table public.profile_fact_evidence (
  id uuid primary key default gen_random_uuid(),
  provenance_id uuid not null references public.profile_fact_provenance(id) on delete cascade,
  evidence_ref jsonb not null,
  created_at timestamptz not null default now()
);
create index profile_fact_evidence_provenance_idx on public.profile_fact_evidence(provenance_id);

alter table public.profile_fact_evidence enable row level security;

-- Records that a fact was introduced into a draft revision, with its
-- originating source and (optionally) supporting evidence. Called once per
-- fact when it's first suggested/entered — never to update an existing
-- row's source or evidence, which set_profile_fact_verification below
-- deliberately cannot touch either, so a customer's later correction never
-- loses why the fact was originally suggested.
create or replace function public.record_profile_fact_provenance(
  revision_id uuid,
  field_name text,
  item_id uuid,
  source public.profile_fact_source,
  confidence text default null,
  evidence_refs jsonb default '[]'::jsonb
)
returns public.profile_fact_provenance
language plpgsql
security definer
set search_path = public
as $$
declare
  target_revision public.business_ai_profile_revisions;
  created_row public.profile_fact_provenance;
  evidence_item jsonb;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  if jsonb_typeof(evidence_refs) is distinct from 'array' then raise exception 'evidence_refs must be a JSON array'; end if;

  select * into target_revision from public.business_ai_profile_revisions where id = record_profile_fact_provenance.revision_id for update;
  if target_revision.id is null then raise exception 'Profile revision not found'; end if;
  if target_revision.status <> 'draft' then raise exception 'Provenance can only be recorded for draft revisions'; end if;

  insert into public.profile_fact_provenance (revision_id, field_name, item_id, source, confidence, created_by)
  values (
    record_profile_fact_provenance.revision_id, record_profile_fact_provenance.field_name,
    record_profile_fact_provenance.item_id, record_profile_fact_provenance.source,
    record_profile_fact_provenance.confidence, auth.uid()
  )
  returning * into created_row;

  for evidence_item in select * from jsonb_array_elements(evidence_refs) loop
    insert into public.profile_fact_evidence (provenance_id, evidence_ref) values (created_row.id, evidence_item);
  end loop;

  return created_row;
end;
$$;

-- Updates ONLY verification_state/confirmed_by/confirmed_at — never
-- source, evidence, or item_id. This is what makes "customer corrected an
-- AI suggestion" preserve the original source/evidence history rather than
-- silently overwriting it: a correction changes the *verification state*
-- of the fact, not where the fact says it came from.
create or replace function public.set_profile_fact_verification(
  provenance_id uuid,
  verification_state public.profile_fact_verification_state
)
returns public.profile_fact_provenance
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_row public.profile_fact_provenance;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;

  update public.profile_fact_provenance
  set verification_state = set_profile_fact_verification.verification_state,
      confirmed_by = auth.uid(),
      confirmed_at = now()
  where id = provenance_id
  returning * into updated_row;

  if updated_row.id is null then raise exception 'Provenance record not found'; end if;
  return updated_row;
end;
$$;

revoke all on function public.record_profile_fact_provenance(uuid, text, uuid, public.profile_fact_source, text, jsonb) from public, anon, authenticated;
grant execute on function public.record_profile_fact_provenance(uuid, text, uuid, public.profile_fact_source, text, jsonb) to service_role;

revoke all on function public.set_profile_fact_verification(uuid, public.profile_fact_verification_state) from public, anon, authenticated;
grant execute on function public.set_profile_fact_verification(uuid, public.profile_fact_verification_state) to service_role;

-- create_business_ai_profile_draft gains a provenance-copy step so a
-- revision's provenance survives the same whole-column-copy semantics its
-- jsonb array columns already get. Provenance rows are keyed by
-- revision_id (not just item_id), so they do NOT automatically follow a
-- copy the way an id embedded inside a jsonb array column does — this has
-- to be an explicit copy. verification_state is preserved (not reset to
-- 'unreviewed') on copy: the customer already confirmed it once, and nothing
-- about copying a revision un-confirms a fact the customer already reviewed.
-- Everything above the copy step is unchanged from the live definition
-- (confirmed via pg_get_functiondef against the local dev DB before writing
-- this migration).
create or replace function public.create_business_ai_profile_draft(source_revision_id uuid)
returns public.business_ai_profile_revisions
language plpgsql
security definer
set search_path = public
as $$
declare
  source_revision public.business_ai_profile_revisions;
  draft_revision public.business_ai_profile_revisions;
  next_version integer;
begin
  select * into source_revision from public.business_ai_profile_revisions where id = source_revision_id for update;
  if source_revision.id is null then raise exception 'Source revision not found'; end if;
  if source_revision.status = 'draft' then return source_revision; end if;
  if not public.has_org_role(source_revision.organization_id, array['owner','admin','manager']::public.organization_role[])
    or not public.can_access_location(source_revision.location_id) then raise exception 'Profile edit access required'; end if;
  if exists (select 1 from public.business_ai_profile_revisions where business_ai_profile_id = source_revision.business_ai_profile_id and status = 'draft') then
    raise exception 'A draft already exists for this profile';
  end if;
  if source_revision.status = 'in_review' then
    update public.business_ai_profile_revisions set status = 'superseded' where id = source_revision.id;
  end if;

  select coalesce(max(version_number), 0) + 1 into next_version from public.business_ai_profile_revisions where business_ai_profile_id = source_revision.business_ai_profile_id;

  insert into public.business_ai_profile_revisions (
    business_ai_profile_id, organization_id, location_id, version_number, status, primary_goal, greeting,
    business_information, hours, services, service_areas, faqs, policies, staff_directory,
    communication_rules, escalation_rules, lead_qualification_rules, workflow_rules,
    scheduling_rules, crm_rules, knowledge_sources, change_summary, created_by
  ) values (
    source_revision.business_ai_profile_id, source_revision.organization_id, source_revision.location_id,
    next_version, 'draft', source_revision.primary_goal, source_revision.greeting,
    source_revision.business_information, source_revision.hours, source_revision.services, source_revision.service_areas,
    source_revision.faqs, source_revision.policies, source_revision.staff_directory, source_revision.communication_rules,
    source_revision.escalation_rules, source_revision.lead_qualification_rules, source_revision.workflow_rules,
    source_revision.scheduling_rules, source_revision.crm_rules, source_revision.knowledge_sources,
    'Created from revision ' || source_revision.version_number, auth.uid()
  ) returning * into draft_revision;

  -- Copy provenance rows (new ids, same revision-relative shape), then
  -- copy their evidence rows re-linked to the freshly copied provenance
  -- rows via the (field_name, item_id) natural key both share — this
  -- avoids needing an explicit old-id-to-new-id side table.
  with copied_provenance as (
    insert into public.profile_fact_provenance (
      revision_id, field_name, item_id, source, verification_state, confidence, created_by, confirmed_by, confirmed_at
    )
    select
      draft_revision.id, field_name, item_id, source, verification_state, confidence, created_by, confirmed_by, confirmed_at
    from public.profile_fact_provenance
    where revision_id = source_revision.id
    returning id, field_name, item_id
  )
  insert into public.profile_fact_evidence (provenance_id, evidence_ref)
  select copied_provenance.id, original_evidence.evidence_ref
  from public.profile_fact_evidence original_evidence
  join public.profile_fact_provenance original_provenance on original_provenance.id = original_evidence.provenance_id
  join copied_provenance
    on copied_provenance.field_name = original_provenance.field_name
   and copied_provenance.item_id = original_provenance.item_id
  where original_provenance.revision_id = source_revision.id;

  update public.business_ai_profiles set working_revision_id = draft_revision.id, status = 'draft'
  where id = draft_revision.business_ai_profile_id;
  return draft_revision;
end;
$$;
