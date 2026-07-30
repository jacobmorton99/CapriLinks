\set ON_ERROR_STOP on

do $$
declare
  completed_batch public.profile_review_agent_legacy_archive_batches%rowtype;
  recomputed_digest text;
begin
  select *
    into completed_batch
  from public.profile_review_agent_legacy_archive_batches batch
  where batch.status = 'completed'
    and batch.source_count = 4
  order by batch.completed_at desc, batch.id
  limit 1;

  if completed_batch.id is null
    or completed_batch.archive_count <> 4
    or completed_batch.source_digest is distinct from
      completed_batch.archive_digest
    or completed_batch.verified_at is null
    or completed_batch.cleared_at is null
    or completed_batch.completed_at is null then
    raise exception 'Representative legacy archive batch is incomplete: %',
      row_to_json(completed_batch);
  end if;

  if (
    select count(*)
    from public.profile_review_agent_legacy_results archived
    where archived.archive_batch_id = completed_batch.id
  ) <> 4 then
    raise exception 'Representative legacy archive row count mismatch';
  end if;

  if exists (
    select
      expected.source_revision_id,
      expected.business_ai_profile_id,
      expected.organization_id,
      expected.location_id,
      expected.version_number,
      expected.revision_status,
      expected.revision_created_at,
      expected.revision_updated_at,
      expected.revision_submitted_at,
      expected.revision_reviewed_at,
      expected.legacy_result,
      expected.source_payload_sha256
    from phase2_rehearsal.expected_legacy_ai_prescreen expected
    except
    select
      archived.source_revision_id,
      archived.business_ai_profile_id,
      archived.organization_id,
      archived.location_id,
      archived.revision_version,
      archived.revision_status,
      archived.revision_created_at,
      archived.revision_updated_at,
      archived.revision_submitted_at,
      archived.revision_reviewed_at,
      archived.legacy_result,
      archived.source_payload_sha256
    from public.profile_review_agent_legacy_results archived
    where archived.archive_batch_id = completed_batch.id
  ) or exists (
    select
      archived.source_revision_id,
      archived.business_ai_profile_id,
      archived.organization_id,
      archived.location_id,
      archived.revision_version,
      archived.revision_status,
      archived.revision_created_at,
      archived.revision_updated_at,
      archived.revision_submitted_at,
      archived.revision_reviewed_at,
      archived.legacy_result,
      archived.source_payload_sha256
    from public.profile_review_agent_legacy_results archived
    where archived.archive_batch_id = completed_batch.id
    except
    select
      expected.source_revision_id,
      expected.business_ai_profile_id,
      expected.organization_id,
      expected.location_id,
      expected.version_number,
      expected.revision_status,
      expected.revision_created_at,
      expected.revision_updated_at,
      expected.revision_submitted_at,
      expected.revision_reviewed_at,
      expected.legacy_result,
      expected.source_payload_sha256
    from phase2_rehearsal.expected_legacy_ai_prescreen expected
  ) then
    raise exception 'Legacy archive source-to-archive correspondence mismatch';
  end if;

  if exists (
    select 1
    from public.profile_review_agent_legacy_results archived
    where archived.archive_batch_id = completed_batch.id
      and archived.source_payload_sha256 is distinct from encode(
        extensions.digest(
          convert_to(archived.legacy_result::text, 'UTF8'),
          'sha256'
        ),
        'hex'
      )
  ) then
    raise exception 'Archived legacy payload hash mismatch';
  end if;

  select encode(
    extensions.digest(
      convert_to(
        coalesce(
          string_agg(
            archived.source_revision_id::text
              || ':' || archived.source_payload_sha256,
            E'\n'
            order by archived.source_revision_id::text
          ),
          ''
        ),
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  )
    into recomputed_digest
  from public.profile_review_agent_legacy_results archived
  where archived.archive_batch_id = completed_batch.id;

  if recomputed_digest is distinct from completed_batch.archive_digest then
    raise exception 'Legacy archive aggregate digest mismatch';
  end if;

  if exists (
    select 1
    from public.business_ai_profile_revisions revision
    where revision.ai_prescreen is not null
  ) then
    raise exception 'Legacy ai_prescreen values were not fully cleared';
  end if;

  if exists (
    select 1
    from phase2_rehearsal.expected_legacy_ai_prescreen expected
    join public.business_ai_profile_revisions revision
      on revision.id = expected.source_revision_id
    where revision.updated_at is distinct from expected.revision_updated_at
  ) then
    raise exception 'Legacy clearing changed profile revision updated_at';
  end if;

  if (
    select count(*)
    from public.profile_review_agent_legacy_results archived
    where archived.archive_batch_id = completed_batch.id
      and archived.source_revision_id =
        '99400000-0000-0000-0000-000000000001'
      and archived.source_checked_at = '2026-07-01T10:00:30Z'
      and archived.source_provider = 'openai'
      and archived.source_model = 'legacy-synthetic-model'
      and archived.source_engine_version = 'legacy-engine-v1'
      and archived.source_rules_version = 'legacy-rules-v1'
  ) <> 1 then
    raise exception 'Available legacy source identifiers were not preserved';
  end if;

  if not exists (
    select 1
    from pg_constraint constraint_record
    where constraint_record.conrelid =
      'public.business_ai_profile_revisions'::regclass
      and constraint_record.conname =
        'business_ai_profile_revisions_ai_prescreen_must_be_null'
      and constraint_record.convalidated
  ) then
    raise exception 'Validated ai_prescreen null-only constraint is absent';
  end if;
end;
$$;

select
  4 as source_rows,
  (
    select count(*)
    from public.profile_review_agent_legacy_results
  ) as archived_rows,
  (
    select count(*)
    from public.business_ai_profile_revisions
    where ai_prescreen is not null
  ) as remaining_source_rows,
  (
    select source_digest
    from public.profile_review_agent_legacy_archive_batches
    where status = 'completed' and source_count = 4
    order by completed_at desc
    limit 1
  ) as verified_digest;

select 'LEGACY_ARCHIVE_ASSERTIONS_OK' as result;
