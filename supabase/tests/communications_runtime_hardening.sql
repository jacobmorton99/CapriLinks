begin;

create extension if not exists pgtap with schema extensions;
select plan(36);

select ok((select relrowsecurity from pg_class where oid = 'public.contact_addresses'::regclass), 'canonical contact addresses have RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.communication_assets'::regclass), 'communication assets have RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.message_parts'::regclass), 'message parts have RLS enabled');

select is((select count(*)::integer from public.contact_addresses where normalized_address = '+15555550101'), 1, 'existing SMS identity is backfilled to one canonical phone address');
select ok((select contact_address_id is not null from public.contact_channel_identities where id = '49100000-0000-0000-0000-000000000001'), 'existing channel identity references a canonical address');
select ok((select integration_connection_id is not null from public.communication_endpoints where id = '49200000-0000-0000-0000-000000000001'), 'existing endpoint references a provider connection');
select matches(
  (select pg_get_expr(indpred, indrelid)
   from pg_index where indexrelid = 'public.conversations_one_open_sms_thread_idx'::regclass),
  'sms',
  'open-thread uniqueness is explicitly scoped to SMS'
);
select col_is_null('public', 'conversations', 'business_ai_profile_id', 'conversation AI profile linkage is nullable');
select col_is_null('public', 'messages', 'business_ai_profile_id', 'message AI profile linkage is nullable');
select col_is_null('public', 'messages', 'body', 'message body is nullable for multipart content');

update public.managed_activations set status = 'failed'
where id = '33000000-0000-0000-0000-000000000001';

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select lives_ok(
  $$ select public.ingest_inbound_sms(
       'twilio', 'AC_TEST', 'SM_HARDENING_NO_AI', 'SM_HARDENING_NO_AI',
       '+15555550888', '+15555550147', 'Human message without AI',
       'digest-hardening-no-ai', '{}'::jsonb
     ) $$,
  'human inbound SMS works without an active AI profile'
);
select is((select business_ai_profile_id from public.messages where body = 'Human message without AI'), null, 'human inbound message does not require an AI profile');
select is((select profile_revision_id from public.messages where body = 'Human message without AI'), null, 'human inbound message does not require an AI revision');

reset role;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select lives_ok(
  $$ select public.queue_sms_reply(
       (select id from public.conversations where customer_phone = '+15555550888'),
       'Human reply without AI',
       '00000000-0000-0000-0000-000000000102',
       'test_allowlist',
       array['+15555550888']::text[]
     ) $$,
  'human outbound SMS works without an active AI profile'
);
reset role;
select is((select business_ai_profile_id from public.messages where body = 'Human reply without AI'), null, 'human outbound message has no synthetic AI profile linkage');
select is((select actor_type::text from public.messages where body = 'Human reply without AI'), 'human_user', 'human outbound actor provenance is explicit');

select lives_ok(
  $$ insert into public.contact_channel_identities (
       organization_id, location_id, contact_id, channel, normalized_address, display_address
     ) select organization_id, location_id, contact_id, 'phone', normalized_address, display_address
       from public.contact_channel_identities where normalized_address = '+15555550888' and channel = 'sms' $$,
  'a phone capability can be added for the same canonical E.164 address'
);
select is(
  (select count(distinct contact_address_id)::integer from public.contact_channel_identities where normalized_address = '+15555550888'),
  1,
  'phone and SMS capabilities share one canonical address'
);

insert into public.contact_channel_identities (
  organization_id, location_id, contact_id, channel, normalized_address, display_address, is_primary
)
select organization_id, location_id, id, 'email', 'customer@example.test', 'customer@example.test', true
from public.contacts where id = (select contact_id from public.conversations where customer_phone = '+15555550888');

select lives_ok(
  $$ insert into public.communication_endpoints (
       organization_id, location_id, activated_service_id, channel, normalized_address,
       provider_key, provider_account_reference, status
     ) values (
       '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
       '40000000-0000-0000-0000-000000000001', 'email', 'inbox@example.test',
       'future-email-provider', 'EMAIL_ACCOUNT', 'active'
     ) $$,
  'future channel endpoint receives a tenant-safe provider connection'
);

