\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

begin;
set local application_name = 'phase3a-fence-a';
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

insert into phase3a_rehearsal.state(key, value)
select 'fence_a', coalesce(
  public.acquire_profile_review_agent_provider_fence(
    (select value::uuid from phase3a_rehearsal.state where key = 'run:a3a40000-0000-0000-0000-000000000008'),
    (select value::uuid from phase3a_rehearsal.state where key = 'lease:a3a40000-0000-0000-0000-000000000008')
  )::text,
  'NULL'
)
on conflict (key) do update set value = excluded.value;

select pg_sleep(3);
commit;
