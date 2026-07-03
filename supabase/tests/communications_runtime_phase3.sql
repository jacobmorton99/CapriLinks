begin;

create extension if not exists pgtap with schema extensions;
select plan(29);

delete from public.communication_outbox;

select ok((select relrowsecurity from pg_class where oid = 'public.conversation_assignments'::regclass), 'conversation assignments has RLS enabled');
select has_function('public', 'ingest_inbound_sms', array['text','text','text','text','text','text','text','text','jsonb'], 'inbound SMS RPC exists');
select has_function('public', 'queue_sms_reply', array['uuid','text','uuid','text','text[]'], 'server-gated outbound SMS queue RPC exists');
select has_function('public', 'apply_sms_delivery_receipt', array['text','text','text','text','delivery_attempt_status','text','text','text','jsonb'], 'delivery receipt RPC exists');

select throws_ok(
  $$ insert into public.communication_endpoints (
       organization_id, location_id, activated_service_id, channel, normalized_address,
       provider_key, status
     ) values (
       '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
       '40000000-0000-0000-0000-000000000001', 'sms', '+15555550000', 'twilio', 'active'
     ) $$,
  '23514', null, 'active SMS endpoints require a provider account reference'
);

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(
  (public.ingest_inbound_sms(
    'twilio', 'AC_TEST', 'SM_INBOUND_1', 'SM_INBOUND_1', '+15555550999', '+15555550147',
    'Need help with an appointment', 'digest-inbound-1', '{"num_media":"0"}'::jsonb
  )->>'duplicate')::boolean,
  false,
  'first inbound SMS is persisted'
);
select is((select count(*)::integer from public.messages where provider_event_id is not null and body = 'Need help with an appointment'), 1, 'inbound event creates one message');
select is((select status::text from public.conversations where customer_phone = '+15555550999'), 'needs_reply', 'inbound message opens a conversation needing reply');
select is((select profile_revision_id from public.messages where body = 'Need help with an appointment'), '31000000-0000-0000-0000-000000000001'::uuid, 'inbound message pins the active runtime revision');
select is((select status::text from public.provider_events where external_event_id = 'SM_INBOUND_1'), 'processed', 'inbound provider event is marked processed');
select is(
  (public.ingest_inbound_sms(
    'twilio', 'AC_TEST', 'SM_INBOUND_1', 'SM_INBOUND_1', '+15555550999', '+15555550147',
    'Need help with an appointment', 'digest-inbound-1', '{}'::jsonb
  )->>'duplicate')::boolean,
  true,
  'duplicate inbound provider event is acknowledged idempotently'
);
select is((select count(*)::integer from public.messages where body = 'Need help with an appointment'), 1, 'duplicate inbound event does not duplicate the message');

select lives_ok(
  $$ select public.ingest_inbound_sms(
       'twilio', 'AC_TEST', 'SM_STOP_1', 'SM_STOP_1', '+15555550999', '+15555550147',
       'STOP', 'digest-stop-1', '{}'::jsonb
     ) $$,
  'STOP keyword is ingested'
);
select is(
  (select status::text from public.communication_consents consent
   join public.contact_channel_identities identity on identity.id = consent.contact_channel_identity_id
   where identity.normalized_address = '+15555550999' and consent.superseded_at is null),
  'opted_out',
  'STOP records a current transactional opt-out'
);

reset role;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select throws_ok(
  $$ select public.queue_sms_reply(
       (select id from public.conversations where customer_phone = '+15555550999'),
       'This reply must be blocked',
       '00000000-0000-0000-0000-000000000102',
       'test_allowlist',
       array['+15555550999']::text[]
     ) $$,
  'Communication consent does not permit this outbound message',
  'human reply is blocked while the contact is opted out'
);

reset role;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select lives_ok(
  $$ select public.ingest_inbound_sms(
       'twilio', 'AC_TEST', 'SM_START_1', 'SM_START_1', '+15555550999', '+15555550147',
       'START', 'digest-start-1', '{}'::jsonb
     ) $$,
  'START keyword is ingested'
);

