begin;

create extension if not exists pgtap with schema extensions;
select plan(14);

delete from public.communication_outbox;
delete from public.messages where body like 'Outbound gate test%';

select is(
  (select capabilities->>'outbound' from public.communication_endpoints where id = '49200000-0000-0000-0000-000000000001'),
  'false',
  'pending A2P endpoint has production outbound disabled'
);
select is(
  (select capabilities->>'a2p_10dlc_status' from public.communication_endpoints where id = '49200000-0000-0000-0000-000000000001'),
  'pending',
  'seed endpoint remains pending A2P approval'
);
select throws_ok(
  $$ update public.communication_endpoints
     set capabilities = capabilities || '{"outbound":true,"a2p_10dlc_status":"pending"}'::jsonb
     where id = '49200000-0000-0000-0000-000000000001' $$,
  '23514', null,
  'database constraint rejects production outbound while A2P is pending'
);

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select throws_ok(
  $$ select public.queue_sms_reply(
       '50000000-0000-0000-0000-000000000001', 'Outbound gate test disabled',
       '00000000-0000-0000-0000-000000000102', 'disabled', array['+15555550101']::text[]
     ) $$,
  'SMS outbound is disabled',
  'disabled mode blocks queueing outbound SMS'
);
select is((select count(*)::integer from public.messages where body = 'Outbound gate test disabled'), 0, 'disabled mode creates no outbound message');
select is((select count(*)::integer from public.communication_outbox), 0, 'disabled mode creates no outbox work');

select is(
  (public.ingest_inbound_sms(
    'twilio', 'AC_TEST', 'SM_GATE_INBOUND_1', 'SM_GATE_INBOUND_1', '+15555550888', '+15555550147',
    'Inbound works while outbound is disabled', 'digest-gate-inbound-1', '{}'::jsonb
  )->>'duplicate')::boolean,
  false,
  'inbound SMS persists independently of outbound mode'
);
select is((select count(*)::integer from public.messages where body = 'Inbound works while outbound is disabled'), 1, 'inbound webhook persistence remains operational');

select throws_ok(
  $$ select public.queue_sms_reply(
       '50000000-0000-0000-0000-000000000001', 'Outbound gate test not allowlisted',
       '00000000-0000-0000-0000-000000000102', 'test_allowlist', array['+15555550999']::text[]
     ) $$,
  'SMS recipient is not in the test allowlist',
  'test mode rejects recipients outside the exact allowlist'
);
select throws_ok(
  $$ select public.queue_sms_reply(
       '50000000-0000-0000-0000-000000000001', 'Outbound gate test production pending',
       '00000000-0000-0000-0000-000000000102', 'production', array[]::text[]
     ) $$,
  'SMS production outbound requires A2P approval',
  'production mode rejects a pending A2P endpoint'
);
select lives_ok(
  $$ select public.queue_sms_reply(
       '50000000-0000-0000-0000-000000000001', 'Outbound gate test allowlisted',
       '00000000-0000-0000-0000-000000000102', 'test_allowlist', array['+15555550101']::text[]
     ) $$,
  'test mode queues an explicitly allowlisted recipient'
);
select is((select count(*)::integer from public.claim_sms_communication_outbox(
  'disabled-worker', 'disabled', array['+15555550101']::text[], 10, 60
)), 0, 'disabled worker claims no outbound SMS jobs');
select is((select count(*)::integer from public.claim_communication_outbox('generic-worker', 10, 60)), 0, 'generic worker cannot bypass the SMS-specific gate');
select is((select count(*)::integer from public.claim_sms_communication_outbox(
  'allowlist-worker', 'test_allowlist', array['+15555550101']::text[], 10, 60
)), 1, 'test worker claims only an eligible allowlisted SMS job');

rollback;
