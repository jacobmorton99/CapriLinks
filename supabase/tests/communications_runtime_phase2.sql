begin;

create extension if not exists pgtap with schema extensions;
select plan(22);

delete from public.communication_outbox;

select ok((select relrowsecurity from pg_class where oid = 'public.communication_consents'::regclass), 'communication consents has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.provider_events'::regclass), 'provider events has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.delivery_attempts'::regclass), 'delivery attempts has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.communication_outbox'::regclass), 'communication outbox has RLS enabled');

insert into public.communication_consents (
  id, organization_id, location_id, contact_id, contact_channel_identity_id,
  channel, purpose, status, source
) values (
  '72000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '49000000-0000-0000-0000-000000000001',
  '49100000-0000-0000-0000-000000000001',
  'sms', 'transactional', 'opted_out', 'keyword_stop'
);

select isnt(public.can_send_communication('49100000-0000-0000-0000-000000000001', 'transactional'), true, 'opted-out identity cannot receive transactional SMS');
select isnt(public.can_send_communication('49100000-0000-0000-0000-000000000001', 'marketing'), true, 'marketing requires an explicit grant');

select throws_ok(
  $$ insert into public.messages (
       organization_id, location_id, conversation_id, contact_id, contact_channel_identity_id,
       communication_endpoint_id, business_ai_profile_id, profile_revision_id,
       direction, sender_type, sender_user_id, body, status
     ) values (
       '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
       '50000000-0000-0000-0000-000000000001', '49000000-0000-0000-0000-000000000001',
       '49100000-0000-0000-0000-000000000001', '49200000-0000-0000-0000-000000000001',
       '30000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001',
       'outbound', 'user', '00000000-0000-0000-0000-000000000102', 'Blocked reply', 'queued'
     ) $$,
  'Communication consent does not permit this outbound message',
  'outbound messages are blocked after opt-out'
);

update public.communication_consents set superseded_at = now()
where id = '72000000-0000-0000-0000-000000000001';
insert into public.communication_consents (
  organization_id, location_id, contact_id, contact_channel_identity_id,
  channel, purpose, status, source
) values (
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '49000000-0000-0000-0000-000000000001', '49100000-0000-0000-0000-000000000001',
  'sms', 'transactional', 'granted', 'keyword_start'
);

select ok(public.can_send_communication('49100000-0000-0000-0000-000000000001', 'transactional'), 'transactional SMS resumes after consent grant');

insert into public.provider_events (
  id, organization_id, location_id, communication_endpoint_id, provider_key,
  provider_account_reference, external_event_id, event_type, payload_digest
) values (
  '73000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '49200000-0000-0000-0000-000000000001', 'twilio', 'AC_TEST', 'SM_EVENT_1',
  'message.received', 'digest-1'
);

select throws_ok(
  $$ insert into public.provider_events (
       organization_id, location_id, communication_endpoint_id, provider_key,
       provider_account_reference, external_event_id, event_type, payload_digest
     ) values (
       '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
       '49200000-0000-0000-0000-000000000001', 'twilio', 'AC_TEST', 'SM_EVENT_1',
       'message.received', 'digest-1'
     ) $$,
  '23505', null, 'duplicate provider event is rejected idempotently'
);

insert into public.communication_outbox (
  id, organization_id, location_id, aggregate_type, aggregate_id, event_type,
  idempotency_key, payload, max_attempts
) values (
  '74000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  'test_fixture', '50000000-0000-0000-0000-000000000001', 'test.event_requested',
  'message:50000000-0000-0000-0000-000000000001:send', '{}'::jsonb, 2
);

select throws_ok(
  $$ insert into public.communication_outbox (
       organization_id, location_id, aggregate_type, aggregate_id, event_type, idempotency_key
     ) values (
       '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
       'test_fixture', gen_random_uuid(), 'test.event_requested',
       'message:50000000-0000-0000-0000-000000000001:send'
     ) $$,
  '23505', null, 'duplicate outbox idempotency key is rejected'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);
select is((select count(*)::integer from public.communication_consents where superseded_at is null), 1, 'owner can read current consent state');
select isnt(has_table_privilege('authenticated', 'public.provider_events', 'select'), true, 'provider events are not tenant-readable');
select isnt(has_table_privilege('authenticated', 'public.delivery_attempts', 'select'), true, 'delivery attempts are not tenant-readable directly');
select isnt(has_table_privilege('authenticated', 'public.communication_outbox', 'select'), true, 'outbox is not tenant-readable');
select isnt(has_function_privilege('authenticated', 'public.claim_communication_outbox(text,integer,integer)', 'execute'), true, 'tenant users cannot claim outbox work');

reset role;
set local role service_role;
select is(
  (select count(*)::integer from public.claim_communication_outbox('worker-a', 10, 60)),
  1,
  'service worker claims one outbox event'
);
select is(
  (select status::text from public.communication_outbox where id = '74000000-0000-0000-0000-000000000001'),
  'processing',
  'claimed outbox event enters processing state'
);
select is(
  (select status::text from public.fail_communication_outbox('74000000-0000-0000-0000-000000000001', 'worker-a', 'temporary failure')),
  'failed',
  'first processing failure schedules a retry'
);
update public.communication_outbox set available_at = now() - interval '1 second'
where id = '74000000-0000-0000-0000-000000000001';
select is(
  (select count(*)::integer from public.claim_communication_outbox('worker-b', 10, 60)),
  1,
  'failed outbox event can be reclaimed after backoff'
);
select is(
  (select status::text from public.fail_communication_outbox('74000000-0000-0000-0000-000000000001', 'worker-b', 'permanent failure')),
  'dead_letter',
  'outbox enters dead letter after max attempts'
);
select is(
  (select count(*)::integer from public.reliability_events
   where event_type = 'communication_outbox_dead_letter'
     and details->>'outbox_id' = '74000000-0000-0000-0000-000000000001'),
  1,
  'dead letter creates a reliability event'
);
select is(
  (select count(*)::integer from public.audit_logs
   where action = 'communication_consent.recorded'
     and entity_id = '72000000-0000-0000-0000-000000000001'),
  1,
  'consent change creates an audit record'
);

rollback;
