\set ON_ERROR_STOP on

do $$
begin
  if exists (
    select 1
    from public.business_ai_profile_revisions
    where ai_prescreen is not null
  ) then
    raise exception 'No-legacy scenario unexpectedly contains legacy data';
  end if;

  if (
    select count(*)
    from public.profile_review_agent_legacy_archive_batches
    where status = 'completed'
      and source_count = 0
      and archive_count = 0
      and source_digest = archive_digest
  ) <> 1 then
    raise exception 'No-legacy scenario must record one verified zero-row batch';
  end if;

  if exists (
    select 1
    from public.profile_review_agent_legacy_results
  ) then
    raise exception 'No-legacy scenario unexpectedly archived a row';
  end if;
end;
$$;

select 'NO_LEGACY_ASSERTIONS_OK' as result;
