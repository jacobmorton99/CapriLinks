\set ON_ERROR_STOP on

do $$
begin
  if (
    select count(*)
    from public.business_ai_profile_revisions revision
    join phase2_rehearsal.expected_legacy_ai_prescreen expected
      on expected.source_revision_id = revision.id
    where revision.ai_prescreen is not null
      and revision.ai_prescreen is not distinct from expected.legacy_result
      and encode(
        extensions.digest(
          convert_to(revision.ai_prescreen::text, 'UTF8'),
          'sha256'
        ),
        'hex'
      ) = expected.source_payload_sha256
  ) <> 4 then
    raise exception 'Archive verification failure changed a source value';
  end if;

  if exists (
    select 1
    from public.profile_review_agent_legacy_archive_batches
  ) or exists (
    select 1
    from public.profile_review_agent_legacy_results
  ) then
    raise exception 'Failed archive verification left partial archive state';
  end if;

  if exists (
    select 1
    from supabase_migrations.schema_migrations
    where version = '202607280006'
  ) then
    raise exception 'Failed corrective migration was recorded in history';
  end if;

  if exists (
    select 1
    from pg_trigger trigger_record
    where trigger_record.tgrelid =
      'public.business_ai_profile_revisions'::regclass
      and trigger_record.tgname in (
        'protect_profile_review_agent_source_material',
        'protect_profile_revision_immutability',
        'set_business_ai_profile_revisions_updated_at'
      )
      and not trigger_record.tgenabled = 'O'
  ) then
    raise exception 'Failed correction changed profile trigger state';
  end if;
end;
$$;

select 'SABOTAGE_FAILURE_ROLLBACK_OK' as result;
