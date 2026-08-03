\set ON_ERROR_STOP on

-- Case A: application gate confirmed FALSE (application shadow gate closed).
-- Submission must succeed but no run may be created.
begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
insert into phase3a_rehearsal.state(key, value)
select 'submit_gate_off_result', coalesce(
  public.submit_business_ai_profile_revision_with_review_queue(
    'a3a40000-0000-0000-0000-000000000002',
    'development',
    'a3a00000-0000-0000-0000-000000000002',
    false
  )::text,
  'NULL'
);
commit;

do $$
begin
  if (
    select value from phase3a_rehearsal.state where key = 'submit_gate_off_result'
  ) <> 'NULL' then
    raise exception 'Gate-off submission unexpectedly returned a run id';
  end if;
  if not exists (
    select 1 from public.business_ai_profile_revisions
    where id = 'a3a40000-0000-0000-0000-000000000002' and status = 'in_review'
  ) then
    raise exception 'Gate-off submission did not commit the revision transition';
  end if;
  if exists (
    select 1 from public.profile_review_agent_runs
    where profile_revision_id = 'a3a40000-0000-0000-0000-000000000002'
  ) then
    raise exception 'Gate-off submission unexpectedly created a run';
  end if;
end;
$$;

-- Case B: open the database gate, then confirm gate ON produces an atomic
-- submit+enqueue in one transaction.
update public.profile_review_agent_settings
set shadow_enabled = true
where environment = 'development';

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
insert into phase3a_rehearsal.state(key, value)
select 'submit_gate_on_result', coalesce(
  public.submit_business_ai_profile_revision_with_review_queue(
    'a3a40000-0000-0000-0000-000000000001',
    'development',
    'a3a00000-0000-0000-0000-000000000002',
    true
  )::text,
  'NULL'
);
commit;

do $$
declare
  created_run public.profile_review_agent_runs%rowtype;
begin
  if (
    select value from phase3a_rehearsal.state where key = 'submit_gate_on_result'
  ) = 'NULL' then
    raise exception 'Gate-on submission did not return a queued run id';
  end if;

  select * into created_run
  from public.profile_review_agent_runs
  where id = (
    select value::uuid from phase3a_rehearsal.state where key = 'submit_gate_on_result'
  );

  if created_run.id is null
    or created_run.profile_revision_id <> 'a3a40000-0000-0000-0000-000000000001'
    or created_run.trigger_kind <> 'automatic'
    or created_run.status <> 'queued' then
    raise exception 'Gate-on submission did not atomically create the expected run';
  end if;

  if not exists (
    select 1 from public.business_ai_profile_revisions
    where id = 'a3a40000-0000-0000-0000-000000000001' and status = 'in_review'
  ) then
    raise exception 'Gate-on submission did not commit the revision transition';
  end if;

  if (
    select count(*) from public.profile_review_agent_events
    where run_id = created_run.id and event_type = 'run.queued'
  ) <> 1 then
    raise exception 'Gate-on atomic submission did not record exactly one queue event';
  end if;
end;
$$;

-- Case C: prove same-transaction atomicity by sabotaging the enqueue step
-- with a temporary trigger and confirming the submission itself rolls back.
create or replace function phase3a_rehearsal.sabotage_enqueue()
returns trigger
language plpgsql
as $$
begin
  if new.profile_revision_id = 'a3a40000-0000-0000-0000-000000000003' then
    raise exception using errcode = '55000',
      message = 'Phase 3A synthetic enqueue sabotage';
  end if;
  return new;
end;
$$;

create trigger phase3a_sabotage_enqueue
before insert on public.profile_review_agent_runs
for each row execute function phase3a_rehearsal.sabotage_enqueue();

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
do $$
begin
  begin
    perform public.submit_business_ai_profile_revision_with_review_queue(
      'a3a40000-0000-0000-0000-000000000003',
      'development',
      'a3a00000-0000-0000-0000-000000000002',
      true
    );
    raise exception 'Sabotaged enqueue unexpectedly succeeded';
  exception
    when sqlstate '55000' then
      if sqlerrm <> 'Phase 3A synthetic enqueue sabotage' then
        raise;
      end if;
  end;
end;
$$;
commit;

do $$
begin
  if exists (
    select 1 from public.business_ai_profile_revisions
    where id = 'a3a40000-0000-0000-0000-000000000003' and status <> 'draft'
  ) then
    raise exception 'Sabotaged submission left the revision transitioned despite the rolled-back enqueue';
  end if;
  if exists (
    select 1 from public.profile_review_agent_runs
    where profile_revision_id = 'a3a40000-0000-0000-0000-000000000003'
  ) then
    raise exception 'Sabotaged submission left a partial run behind';
  end if;
  if exists (
    select 1 from public.business_ai_profiles
    where id = 'a3a30000-0000-0000-0000-000000000003' and working_revision_id is not null
  ) then
    raise exception 'Sabotaged submission left the parent profile pointed at an unreviewed revision';
  end if;
end;
$$;

drop trigger phase3a_sabotage_enqueue on public.profile_review_agent_runs;
drop function phase3a_rehearsal.sabotage_enqueue();

-- Now prove the same revision submits cleanly once the sabotage is removed,
-- showing the correction did not structurally break ordinary submission.
begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
do $$
declare
  result_run_id uuid;
begin
  result_run_id := public.submit_business_ai_profile_revision_with_review_queue(
    'a3a40000-0000-0000-0000-000000000003',
    'development',
    'a3a00000-0000-0000-0000-000000000002',
    true
  );
  if result_run_id is null then
    raise exception 'Post-sabotage-removal resubmission did not queue a run';
  end if;
  if not exists (
    select 1 from public.business_ai_profile_revisions
    where id = 'a3a40000-0000-0000-0000-000000000003' and status = 'in_review'
  ) then
    raise exception 'Post-sabotage-removal resubmission did not commit';
  end if;
end;
$$;
commit;

select 'PHASE3A_SUBMIT_ENQUEUE_OK' as result;
