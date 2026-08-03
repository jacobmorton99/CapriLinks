\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.enqueue_profile_review_agent_run(
  '99800000-0000-0000-0000-000000000003',
  'development'
);
commit;
