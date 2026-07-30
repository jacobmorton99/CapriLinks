\set ON_ERROR_STOP on

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

do $$
begin
  begin
    perform public.enqueue_profile_review_agent_run(
      '93400000-0000-0000-0000-000000000001',
      'development'
    );
    raise exception 'Disabled database gate unexpectedly allowed enqueue';
  exception
    when sqlstate '55000' then
      if sqlerrm <> 'Profile Review Agent shadow gate is disabled' then
        raise;
      end if;
  end;
end;
$$;
commit;

update public.profile_review_agent_settings
set shadow_enabled = true
where environment = 'development';

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

insert into phase3_rehearsal.state (key, value)
select
  'run:' || revision_id::text,
  public.enqueue_profile_review_agent_run(
    revision_id,
    'development'
  )::text
from unnest(
  array[
    '93400000-0000-0000-0000-000000000001'::uuid,
    '93400000-0000-0000-0000-000000000003'::uuid,
    '93400000-0000-0000-0000-000000000004'::uuid,
    '93400000-0000-0000-0000-000000000005'::uuid,
    '93400000-0000-0000-0000-000000000006'::uuid
  ]
) revision_id
on conflict (key) do update
set value = excluded.value;

insert into phase3_rehearsal.state (key, value)
select
  'duplicate_run:93400000-0000-0000-0000-000000000001',
  public.enqueue_profile_review_agent_run(
    '93400000-0000-0000-0000-000000000001',
    'development'
  )::text
on conflict (key) do update
set value = excluded.value;

commit;

do $$
begin
  if (
    select count(*)
    from public.profile_review_agent_runs
    where profile_revision_id::text like '93400000-%'
      and trigger_kind = 'automatic'
      and status = 'queued'
  ) <> 5 then
    raise exception 'Expected five unique queued Phase 3 runs';
  end if;

  if (
    select value
    from phase3_rehearsal.state
    where key = 'run:93400000-0000-0000-0000-000000000001'
  ) <> (
    select value
    from phase3_rehearsal.state
    where key = 'duplicate_run:93400000-0000-0000-0000-000000000001'
  ) then
    raise exception 'Duplicate automatic enqueue did not return the existing run';
  end if;

  if (
    select count(*)
    from public.profile_review_agent_events event_record
    join public.profile_review_agent_runs run
      on run.id = event_record.run_id
    where run.profile_revision_id::text like '93400000-%'
      and event_record.event_type = 'run.queued'
  ) <> 5 then
    raise exception 'Automatic enqueue did not produce exactly five queue events';
  end if;

  if (
    select count(*)
    from public.profile_review_agent_settings
    where environment in ('staging', 'production')
      and shadow_enabled
  ) <> 0 then
    raise exception 'Phase 3 enabled a non-development database gate';
  end if;
end;
$$;

select 'PHASE3_QUEUE_FIXTURE_OK' as result;
