\set ON_ERROR_STOP on

drop trigger if exists phase2_rehearsal_corrupt_legacy_archive
  on public.profile_review_agent_legacy_results;
drop function if exists public.phase2_rehearsal_corrupt_legacy_archive();

select 'ARCHIVE_SABOTAGE_REMOVED' as result;
