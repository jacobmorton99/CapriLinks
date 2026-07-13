begin;

create extension if not exists pgtap with schema extensions;
select plan(24);

select has_table('public', 'role_lab_runs', 'Role Lab run evidence table exists');
select has_table('public', 'role_lab_events', 'Role Lab event timeline exists');
select has_table('public', 'call_intake_records', 'Call Intake Specialist output table exists');
select has_column('public', 'call_sessions', 'role_lab_run_id', 'call sessions link to Role Lab proof');
select has_column('public', 'call_sessions', 'correlation_id', 'call sessions carry a correlation id');
select has_column('public', 'call_sessions', 'transcript', 'call sessions persist transcript evidence');
select has_column('public', 'call_sessions', 'webhook_authenticated', 'call sessions prove webhook authentication');
select has_column('public', 'call_sessions', 'assistant_request_latency_ms', 'call sessions capture assistant-request latency');
select has_column('public', 'reliability_events', 'role_id', 'incidents link to a Worker');
select has_column('public', 'reliability_events', 'failure_category', 'incidents use the Worker failure taxonomy');
select has_column('public', 'reliability_events', 'run_id', 'incidents link to the responsible run');

select has_function('public', 'resolve_standard_call_intake_request', array['text','text','text','text','text','text','text','jsonb'], 'Standard resolver exists');
select has_function('public', 'resolve_worker_voice_assistant_request', array['text','text','text','text','text','text','text','jsonb'], 'Worker voice resolver exists');
select has_function('public', 'record_worker_voice_event', array['text','text','text','text','text','text','jsonb','text','text','jsonb','text','text'], 'voice event normalizer exists');

select isnt(has_function_privilege('anon', 'public.resolve_standard_call_intake_request(text,text,text,text,text,text,text,jsonb)', 'execute'), true, 'anonymous callers cannot resolve Standard voice');
select isnt(has_function_privilege('authenticated', 'public.resolve_standard_call_intake_request(text,text,text,text,text,text,text,jsonb)', 'execute'), true, 'customer sessions cannot resolve provider voice');
select is(has_function_privilege('service_role', 'public.resolve_standard_call_intake_request(text,text,text,text,text,text,text,jsonb)', 'execute'), true, 'service role may resolve Standard voice');
select isnt(has_function_privilege('authenticated', 'public.record_worker_voice_event(text,text,text,text,text,text,jsonb,text,text,jsonb,text,text)', 'execute'), true, 'customer sessions cannot write provider evidence');
select is(has_function_privilege('service_role', 'public.record_worker_voice_event(text,text,text,text,text,text,jsonb,text,text,jsonb,text,text)', 'execute'), true, 'service role may normalize provider evidence');

select is((select relrowsecurity from pg_class where oid = 'public.role_lab_runs'::regclass), true, 'Role Lab runs have RLS enabled');
select is((select relrowsecurity from pg_class where oid = 'public.role_lab_events'::regclass), true, 'Role Lab events have RLS enabled');
select is((select relrowsecurity from pg_class where oid = 'public.call_intake_records'::regclass), true, 'call intake records have RLS enabled');

select matches(
  pg_get_functiondef('public.resolve_standard_call_intake_request(text,text,text,text,text,text,text,jsonb)'::regprocedure),
  'provider_account_reference = resolve_standard_call_intake_request.provider_account_reference',
  'tenant resolution requires the trusted provider account'
);
select matches(
  pg_get_functiondef('public.resolve_standard_call_intake_request(text,text,text,text,text,text,text,jsonb)'::regprocedure),
  'plan_code not in.*communication_hub_monthly.*communication_hub_annual',
  'Standard resolver rejects non-Standard plan identities'
);

select * from finish();
rollback;
