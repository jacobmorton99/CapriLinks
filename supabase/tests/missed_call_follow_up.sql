begin;

create extension if not exists pgtap with schema extensions;
select plan(24);

delete from public.communication_outbox;

select has_function(
  'public', 'ingest_missed_call',
  array['text','text','text','text','text','text','text','text','jsonb'],
  'missed call ingestion RPC exists'
);

-- Pair a phone-channel endpoint with the existing seeded SMS endpoint on the
-- same number, matching how ops would provision missed-call support.
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
insert into public.communication_endpoints (
  id, organization_id, location_id, activated_service_id, channel,
  normalized_address, display_name, provider_key, provider_account_reference, status, capabilities
) values (
  '49200000-0000-0000-0000-000000000099',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '40000000-0000-0000-0000-000000000001',
  'phone', '+15555550147', 'Downtown Voice', 'twilio', 'AC_TEST', 'active', '{}'::jsonb
);

-- ─── FIRST MISSED CALL ──────────────────────────────────────────────────────────

select is(
  (public.ingest_missed_call(
    'twilio', 'AC_TEST', 'CA_MISSED_1', 'CA_MISSED_1',
    '+15555551001', '+15555550147', 'ringing', 'digest-missed-1', '{}'::jsonb
  )->>'duplicate')::boolean,
  false,
  'first missed call is persisted'
);
select is((select count(*)::integer from public.messages where channel = 'phone' and body = 'Missed call' and metadata->>'provider_call_id' = 'CA_MISSED_1'), 1, 'missed call creates one phone-channel log message');
select is((select status::text from public.conversations where customer_phone = '+15555551001' and channel = 'phone'), 'needs_reply', 'missed call opens a phone conversation needing reply');

select is(
  (select ce.channel::text
   from public.messages m
   join public.contact_channel_identities identity on identity.id = m.contact_channel_identity_id
   join public.communication_endpoints ce on ce.id = m.communication_endpoint_id
   where identity.normalized_address = '+15555551001' and m.direction = 'outbound'),
  'sms',
  'follow-up message targets an SMS-channel endpoint, not the phone endpoint'
);
select isnt(
  (select m.communication_endpoint_id
   from public.messages m
   join public.contact_channel_identities identity on identity.id = m.contact_channel_identity_id
   where identity.normalized_address = '+15555551001' and m.direction = 'outbound'),
  '49200000-0000-0000-0000-000000000099'::uuid,
  'follow-up message does not target the phone endpoint id'
);
select is(
  (select m.body from public.messages m
   join public.contact_channel_identities identity on identity.id = m.contact_channel_identity_id
   where identity.normalized_address = '+15555551001' and m.direction = 'outbound'),
  'Hi, thanks for calling Crestline Services Group. Sorry we missed you. How can we help?',
  'follow-up SMS uses the MVP default copy with the location business name interpolated'
);
select is((select count(*)::integer from public.communication_outbox where event_type = 'message.send_requested'), 1, 'follow-up is enqueued through communication_outbox exactly once');
select is(
  (select type::text from public.notifications
   where deduplication_key = 'missed_call:' || (select id from public.provider_events where external_event_id = 'CA_MISSED_1')),
  'lead_follow_up',
  'a lead_follow_up notification row is created'
);

-- ─── DUPLICATE CALLSID IDEMPOTENCY ───────────────────────────────────────────────

select is(
  (public.ingest_missed_call(
    'twilio', 'AC_TEST', 'CA_MISSED_1', 'CA_MISSED_1',
    '+15555551001', '+15555550147', 'ringing', 'digest-missed-1', '{}'::jsonb
  )->>'duplicate')::boolean,
  true,
  'duplicate CallSid is acknowledged idempotently'
);
select is((select count(*)::integer from public.messages where channel = 'phone' and metadata->>'provider_call_id' = 'CA_MISSED_1'), 1, 'duplicate CallSid does not duplicate the missed-call message');
select is((select count(*)::integer from public.communication_outbox where event_type = 'message.send_requested'), 1, 'duplicate CallSid does not enqueue a second follow-up');

