\set ON_ERROR_STOP on

create or replace function public.phase2_rehearsal_corrupt_legacy_archive()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.source_revision_id =
    '99400000-0000-0000-0000-000000000002'::uuid then
    new.legacy_result := '{"tampered_by_disposable_rehearsal":true}'::jsonb;
  end if;
  return new;
end;
$$;

create trigger phase2_rehearsal_corrupt_legacy_archive
before insert on public.profile_review_agent_legacy_results
for each row execute function public.phase2_rehearsal_corrupt_legacy_archive();

select 'ARCHIVE_SABOTAGE_INSTALLED' as result;
