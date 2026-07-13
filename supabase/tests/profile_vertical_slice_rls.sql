begin;

create extension if not exists pgtap with schema extensions;
select plan(35);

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
select throws_ok(
  $$ select public.save_phone_routing_setup_selection(
       '20000000-0000-0000-0000-000000000001',
       'cloud_phone',
       'other',
       'Unauthorized Carrier',
       null
     ) $$,
  'Phone setup edit access required',
  'staff cannot bypass the phone setup action by calling the RPC directly'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);
select lives_ok(
  $$ select public.save_phone_routing_setup_selection(
       '20000000-0000-0000-0000-000000000002',
       'cloud_phone',
       'other',
       'Carrier A',
       null
     ) $$,
  'owner can save phone setup for an accessible non-live location'
);

reset role;
update public.phone_routing_setups
set status = 'verified',
    instruction_version = 'carrier-a-v1',
    instruction_source_url = 'https://example.test/carrier-a',
    instruction_snapshot = '{"carrier":"A"}'::jsonb,
    forwarding_method = 'provider_support',
    rollback_instructions = 'Disable the Carrier A forwarding rule.'
where location_id = '20000000-0000-0000-0000-000000000002';

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);
select lives_ok(
  $$ select public.save_phone_routing_setup_selection(
       '20000000-0000-0000-0000-000000000002',
       'cloud_phone',
       'other',
       'Carrier B',
       null
     ) $$,
  'owner can change the provider before go-live'
);
select is(
  (select instruction_version from public.phone_routing_setups where location_id = '20000000-0000-0000-0000-000000000002'),
  null,
  'changing a free-form provider name clears stale instruction metadata'
);
select is(
  (select status from public.phone_routing_setups where location_id = '20000000-0000-0000-0000-000000000002'),
  'needs_discovery',
  'changing a free-form provider name requires fresh discovery and verification'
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
select throws_ok(
  $$ select public.activate_business_ai_profile('30000000-0000-0000-0000-000000000001') $$,
  'Verified phone routing is required before activation',
  'platform admin cannot activate without verified phone routing'
);

reset role;

insert into public.communication_endpoints (
  id, organization_id, location_id, activated_service_id, channel,
  normalized_address, display_name, provider_key, provider_account_reference,
  external_reference, status, capabilities
)
values (
  '49200000-0000-0000-0000-000000000099',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '40000000-0000-0000-0000-000000000001',
  'phone',
  '+15555550999',
  'Verified hidden destination',
  'vapi',
  'vapi-pgtap-fixture',
  'vapi-pgtap-fixture',
  'active',
  '{"voice":true,"inbound":true}'::jsonb
);

insert into public.phone_routing_setups (
  id, organization_id, location_id, environment_type, provider_slug,
  provider_name, instruction_version, instruction_snapshot,
  forwarding_method, destination_endpoint_id, status, rollback_instructions
)
values (
  '49300000-0000-0000-0000-000000000099',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  'cloud_phone',
  'test-provider',
  'Test Provider',
  'pgtap-v1',
  '{"source":"profile vertical-slice pgTAP fixture"}'::jsonb,
  'cloud_phone_rule',
  '49200000-0000-0000-0000-000000000099',
  'verified',
  'Disable the test forwarding rule and place a confirmation call.'
);

insert into public.phone_routing_verifications (
  phone_routing_setup_id, organization_id, location_id, scenario, status,
  evidence, verified_by, verified_at
)
select
  '49300000-0000-0000-0000-000000000099',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  scenario,
  'passed',
  '{"observed":true}'::jsonb,
  '00000000-0000-0000-0000-000000000101',
  now()
from unnest(array[
  'no_answer',
  'caller_id',
  'voicemail_conflict',
  'team_notification',
  'lead_creation',
  'rollback'
]) as scenario;

update public.phone_routing_verifications
set status = 'not_applicable',
    evidence = '{}'::jsonb,
    notes = 'Deliberately invalid for a package-mandatory outcome.'
where phone_routing_setup_id = '49300000-0000-0000-0000-000000000099'
  and scenario = 'team_notification';

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000101', true);
select throws_ok(
  $$ select public.activate_business_ai_profile('30000000-0000-0000-0000-000000000001') $$,
  'Required phone routing verification evidence is incomplete',
  'team notification cannot be marked not applicable for activation'
);

reset role;
update public.phone_routing_verifications
set status = 'passed',
    evidence = '{"observed":true}'::jsonb,
    notes = null
where phone_routing_setup_id = '49300000-0000-0000-0000-000000000099'
  and scenario = 'team_notification';

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000101', true);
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

reset role;
update public.communication_endpoints
set normalized_address = '+15555550888'
where id = '49200000-0000-0000-0000-000000000099';

select is(
  (select count(*)::integer from public.phone_routing_verifications
   where phone_routing_setup_id = '49300000-0000-0000-0000-000000000099'),
  0,
  'changing the exact destination identity deletes all historical verification evidence'
);
select is(
  (select status::text from public.phone_routing_setups
   where id = '49300000-0000-0000-0000-000000000099'),
  'verification_required',
  'changing the exact destination identity invalidates route readiness'
);
select is(
  (select instruction_snapshot from public.phone_routing_setups
   where id = '49300000-0000-0000-0000-000000000099'),
  '{}'::jsonb,
  'changing destination identity clears the endpoint-specific instruction snapshot'
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000101', true);
select lives_ok(
  $$ select public.configure_phone_routing_instructions(
       '49300000-0000-0000-0000-000000000099',
       'cloud_phone_rule',
       '49200000-0000-0000-0000-000000000099',
       'pgtap-v2',
       null,
       '{"source":"reconfigured after endpoint identity change"}'::jsonb,
       'Disable the replacement forwarding rule and place a confirmation call.'
     ) $$,
  'platform operations can reconfigure instructions for the changed endpoint'
);
select lives_ok(
  $$ select public.record_phone_routing_verification(
       '49300000-0000-0000-0000-000000000099',
       'no_answer',
       'passed',
       '{"observed":true}'::jsonb,
       null
     ) $$,
  'recording one new endpoint test succeeds without reusing historical evidence'
);
select is(
  (select status::text from public.phone_routing_setups
   where id = '49300000-0000-0000-0000-000000000099'),
  'verification_required',
  'one new scenario cannot restore verified status after endpoint identity changes'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);
select throws_ok(
  $$ select public.save_phone_routing_setup_selection(
       '20000000-0000-0000-0000-000000000001',
       'mobile',
       null,
       null,
       null
     ) $$,
  'Phone routing changes for a live location require CapriLinks support',
  'customer phone setup changes are locked after go-live'
);

select * from finish();
rollback;
