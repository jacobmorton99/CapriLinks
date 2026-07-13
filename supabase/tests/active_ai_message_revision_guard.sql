begin;

create extension if not exists pgtap with schema extensions;
select plan(10);

select has_function(
  'public',
  'enforce_active_ai_message_revision',
  array[]::text[],
  'AI runtime revision guard exists'
);
select has_trigger(
  'public',
  'messages',
  'enforce_active_ai_message_revision',
  'messages enforce exact AI runtime provenance'
);

update public.activated_services
set status = 'active', activated_at = coalesce(activated_at, now())
where location_id = '20000000-0000-0000-0000-000000000001'
  and service_type = 'ai_front_desk';

insert into public.business_ai_profile_revisions (
  id, business_ai_profile_id, organization_id, location_id,
  version_number, status, business_information, created_by,
  approved_by, approved_at
) values (
  '98000000-0000-0000-0000-000000000001',
  '30000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  99, 'approved', '{"business_name":"Staged candidate"}'::jsonb,
  '00000000-0000-0000-0000-000000000102',
  '00000000-0000-0000-0000-000000000101', now()
);

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

select lives_ok(
  $$
    insert into public.messages (
      organization_id, location_id, conversation_id, contact_id,
      contact_channel_identity_id, communication_endpoint_id,
      business_ai_profile_id, profile_revision_id, channel, direction,
      sender_type, actor_type, body, status
    ) values (
      '10000000-0000-0000-0000-000000000001',
      '20000000-0000-0000-0000-000000000001',
      '50000000-0000-0000-0000-000000000001',
      '49000000-0000-0000-0000-000000000001',
      '49100000-0000-0000-0000-000000000001',
      '49200000-0000-0000-0000-000000000001',
      '30000000-0000-0000-0000-000000000001',
      '31000000-0000-0000-0000-000000000001',
      'sms', 'outbound', 'system', 'ai_agent',
      'AI revision guard valid runtime', 'queued'
    )
  $$,
  'the exact current and active profile revision may author a message'
);
select is(
  (select profile_revision_id
   from public.messages
   where body = 'AI revision guard valid runtime'),
  '31000000-0000-0000-0000-000000000001'::uuid,
  'the accepted AI message retains exact revision provenance'
);

select throws_ok(
  $$
    insert into public.messages (
      organization_id, location_id, conversation_id, contact_id,
      contact_channel_identity_id, communication_endpoint_id,
      business_ai_profile_id, profile_revision_id, channel, direction,
      sender_type, actor_type, body, status
    ) values (
      '10000000-0000-0000-0000-000000000001',
      '20000000-0000-0000-0000-000000000001',
      '50000000-0000-0000-0000-000000000001',
      '49000000-0000-0000-0000-000000000001',
      '49100000-0000-0000-0000-000000000001',
      '49200000-0000-0000-0000-000000000001',
      '30000000-0000-0000-0000-000000000001',
      '98000000-0000-0000-0000-000000000001',
      'sms', 'outbound', 'system', 'ai_agent',
      'AI revision guard staged candidate', 'queued'
    )
  $$,
  'AI-authored messages require the exact active profile revision and Pro service',
  'an approved but not activated candidate revision cannot author runtime output'
);
select is(
  (select count(*)::integer
   from public.messages
   where body = 'AI revision guard staged candidate'),
  0,
  'rejected candidate output leaves no message'
);

update public.activated_services
set status = 'paused', paused_at = now()
where location_id = '20000000-0000-0000-0000-000000000001'
  and service_type = 'ai_front_desk';
select throws_ok(
  $$
    insert into public.messages (
      organization_id, location_id, conversation_id, contact_id,
      contact_channel_identity_id, communication_endpoint_id,
      business_ai_profile_id, profile_revision_id, channel, direction,
      sender_type, actor_type, body, status
    ) values (
      '10000000-0000-0000-0000-000000000001',
      '20000000-0000-0000-0000-000000000001',
      '50000000-0000-0000-0000-000000000001',
      '49000000-0000-0000-0000-000000000001',
      '49100000-0000-0000-0000-000000000001',
      '49200000-0000-0000-0000-000000000001',
      '30000000-0000-0000-0000-000000000001',
      '31000000-0000-0000-0000-000000000001',
      'sms', 'outbound', 'system', 'ai_agent',
      'AI revision guard paused service', 'queued'
    )
  $$,
  'AI-authored messages require the exact active profile revision and Pro service',
  'a paused Pro service cannot author runtime output'
);

update public.activated_services
set status = 'active', paused_at = null
where location_id = '20000000-0000-0000-0000-000000000001'
  and service_type = 'ai_front_desk';
select throws_ok(
  $$
    update public.messages
    set profile_revision_id = '98000000-0000-0000-0000-000000000001'
    where body = 'AI revision guard valid runtime'
  $$,
  'AI message provenance is immutable',
  'stored AI revision provenance cannot be rewritten'
);
select throws_ok(
  $$
    update public.messages
    set actor_type = 'system'
    where body = 'AI revision guard valid runtime'
  $$,
  'AI message provenance is immutable',
  'stored AI authorship cannot be erased'
);

select lives_ok(
  $$
    insert into public.messages (
      organization_id, location_id, conversation_id, contact_id,
      contact_channel_identity_id, communication_endpoint_id,
      channel, direction, sender_type, actor_type, body, status
    ) values (
      '10000000-0000-0000-0000-000000000001',
      '20000000-0000-0000-0000-000000000001',
      '50000000-0000-0000-0000-000000000001',
      '49000000-0000-0000-0000-000000000001',
      '49100000-0000-0000-0000-000000000001',
      '49200000-0000-0000-0000-000000000001',
      'sms', 'outbound', 'system', 'workflow',
      'AI revision guard non-AI workflow', 'queued'
    )
  $$,
  'non-AI messages remain unaffected by the runtime revision guard'
);

select * from finish();
rollback;