-- ─── REPEATED MISSED CALL REUSES THE OPEN PHONE CONVERSATION ────────────────────

select lives_ok(
  $$ select public.ingest_missed_call(
       'twilio', 'AC_TEST', 'CA_MISSED_2', 'CA_MISSED_2',
       '+15555551001', '+15555550147', 'ringing', 'digest-missed-2', '{}'::jsonb
     ) $$,
  'a second missed call from the same caller is ingested'
);
select is((select count(*)::integer from public.conversations where customer_phone = '+15555551001' and channel = 'phone'), 1, 'repeated missed calls from the same caller reuse one open phone conversation');
select is((select count(*)::integer from public.messages where channel = 'phone' and metadata->>'provider_call_id' = 'CA_MISSED_2'), 1, 'the second missed call still creates its own log message');
select is((select unread_count from public.conversations where customer_phone = '+15555551001' and channel = 'phone'), 2, 'unread_count reflects both missed calls on the shared thread');

-- ─── CONTACT REUSE WHEN AN SMS IDENTITY ALREADY EXISTS ──────────────────────────

select lives_ok(
  $$ select public.ingest_inbound_sms(
       'twilio', 'AC_TEST', 'SM_PRIOR_TEXT', 'SM_PRIOR_TEXT', '+15555552002', '+15555550147',
       'Do you have availability Friday?', 'digest-prior-text', '{}'::jsonb
     ) $$,
  'caller has an existing SMS conversation before ever calling'
);
select lives_ok(
  $$ select public.ingest_missed_call(
       'twilio', 'AC_TEST', 'CA_MISSED_3', 'CA_MISSED_3',
       '+15555552002', '+15555550147', 'ringing', 'digest-missed-3', '{}'::jsonb
     ) $$,
  'the same number then calls and is missed'
);
select is(
  (select count(distinct contact_id)::integer
   from public.contact_channel_identities
   where normalized_address = '+15555552002'),
  1,
  'the phone identity resolves to the same contact as the pre-existing SMS identity'
);

-- ─── STOP/CONSENT PREVENTS FOLLOW-UP SMS ENQUEUE ────────────────────────────────

select lives_ok(
  $$ select public.ingest_inbound_sms(
       'twilio', 'AC_TEST', 'SM_STOP_MISSED', 'SM_STOP_MISSED', '+15555553003', '+15555550147',
       'STOP', 'digest-stop-missed', '{}'::jsonb
     ) $$,
  'caller opts out of transactional SMS via STOP before ever calling'
);
select is(
  (public.ingest_missed_call(
    'twilio', 'AC_TEST', 'CA_MISSED_4', 'CA_MISSED_4',
    '+15555553003', '+15555550147', 'ringing', 'digest-missed-4', '{}'::jsonb
  )->>'followup_enqueued')::boolean,
  false,
  'follow-up SMS is not enqueued for an opted-out contact'
);
select is(
  (select count(*)::integer from public.messages
   where direction = 'outbound' and sender_type = 'system'
     and contact_id = (select contact_id from public.contact_channel_identities where normalized_address = '+15555553003' and channel = 'phone')),
  0,
  'no automated follow-up message is created for an opted-out contact'
);
select is((select count(*)::integer from public.messages where channel = 'phone' and metadata->>'provider_call_id' = 'CA_MISSED_4'), 1, 'the missed call itself is still logged even when consent blocks the follow-up');
select is(
  (select detail from public.notifications
   where deduplication_key = 'missed_call:' || (select id from public.provider_events where external_event_id = 'CA_MISSED_4')),
  'A call from +15555553003 was missed. No follow-up text was sent (recipient has opted out of SMS).',
  'the notification reflects that the follow-up was skipped for consent'
);

rollback;