reset role;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select lives_ok(
  $$ select public.queue_sms_reply(
       (select id from public.conversations where customer_phone = '+15555550999'),
       'A human-authored reply',
       '00000000-0000-0000-0000-000000000102',
       'test_allowlist',
       array['+15555550999']::text[]
     ) $$,
  'authorized owner can queue a human SMS reply after opt-in'
);
select is((select count(*)::integer from public.messages where body = 'A human-authored reply' and sender_type = 'user'), 1, 'queued reply records the human sender');
reset role;
select is((select count(*)::integer from public.communication_outbox where event_type = 'message.send_requested'), 1, 'queued reply creates one durable outbox event');

reset role;
update public.activated_services set status = 'paused'
where id = '40000000-0000-0000-0000-000000000001';
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select throws_ok(
  $$ select public.queue_sms_reply(
       (select id from public.conversations where customer_phone = '+15555550999'),
       'Blocked without entitlement',
       '00000000-0000-0000-0000-000000000102',
       'test_allowlist',
       array['+15555550999']::text[]
     ) $$,
  'Communication Hub entitlement is not active',
  'server-side activated service enforcement blocks outbound SMS'
);

reset role;
update public.activated_services set status = 'active'
where id = '40000000-0000-0000-0000-000000000001';
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
insert into public.delivery_attempts (
  organization_id, location_id, message_id, communication_endpoint_id,
  provider_key, attempt_number, provider_message_id, status, submitted_at
)
select organization_id, location_id, id, communication_endpoint_id,
  'twilio', 1, 'SM_OUTBOUND_1', 'submitted', now()
from public.messages where body = 'A human-authored reply';

select is(
  public.apply_sms_delivery_receipt(
    'twilio', 'AC_TEST', 'SM_OUTBOUND_1:delivered:', 'SM_OUTBOUND_1', 'delivered',
    'digest-delivered-1', null, null, '{"message_status":"delivered"}'::jsonb
  )->>'status',
  'delivered',
  'delivery receipt advances the attempt to delivered'
);
select is((select status::text from public.messages where body = 'A human-authored reply'), 'delivered', 'delivery receipt advances the message to delivered');
select is(
  (public.apply_sms_delivery_receipt(
    'twilio', 'AC_TEST', 'SM_OUTBOUND_1:delivered:', 'SM_OUTBOUND_1', 'delivered',
    'digest-delivered-1', null, null, '{}'::jsonb
  )->>'duplicate')::boolean,
  true,
  'duplicate delivery receipt is acknowledged idempotently'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);
select lives_ok(
  $$ select public.assign_conversation(
       (select id from public.conversations where customer_phone = '+15555550999'),
       '00000000-0000-0000-0000-000000000103',
       'Manager follow-up'
     ) $$,
  'owner can assign a conversation to a location member'
);
select throws_ok(
  $$ select public.assign_conversation(
       (select id from public.conversations where customer_phone = '+15555550999'),
       '00000000-0000-0000-0000-000000000101',
       'Invalid cross-tenant assignment'
     ) $$,
  'Assignee must be an active member of the conversation location',
  'assignment rejects users outside the tenant location'
);
select is((select count(*)::integer from public.conversation_assignments where ended_at is null and conversation_id = (select id from public.conversations where customer_phone = '+15555550999')), 1, 'assignment history has one active owner');

reset role;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
update public.messages set status = 'queued' where body = 'A human-authored reply';
select is((select count(*)::integer from public.claim_sms_communication_outbox(
  'phase3-test-worker', 'test_allowlist', array['+15555550999']::text[], 10, 60
)), 1, 'SMS worker can claim the allowlisted queued reply');
select is(
  (select status::text from public.quarantine_communication_outbox(
    (select id from public.communication_outbox where locked_by = 'phase3-test-worker'),
    'phase3-test-worker', 'ambiguous', 'Provider acceptance could not be determined'
  )),
  'dead_letter',
  'ambiguous transport result is quarantined without retry'
);
select is((select count(*)::integer from public.reliability_events where event_type = 'communication_delivery_quarantined'), 1, 'quarantine creates an operational reliability event');

rollback;
