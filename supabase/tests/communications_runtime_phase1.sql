begin;

create extension if not exists pgtap with schema extensions;
select plan(17);

select ok((select relrowsecurity from pg_class where oid = 'public.contacts'::regclass), 'contacts has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.contact_channel_identities'::regclass), 'contact identities have RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.communication_endpoints'::regclass), 'communication endpoints have RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.messages'::regclass), 'messages have RLS enabled');

select is(
  (select count(*)::integer from public.conversations where contact_id is null),
  0,
  'existing conversations are backfilled to contacts'
);

insert into public.communication_endpoints (
  id, organization_id, location_id, activated_service_id, channel, normalized_address,
  display_name, provider_key, provider_account_reference, status
) values (
  '70000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '40000000-0000-0000-0000-000000000001',
  'sms', '+14155550147', 'Downtown SMS', 'test', 'TEST_ACCOUNT', 'active'
);

insert into public.messages (
  id, organization_id, location_id, conversation_id, contact_id,
  contact_channel_identity_id, communication_endpoint_id, business_ai_profile_id, profile_revision_id,
  direction, sender_type, body, status
)
select
  '71000000-0000-0000-0000-000000000001', organization_id, location_id, id, contact_id,
  '49100000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000001', business_ai_profile_id,
  '31000000-0000-0000-0000-000000000001', 'inbound', 'contact', 'Hello', 'received'
from public.conversations where id = '50000000-0000-0000-0000-000000000001';

select lives_ok(
  $$ select id from public.messages where id = '71000000-0000-0000-0000-000000000001' $$,
  'tenant-consistent message can be stored'
);

select throws_ok(
  $$ insert into public.contact_channel_identities (
       organization_id, location_id, contact_id, channel, normalized_address
     ) values (
       '10000000-0000-0000-0000-000000000001',
       '20000000-0000-0000-0000-000000000002',
       (select contact_id from public.conversations where id = '50000000-0000-0000-0000-000000000001'),
       'sms', '+15555550101'
     ) $$,
  '23503',
  null,
  'contact identity rejects a cross-location contact'
);

select throws_ok(
  $$ insert into public.messages (
       organization_id, location_id, conversation_id, contact_id, contact_channel_identity_id, business_ai_profile_id,
       direction, sender_type, body, status
     ) select organization_id, '20000000-0000-0000-0000-000000000002', id, contact_id,
       '49100000-0000-0000-0000-000000000001', business_ai_profile_id,
       'inbound', 'contact', 'Wrong tenant', 'received'
     from public.conversations where id = '50000000-0000-0000-0000-000000000001' $$,
  '23503',
  null,
  'message rejects a cross-location conversation'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);

select is(
  (select count(*)::integer from public.messages where id = '71000000-0000-0000-0000-000000000001'),
  1,
  'owner can read messages in an accessible location'
);
select is(
  (select count(*)::integer from public.contacts where id = (
    select contact_id from public.conversations where id = '50000000-0000-0000-0000-000000000001'
  )),
  1,
  'owner can read contacts in an accessible location'
);
select isnt(has_table_privilege('authenticated', 'public.messages', 'insert'), true, 'authenticated cannot directly insert messages');
select isnt(has_table_privilege('authenticated', 'public.conversations', 'delete'), true, 'authenticated cannot directly delete conversations');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000104', true);
select is(
  (select count(*)::integer from public.messages where id = '71000000-0000-0000-0000-000000000001'),
  1,
  'assigned staff can read messages in their location'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000103', true);
select is(
  (select count(*)::integer from public.communication_endpoints where id = '70000000-0000-0000-0000-000000000001'),
  1,
  'assigned manager can read communication endpoints'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000104', true);
select is(
  (select count(*)::integer from public.contacts where location_id = '20000000-0000-0000-0000-000000000002'),
  0,
  'staff cannot read contacts from an unassigned location'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);
select throws_ok(
  $$ insert into public.messages (
       organization_id, location_id, conversation_id, contact_id, business_ai_profile_id,
       direction, sender_type, body, status
     ) select organization_id, location_id, id, contact_id, business_ai_profile_id,
       'outbound', 'user', 'Direct write', 'queued'
     from public.conversations where id = '50000000-0000-0000-0000-000000000001' $$,
  '42501',
  null,
  'tenant users cannot forge operational messages'
);

select is(
  (select count(*)::integer from public.contact_channel_identities identity
   join public.conversations conversation on conversation.contact_id = identity.contact_id
   where conversation.id = '50000000-0000-0000-0000-000000000001'),
  1,
  'legacy conversation identity is preserved during backfill'
);

rollback;
