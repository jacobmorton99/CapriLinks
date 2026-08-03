begin;

create extension if not exists pgtap with schema extensions;
select plan(45);

select ok((select relrowsecurity from pg_class where oid = 'public.organization_invitations'::regclass), 'organization invitations have RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.organization_invitation_locations'::regclass), 'invitation location scopes have RLS enabled');
select col_is_null('public', 'leads', 'business_ai_profile_id', 'human-created leads do not require an AI profile');
select col_is_null('public', 'tasks', 'business_ai_profile_id', 'human-created tasks do not require an AI profile');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000104', true);
select ok(public.has_organization_capability('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'reply_to_communications'), 'staff can reply at an assigned location');
select isnt(public.has_organization_capability('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'assign_conversations'), true, 'staff cannot assign conversations');
select ok(public.has_organization_capability('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'manage_leads'), 'staff can manage leads at an assigned location');
select ok(public.has_organization_capability('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'manage_tasks'), 'staff can manage tasks at an assigned location');
select isnt(public.has_organization_capability('10000000-0000-0000-0000-000000000001', null, 'invite_users'), true, 'staff cannot invite users');
select isnt(public.has_organization_capability('10000000-0000-0000-0000-000000000001', null, 'change_settings'), true, 'staff cannot change organization settings');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000103', true);
select ok(public.has_organization_capability('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'assign_conversations'), 'manager can assign conversations at an assigned location');
select isnt(public.has_organization_capability('10000000-0000-0000-0000-000000000001', null, 'invite_users'), true, 'manager cannot invite users');
select isnt(public.has_organization_capability('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'manage_leads'), true, 'manager cannot manage leads at an unassigned location');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);
select ok(public.has_organization_capability('10000000-0000-0000-0000-000000000001', null, 'invite_users'), 'owner can invite users');
select ok(public.has_organization_capability('10000000-0000-0000-0000-000000000001', null, 'change_settings'), 'owner can change organization settings');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000104', true);
select lives_ok(
  $$ insert into public.leads (
       id, organization_id, location_id, business_ai_profile_id, name, source, stage
     ) values (
       '81000000-0000-0000-0000-000000000001',
       '10000000-0000-0000-0000-000000000001',
       '20000000-0000-0000-0000-000000000001',
       null, 'Human-created lead', 'manual', 'new'
     ) $$,
  'staff can create a tenant-scoped human lead'
);
select is((select business_ai_profile_id from public.leads where id = '81000000-0000-0000-0000-000000000001'), null, 'human lead persists without an AI profile');
select lives_ok(
  $$ update public.leads set stage = 'qualified', next_step = 'Call customer'
     where id = '81000000-0000-0000-0000-000000000001' $$,
  'staff can transition a lead at an assigned location'
);

reset role;
select is((select count(*)::integer from public.audit_logs where entity_id = '81000000-0000-0000-0000-000000000001' and action = 'lead.transitioned'), 1, 'lead transition creates one audit record');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000104', true);
select throws_ok(
  $$ insert into public.tasks (
       id, organization_id, location_id, business_ai_profile_id, lead_id,
       title, assigned_to, priority, status
     ) values (
       '82000000-0000-0000-0000-000000000001',
       '10000000-0000-0000-0000-000000000001',
       '20000000-0000-0000-0000-000000000001',
       null, '81000000-0000-0000-0000-000000000001',
       'Human-created task', '00000000-0000-0000-0000-000000000104', 'normal', 'open'
     ) $$,
  'Pro+ task management entitlement required',
  'staff cannot create tasks for a Pro location even with the role capability'
);
select is((select count(*)::integer from public.tasks where id = '82000000-0000-0000-0000-000000000001'), 0, 'package-blocked task does not persist');

reset role;
select is((select count(*)::integer from public.audit_logs where entity_id = '82000000-0000-0000-0000-000000000001' and action = 'task.created'), 0, 'package-blocked task creates no audit record');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);
select throws_ok(
  $$ insert into public.tasks (
       organization_id, location_id, title, assigned_to
     ) values (
       '10000000-0000-0000-0000-000000000001',
       '20000000-0000-0000-0000-000000000002',
       'Invalid cross-location assignment',
       '00000000-0000-0000-0000-000000000103'
     ) $$,
  'Pro+ task management entitlement required',
  'task writes fail closed before cross-location assignment on an unentitled location'
);

reset role;
select throws_ok(
  $$ insert into public.leads (
       organization_id, location_id, conversation_id, name, source
     ) values (
       '10000000-0000-0000-0000-000000000001',
       '20000000-0000-0000-0000-000000000002',
       '50000000-0000-0000-0000-000000000001',
       'Cross-tenant lead', 'manual'
     ) $$,
  '23503', null,
  'lead conversation linkage must match tenant and location'
);

insert into public.notifications (
  id, organization_id, location_id, recipient_user_id, type, title, detail,
  action_url, metadata, deduplication_key
) values (
  '83000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000104',
  'action_required', 'Review lead', 'A lead requires review.',
  '/leads?lead=81000000-0000-0000-0000-000000000001',
  '{"source":"test"}'::jsonb, 'lead:81000000-0000-0000-0000-000000000001:review'
);
select isnt(has_table_privilege('authenticated', 'public.notifications', 'update'), true, 'authenticated users have no direct notification update privilege');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000104', true);
select lives_ok(
  $$ select public.mark_notification_reviewed('83000000-0000-0000-0000-000000000001') $$,
  'recipient can review a notification through the narrow RPC'
);
select isnt((select reviewed_at from public.notifications where id = '83000000-0000-0000-0000-000000000001'), null, 'notification review timestamp is persisted');

reset role;
select is((select count(*)::integer from public.audit_logs where entity_id = '83000000-0000-0000-0000-000000000001' and action = 'notification.reviewed'), 1, 'notification review is audited');
select throws_ok(
  $$ insert into public.notifications (
       organization_id, location_id, recipient_user_id, type, title, detail, deduplication_key
     ) values (
       '10000000-0000-0000-0000-000000000001',
       '20000000-0000-0000-0000-000000000001',
       '00000000-0000-0000-0000-000000000104',
       'action_required', 'Duplicate', 'Duplicate event',
       'lead:81000000-0000-0000-0000-000000000001:review'
     ) $$,
  '23505', null,
  'notification deduplication key prevents duplicate scoped events'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000103', true);
select throws_ok(
  $$ select public.create_organization_invitation(
       '10000000-0000-0000-0000-000000000001', 'blocked@example.test', 'staff',
       array['20000000-0000-0000-0000-000000000001']::uuid[],
       repeat('b', 64), now() + interval '7 days'
     ) $$,
  'Organization invitation access required',
  'manager cannot create organization invitations'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);
select lives_ok(
  $$ select public.create_organization_invitation(
       '10000000-0000-0000-0000-000000000001', 'jacobmorton99@gmail.com', 'staff',
       array['20000000-0000-0000-0000-000000000001']::uuid[],
       '7917a684a9047c85662001d5bbee5f8fce83563cc860f34a33c3b2ee8c17272b',
       now() + interval '7 days'
     ) $$,
  'owner can create a hash-only scoped invitation'
);
select isnt(has_table_privilege('authenticated', 'public.organization_invitations', 'select'), true, 'invitation token hashes are not directly tenant-readable');

reset role;
select is((select status::text from public.organization_invitations where email = 'jacobmorton99@gmail.com'), 'pending', 'new invitation begins pending');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'b6d4b63d-446b-4a41-aa62-1f6fdbee7f3f', true);
select lives_ok(
  $$ select public.accept_organization_invitation('portal-invite-token') $$,
  'matching authenticated user can accept the raw invitation token'
);

reset role;
select is((select status::text from public.organization_memberships where organization_id = '10000000-0000-0000-0000-000000000001' and user_id = 'b6d4b63d-446b-4a41-aa62-1f6fdbee7f3f'), 'active', 'invitation acceptance creates an active organization membership');
select is((select count(*)::integer from public.location_memberships where location_id = '20000000-0000-0000-0000-000000000001' and user_id = 'b6d4b63d-446b-4a41-aa62-1f6fdbee7f3f'), 1, 'invitation acceptance applies location scope');
select is((select status::text from public.organization_invitations where email = 'jacobmorton99@gmail.com'), 'accepted', 'accepted invitation records terminal lifecycle state');

insert into public.user_platform_roles (user_id, role, granted_by) values
  ('00000000-0000-0000-0000-000000000102', 'operations', '00000000-0000-0000-0000-000000000101'),
  ('00000000-0000-0000-0000-000000000103', 'support', '00000000-0000-0000-0000-000000000101'),
  ('00000000-0000-0000-0000-000000000104', 'analyst', '00000000-0000-0000-0000-000000000101')
on conflict do nothing;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);
select ok(public.has_admin_capability('profile_review'), 'operations can review profiles');
select ok(public.has_admin_capability('subscription_manage'), 'operations can manage subscriptions');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000103', true);
select ok(public.has_admin_capability('support_manage'), 'support role can manage support operations');
select isnt(public.has_admin_capability('profile_review'), true, 'support role cannot review profiles');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000104', true);
select ok(public.has_admin_capability('analytics_view'), 'analyst can view analytics');
select isnt(public.has_admin_capability('tenant_directory_view'), true, 'analyst cannot browse tenant directory PII');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000101', true);
select ok(public.has_admin_capability('subscription_manage'), 'platform admin has every admin capability');
select throws_ok(
  $$ select public.assign_conversation(
       '50000000-0000-0000-0000-000000000001',
       '00000000-0000-0000-0000-000000000103', 'staff must not assign'
     ) $$,
  'Conversation assignment access required',
  'non-member platform identity cannot use tenant conversation assignment'
);

select * from finish();
rollback;
