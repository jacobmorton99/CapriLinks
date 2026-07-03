begin;

create extension if not exists pgtap with schema extensions;
select plan(20);

select has_function('public', 'set_conversation_read_state', array['uuid','boolean'], 'narrow read-state RPC exists');
select has_function('public', 'transition_conversation_status', array['uuid','conversation_status'], 'narrow status RPC exists');
select has_function('public', 'list_assignable_communication_members', array['uuid'], 'narrow assignment directory RPC exists');
select has_function('public', 'get_conversation_delivery_attempts', array['uuid'], 'safe delivery status RPC exists');
select ok('closed' = any(enum_range(null::public.conversation_status)::text[]), 'closed is a supported conversation status');
select isnt(has_table_privilege('authenticated', 'public.conversations', 'update'), true, 'authenticated users cannot update conversations directly');

update public.conversations
set unread_count = 1, status = 'booked', closed_at = null
where id = '50000000-0000-0000-0000-000000000001';

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000104', true);

select lives_ok(
  $$ select public.set_conversation_read_state('50000000-0000-0000-0000-000000000001', true) $$,
  'staff can mark an accessible conversation read'
);
select is((select unread_count from public.conversations where id = '50000000-0000-0000-0000-000000000001'), 0, 'mark read clears unread count');
select lives_ok(
  $$ select public.set_conversation_read_state('50000000-0000-0000-0000-000000000001', false) $$,
  'staff can mark an accessible conversation unread'
);
select is((select unread_count from public.conversations where id = '50000000-0000-0000-0000-000000000001'), 1, 'mark unread restores an unread marker');
select lives_ok(
  $$ select public.transition_conversation_status('50000000-0000-0000-0000-000000000001', 'follow_up') $$,
  'staff can transition an accessible conversation'
);
select throws_ok(
  $$ select public.assign_conversation(
       '50000000-0000-0000-0000-000000000001',
       '00000000-0000-0000-0000-000000000104',
       'staff cannot self-assign'
     ) $$,
  'Conversation assignment access required',
  'staff cannot assign conversations'
);

reset role;
select is((select count(*)::integer from public.audit_logs where entity_id = '50000000-0000-0000-0000-000000000001' and action = 'conversation.read_state_changed' and actor_user_id = '00000000-0000-0000-0000-000000000104'), 2, 'read-state changes are audited');
select is((select count(*)::integer from public.audit_logs where entity_id = '50000000-0000-0000-0000-000000000001' and action = 'conversation.status_transitioned' and actor_user_id = '00000000-0000-0000-0000-000000000104'), 1, 'status transition is audited');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000103', true);
select cmp_ok(
  (select count(*)::integer from public.list_assignable_communication_members('20000000-0000-0000-0000-000000000001')),
  '>=', 3,
  'manager can list active members assignable to the location'
);
select lives_ok(
  $$ select public.assign_conversation(
       '50000000-0000-0000-0000-000000000001',
       '00000000-0000-0000-0000-000000000104',
       'test reassignment'
     ) $$,
  'manager can assign a location member'
);
select is((select assigned_to from public.conversations where id = '50000000-0000-0000-0000-000000000001'), '00000000-0000-0000-0000-000000000104'::uuid, 'assignment updates the conversation owner');
select lives_ok(
  $$ select public.transition_conversation_status('50000000-0000-0000-0000-000000000001', 'closed') $$,
  'manager can close a conversation'
);
select isnt((select closed_at from public.conversations where id = '50000000-0000-0000-0000-000000000001'), null, 'closing records the close timestamp');

reset role;
update public.activated_services set status = 'paused' where id = '40000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000103', true);
select throws_ok(
  $$ select public.transition_conversation_status('50000000-0000-0000-0000-000000000001', 'needs_reply') $$,
  'Communication Hub entitlement is not active',
  'status operations fail closed when the activated service is paused'
);

select * from finish();
rollback;
