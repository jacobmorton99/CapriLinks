\set ON_ERROR_STOP on

do $$
begin
  if (
    select count(*)
    from public.profile_review_agent_runs
    where profile_revision_id in (
      '99800000-0000-0000-0000-000000000001',
      '99800000-0000-0000-0000-000000000002'
    )
      and status = 'running'
      and attempt_count = 1
      and lease_token is not null
  ) <> 2 then
    raise exception 'SKIP LOCKED sessions did not claim two distinct runs';
  end if;

  if (
    select count(distinct lease_token)
    from public.profile_review_agent_runs
    where profile_revision_id in (
      '99800000-0000-0000-0000-000000000001',
      '99800000-0000-0000-0000-000000000002'
    )
  ) <> 2 then
    raise exception 'Concurrent claims produced duplicate lease tokens';
  end if;

  if (
    select count(*)
    from public.profile_review_agent_events event_record
    join public.profile_review_agent_runs run
      on run.id = event_record.run_id
    where run.profile_revision_id in (
      '99800000-0000-0000-0000-000000000001',
      '99800000-0000-0000-0000-000000000002'
    )
      and event_record.event_type = 'run.claimed'
      and event_record.actor_type = 'worker'
  ) <> 2 then
    raise exception 'Concurrent claims did not create two worker claim events';
  end if;

  if (
    select count(*)
    from public.profile_review_agent_runs
    where profile_revision_id =
      '99800000-0000-0000-0000-000000000003'
      and trigger_kind = 'automatic'
  ) <> 1 then
    raise exception 'Concurrent identical enqueue did not produce exactly one run';
  end if;

  if (
    select count(*)
    from public.profile_review_agent_events event_record
    join public.profile_review_agent_runs run
      on run.id = event_record.run_id
    where run.profile_revision_id =
      '99800000-0000-0000-0000-000000000003'
      and event_record.event_type = 'run.queued'
  ) <> 1 then
    raise exception 'Concurrent identical enqueue produced duplicate queue events';
  end if;
end;
$$;

update public.profile_review_agent_settings
set shadow_enabled = false
where environment = 'development';

select 'TRUE_CONCURRENCY_ASSERTIONS_OK' as result;
