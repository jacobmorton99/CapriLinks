begin;

create extension if not exists pgtap with schema extensions;
select plan(21);

select isnt(
  has_table_privilege('anon', 'public.organizations', 'select'),
  true,
  'anonymous role has no direct tenant table access'
);
select isnt(
  has_function_privilege('anon', 'public.create_customer_foundation(text,text,text)', 'execute'),
  true,
  'anonymous role cannot execute authenticated onboarding RPCs'
);

set local role authenticated;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);
select ok(public.can_access_location('20000000-0000-0000-0000-000000000001'), 'owner can access first location');
select ok(public.can_access_location('20000000-0000-0000-0000-000000000002'), 'owner can access every organization location');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000103', true);
select ok(public.can_access_location('20000000-0000-0000-0000-000000000001'), 'manager can access assigned location');
select isnt(public.can_access_location('20000000-0000-0000-0000-000000000002'), true, 'manager cannot access unassigned location');
select ok(public.has_org_role('10000000-0000-0000-0000-000000000001', array['manager']::public.organization_role[]), 'manager retains organization role');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000104', true);
select ok(public.can_access_location('20000000-0000-0000-0000-000000000001'), 'staff can view assigned location');
select isnt(public.can_access_location('20000000-0000-0000-0000-000000000002'), true, 'staff cannot view unassigned location');
select isnt(public.has_org_role('10000000-0000-0000-0000-000000000001', array['owner','admin','manager']::public.organization_role[]), true, 'staff has no edit or submit role');
select throws_ok(
  $$ select public.create_business_ai_profile_draft('31000000-0000-0000-0000-000000000001') $$,
  'Profile edit access required',
  'staff cannot create a profile draft'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);
select lives_ok(
  $$ select public.create_business_ai_profile_draft('31000000-0000-0000-0000-000000000001') $$,
  'owner can create a draft from an approved revision'
);
select is(
  (select current_revision_id::text from public.business_ai_profiles where id = '30000000-0000-0000-0000-000000000001'),
  '31000000-0000-0000-0000-000000000001',
  'draft does not replace active runtime revision'
);
select lives_ok(
  $$ select public.submit_business_ai_profile_revision(id)
     from public.business_ai_profile_revisions
     where business_ai_profile_id = '30000000-0000-0000-0000-000000000001' and status = 'draft' $$,
  'owner can submit the draft for review'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000101', true);
select lives_ok(
  $$ select public.approve_business_ai_profile_revision(id)
     from public.business_ai_profile_revisions
     where business_ai_profile_id = '30000000-0000-0000-0000-000000000001' and status = 'in_review' $$,
  'platform admin can approve and create activation pending state'
);
select is(
  (select current_revision_id::text from public.business_ai_profiles where id = '30000000-0000-0000-0000-000000000001'),
  '31000000-0000-0000-0000-000000000001',
  'approval does not replace active runtime revision'
);
select is(
  (select active_profile_revision_id::text from public.managed_activations where business_ai_profile_id = '30000000-0000-0000-0000-000000000001'),
  '31000000-0000-0000-0000-000000000001',
  'activation pending preserves the active runtime revision'
);
select lives_ok(
  $$ select public.activate_business_ai_profile('30000000-0000-0000-0000-000000000001') $$,
  'platform admin can manually activate the approved revision'
);
select isnt(
  (select current_revision_id::text from public.business_ai_profiles where id = '30000000-0000-0000-0000-000000000001'),
  '31000000-0000-0000-0000-000000000001',
  'runtime revision changes only after manual activation'
);
select is(
  (select version_number from public.get_active_business_ai_profile_revision('20000000-0000-0000-0000-000000000001')),
  2,
  'runtime resolver returns only the manually activated approved revision'
);
select is(
  (select count(*)::integer from public.activated_services service
   join public.business_ai_profiles profile on profile.id = service.business_ai_profile_id
   where service.business_ai_profile_id = '30000000-0000-0000-0000-000000000001'
     and service.profile_revision_id <> profile.current_revision_id),
  0,
  'activated services advance to the active runtime revision'
);

select * from finish();
rollback;