select lives_ok(
  $$ insert into public.conversations (
       organization_id, location_id, business_ai_profile_id, activated_service_id,
       contact_id, communication_endpoint_id, customer_name, customer_email, channel, status
     )
     select contact.organization_id, contact.location_id, null, '40000000-0000-0000-0000-000000000001',
       contact.id, endpoint.id, contact.display_name, 'customer@example.test', 'email', 'needs_reply'
     from public.contacts contact
     cross join public.communication_endpoints endpoint
     where contact.id = (select contact_id from public.conversations where customer_phone = '+15555550888')
       and endpoint.normalized_address = 'inbox@example.test';
     insert into public.conversations (
       organization_id, location_id, business_ai_profile_id, activated_service_id,
       contact_id, communication_endpoint_id, customer_name, customer_email, channel, status
     )
     select contact.organization_id, contact.location_id, null, '40000000-0000-0000-0000-000000000001',
       contact.id, endpoint.id, contact.display_name, 'customer@example.test', 'email', 'needs_reply'
     from public.contacts contact
     cross join public.communication_endpoints endpoint
     where contact.id = (select contact_id from public.conversations where customer_phone = '+15555550888')
       and endpoint.normalized_address = 'inbox@example.test' $$,
  'multiple future email threads are not blocked by SMS uniqueness'
);

select throws_ok(
  $$ insert into public.messages (
       organization_id, location_id, conversation_id, contact_id, contact_channel_identity_id,
       communication_endpoint_id, channel, direction, sender_type, actor_type, body, status
     )
     select conversation.organization_id, conversation.location_id, conversation.id, conversation.contact_id,
       identity.id, conversation.communication_endpoint_id, 'sms', 'inbound', 'contact', 'human_contact',
       'Mismatched channel', 'received'
     from public.conversations conversation
     join public.contact_channel_identities identity on identity.contact_id = conversation.contact_id and identity.channel = 'email'
     where conversation.customer_phone = '+15555550888' $$,
  '23503', null, 'message channel must match its contact identity and conversation'
);

select throws_ok(
  $$ insert into public.communication_consents (
       organization_id, location_id, contact_id, contact_channel_identity_id,
       channel, purpose, status, source
     )
     select identity.organization_id, identity.location_id, identity.contact_id, identity.id,
       'sms', 'transactional', 'granted', 'invalid-channel-test'
     from public.contact_channel_identities identity
     where identity.normalized_address = 'customer@example.test' $$,
  '23503', null, 'consent channel must match its contact identity'
);

select lives_ok(
  $$ do $multipart$
     declare created_message_id uuid;
     begin
       insert into public.messages (
         organization_id, location_id, conversation_id, contact_id, contact_channel_identity_id,
         communication_endpoint_id, channel, direction, sender_type, actor_type, body, status
       )
       select conversation.organization_id, conversation.location_id, conversation.id, conversation.contact_id,
         identity.id, conversation.communication_endpoint_id, 'sms', 'outbound', 'system', 'workflow', null, 'queued'
       from public.conversations conversation
       join public.contact_channel_identities identity on identity.contact_id = conversation.contact_id and identity.channel = 'sms'
       where conversation.customer_phone = '+15555550888'
       returning id into created_message_id;
       insert into public.message_parts (
         organization_id, location_id, message_id, sequence_number, part_type, content
       ) values (
         '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
         created_message_id, 1, 'structured', '{"kind":"future-media-message"}'
       );
       set constraints all immediate;
     end
     $multipart$ $$,
  'multipart message may omit the legacy body when a valid part exists'
);

select throws_ok(
  $$ do $empty$
     begin
       insert into public.messages (
         organization_id, location_id, conversation_id, contact_id, contact_channel_identity_id,
         communication_endpoint_id, channel, direction, sender_type, actor_type, body, status
       )
       select conversation.organization_id, conversation.location_id, conversation.id, conversation.contact_id,
         identity.id, conversation.communication_endpoint_id, 'sms', 'outbound', 'system', 'workflow', null, 'queued'
       from public.conversations conversation
       join public.contact_channel_identities identity on identity.contact_id = conversation.contact_id and identity.channel = 'sms'
       where conversation.customer_phone = '+15555550888';
       set constraints all immediate;
     end
     $empty$ $$,
  'Message requires a body or at least one message part',
  'empty messages are rejected by deferred content validation'
);

