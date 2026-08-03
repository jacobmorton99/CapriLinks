-- Atomically archive, verify, clear, and permanently lock the legacy
-- customer-readable ai_prescreen compatibility column.
--
-- The table lock prevents a writer from changing the source between the
-- verified copy and the clear. Named integrity/update triggers are disabled
-- only inside this transaction so the clear preserves original updated_at
-- timestamps. Any exception rolls back the archive, trigger state, and clear.

lock table public.business_ai_profile_revisions
  in access exclusive mode;

do $$
declare
  verified_batch_id uuid;
  verified_batch public.profile_review_agent_legacy_archive_batches%rowtype;
  current_source_count bigint;
  cleared_row_count bigint;
begin
  verified_batch_id := public.archive_legacy_ai_prescreen_results();

  select *
    into verified_batch
  from public.profile_review_agent_legacy_archive_batches candidate
  where candidate.id = verified_batch_id
  for update;

  if verified_batch.id is null
    or verified_batch.status not in ('verified', 'completed')
    or verified_batch.archive_count is distinct from verified_batch.source_count
    or verified_batch.archive_digest is distinct from verified_batch.source_digest then
    raise exception using
      errcode = '55000',
      message = 'Legacy ai_prescreen archive is not verified for clearing';
  end if;

  if verified_batch.status = 'completed' then
    if exists (
      select 1
      from public.business_ai_profile_revisions revision
      where revision.ai_prescreen is not null
    ) then
      raise exception using
        errcode = '55000',
        message = 'Legacy ai_prescreen data reappeared after archive completion';
    end if;
  else
    select count(*)::bigint
      into current_source_count
    from public.business_ai_profile_revisions revision
    where revision.ai_prescreen is not null;

    if current_source_count <> verified_batch.source_count
      or exists (
        select 1
        from public.business_ai_profile_revisions source_revision
        where source_revision.ai_prescreen is not null
          and not exists (
            select 1
            from public.profile_review_agent_legacy_results archived
            where archived.archive_batch_id = verified_batch.id
              and archived.source_revision_id = source_revision.id
              and archived.business_ai_profile_id =
                source_revision.business_ai_profile_id
              and archived.organization_id = source_revision.organization_id
              and archived.location_id = source_revision.location_id
              and archived.revision_version = source_revision.version_number
              and archived.revision_status = source_revision.status::text
              and archived.revision_created_at = source_revision.created_at
              and archived.revision_updated_at = source_revision.updated_at
              and archived.revision_submitted_at is not distinct from
                source_revision.submitted_at
              and archived.revision_reviewed_at is not distinct from
                source_revision.reviewed_at
              and archived.legacy_result is not distinct from
                source_revision.ai_prescreen
              and archived.source_payload_sha256 = encode(
                extensions.digest(
                  convert_to(source_revision.ai_prescreen::text, 'UTF8'),
                  'sha256'
                ),
                'hex'
              )
              and archived.source_payload_sha256 = encode(
                extensions.digest(
                  convert_to(archived.legacy_result::text, 'UTF8'),
                  'sha256'
                ),
                'hex'
              )
          )
      ) then
      raise exception using
        errcode = '55000',
        message = 'Legacy ai_prescreen archive verification changed before clear';
    end if;

    alter table public.business_ai_profile_revisions
      disable trigger protect_profile_review_agent_source_material;
    alter table public.business_ai_profile_revisions
      disable trigger protect_profile_revision_immutability;
    alter table public.business_ai_profile_revisions
      disable trigger set_business_ai_profile_revisions_updated_at;

    update public.business_ai_profile_revisions
    set ai_prescreen = null
    where ai_prescreen is not null;
    get diagnostics cleared_row_count = row_count;

    alter table public.business_ai_profile_revisions
      enable trigger set_business_ai_profile_revisions_updated_at;
    alter table public.business_ai_profile_revisions
      enable trigger protect_profile_revision_immutability;
    alter table public.business_ai_profile_revisions
      enable trigger protect_profile_review_agent_source_material;

    if cleared_row_count <> verified_batch.source_count
      or exists (
        select 1
        from public.business_ai_profile_revisions revision
        where revision.ai_prescreen is not null
      ) then
      raise exception using
        errcode = '55000',
        message = 'Legacy ai_prescreen clear did not match the verified archive';
    end if;

    update public.profile_review_agent_legacy_archive_batches
    set
      status = 'completed',
      cleared_at = clock_timestamp(),
      completed_at = clock_timestamp()
    where id = verified_batch.id
      and status = 'verified';

    if not found then
      raise exception using
        errcode = '55000',
        message = 'Legacy ai_prescreen archive completion could not be recorded';
    end if;
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint constraint_record
    where constraint_record.conrelid =
      'public.business_ai_profile_revisions'::regclass
      and constraint_record.conname =
        'business_ai_profile_revisions_ai_prescreen_must_be_null'
  ) then
    alter table public.business_ai_profile_revisions
      add constraint business_ai_profile_revisions_ai_prescreen_must_be_null
      check (ai_prescreen is null)
      not valid;
  end if;
end;
$$;

alter table public.business_ai_profile_revisions
  validate constraint business_ai_profile_revisions_ai_prescreen_must_be_null;

comment on column public.business_ai_profile_revisions.ai_prescreen is
  'Deprecated compatibility column. Must remain SQL NULL; preserved legacy values live only in the locked verified archive.';