select throws_ok(
  $$ insert into public.messages (
       organization_id, location_id, conversation_id, contact_id, contact_channel_identity_id,
       communication_endpoint_id, channel, direction, sender_type, actor_type, body, status
     )
     select conversation.organization_id, conversation.location_id, conversation.id, conversation.contact_id,
       identity.id, conversation.communication_endpoint_id, 'sms', 'outbound', 'system', 'ai_agent',
       'Unlinked AI output', 'queued'
     from public.conversations conversation
     join public.contact_channel_identities identity on identity.contact_id = conversation.contact_id and identity.channel = 'sms'
     where conversation.customer_phone = '+15555550888' $$,
  '23514', null, 'AI actor provenance requires profile and revision linkage'
);

insert into public.provider_events (
  organization_id, location_id, communication_endpoint_id, provider_key,
  provider_account_reference, external_event_id, event_category, event_type, payload_digest
) values (
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '49200000-0000-0000-0000-000000000001', 'twilio', 'AC_TEST', 'SHARED_EXTERNAL_ID',
  'inbound', 'message.received', 'digest-shared-inbound'
);
select lives_ok(
  $$ insert into public.provider_events (
       organization_id, location_id, communication_endpoint_id, provider_key,
       provider_account_reference, external_event_id, event_category, event_type, payload_digest
     ) values (
       '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
       '49200000-0000-0000-0000-000000000001', 'twilio', 'AC_TEST', 'SHARED_EXTERNAL_ID',
       'delivery', 'message.delivery_status', 'digest-shared-delivery'
     ) $$,
  'provider event IDs may be reused across distinct event namespaces'
);
select throws_ok(
  $$ insert into public.provider_events (
       organization_id, location_id, communication_endpoint_id, provider_key,
       provider_account_reference, external_event_id, event_category, event_type, payload_digest
     ) values (
       '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
       '49200000-0000-0000-0000-000000000001', 'twilio', 'AC_TEST', 'SHARED_EXTERNAL_ID',
       'inbound', 'message.received', 'digest-duplicate'
     ) $$,
  '23505', null, 'exact provider event namespace remains idempotent'
);

insert into public.integration_connections (
  organization_id, location_id, provider_key, external_account_reference,
  display_name, purpose, connection_status
) values (
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002',
  'wrong-scope-provider', 'WRONG_SCOPE', 'Wrong scope', 'Tenant consistency test', 'connected'
);
select throws_ok(
  $$ insert into public.communication_endpoints (
       organization_id, location_id, activated_service_id, integration_connection_id,
       channel, normalized_address, provider_key, provider_account_reference, status
     ) values (
       '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
       '40000000-0000-0000-0000-000000000001',
       (select id from public.integration_connections where external_account_reference = 'WRONG_SCOPE'),
       'sms', '+15555550777', 'wrong-scope-provider', 'WRONG_SCOPE', 'paused'
     ) $$,
  '23503', null, 'endpoint cannot reference a provider connection from another tenant location'
);

update public.conversations set external_thread_id = 'EMAIL_THREAD_SHARED'
where id = (select id from public.conversations where channel = 'email' order by id::text limit 1);
select throws_ok(
  $$ update public.conversations set external_thread_id = 'EMAIL_THREAD_SHARED'
     where id = (select id from public.conversations where channel = 'email' order by id::text offset 1 limit 1) $$,
  '23505', null, 'external channel thread IDs are unique per endpoint and channel'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);
select ok((select count(*) > 0 from public.contact_addresses), 'authorized tenant user can read canonical addresses');
select isnt(has_table_privilege('authenticated', 'public.communication_assets', 'insert'), true, 'tenant users cannot directly insert communication assets');
select isnt(has_table_privilege('authenticated', 'public.message_parts', 'insert'), true, 'tenant users cannot directly insert message parts');
reset role;

select ok((select count(*) > 0 from public.message_parts where part_type = 'text'), 'existing and runtime text messages have normalized text parts');
select ok((select count(*) > 0 from public.integration_connections where provider_key = 'twilio' and organization_id is not null), 'Twilio endpoint uses a tenant-scoped provider connection');
select is((select count(*)::integer from public.communication_endpoints where integration_connection_id is null), 0, 'all communication endpoints have provider connection linkage');
select is((select count(*)::integer from public.messages where channel is null or actor_type is null), 0, 'all messages have channel and actor provenance');

rollback;
