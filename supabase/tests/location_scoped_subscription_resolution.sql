begin;

create extension if not exists pgtap with schema extensions;
select plan(51);

select has_function(
  'public',
  'resolve_location_subscription',
  array['uuid', 'uuid', 'activated_service_type'],
  'location-scoped subscription resolver exists'
);
select isnt(
  has_function_privilege(
    'anon',
    'public.resolve_location_subscription(uuid,uuid,public.activated_service_type)',
    'execute'
  ),
  true,
  'anonymous callers cannot resolve subscriptions'
);

insert into public.organizations (id, name)
values ('91000000-0000-0000-0000-000000000001', 'Location isolation test');

insert into public.locations (id, organization_id, name)
values
  ('92000000-0000-0000-0000-000000000001', '91000000-0000-0000-0000-000000000001', 'Standard location'),
  ('92000000-0000-0000-0000-000000000002', '91000000-0000-0000-0000-000000000001', 'Pro location');

insert into public.organization_memberships (organization_id, user_id, role, status)
values (
  '91000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000102',
  'owner',
  'active'
);

insert into public.subscriptions (
  id,
  organization_id,
  location_id,
  scope,
  plan_code,
  status,
  billing_plan_id,
  entitlements
)
values
  (
    '93000000-0000-0000-0000-000000000001',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    'location',
    'communication_hub_monthly',
    'active',
    (select id from public.billing_plans where plan_code = 'communication_hub_monthly'),
    '{"communication_hub": true}'::jsonb
  ),
  (
    '93000000-0000-0000-0000-000000000002',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000002',
    'location',
    'ai_front_desk_monthly',
    'active',
    (select id from public.billing_plans where plan_code = 'ai_front_desk_monthly'),
    '{"communication_hub": true, "ai_front_desk": true}'::jsonb
  ),
  -- A legacy row deliberately claims Pro at the Standard location. Without a
  -- catalog identity its scope cannot be proven, so the resolver ignores it.
  (
    '93000000-0000-0000-0000-000000000003',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    'location',
    'legacy_pro_claim',
    'active',
    null,
    '{"communication_hub": true, "ai_front_desk": true}'::jsonb
  );

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

update public.subscriptions
set status = 'pending_activation'
where id = '93000000-0000-0000-0000-000000000002';
select is(
  (select plan_code from public.resolve_location_package_identity(
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000002'
  )),
  'ai_front_desk_monthly',
  'pending activation preserves the purchased Pro identity during setup'
);
select is(
  (select count(*)::integer from public.resolve_location_subscription(
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000002',
    'ai_front_desk'
  )),
  0,
  'pending activation package identity does not grant runtime entitlement'
);
update public.subscriptions
set status = 'active'
where id = '93000000-0000-0000-0000-000000000002';

select is(
  (select plan_code from public.resolve_location_subscription(
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    'communication_hub'
  )),
  'communication_hub_monthly',
  'Standard resolves at its own location'
);
select is(
  (select count(*)::integer from public.resolve_location_subscription(
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    'ai_front_desk'
  )),
  0,
  'Standard location does not inherit Pro from another location or a legacy row'
);
select is(
  (select plan_code from public.resolve_location_subscription(
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000002',
    'ai_front_desk'
  )),
  'ai_front_desk_monthly',
  'Pro resolves at its own location'
);
select is(
  (select plan_code from public.resolve_location_subscription(
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000002',
    'communication_hub'
  )),
  'ai_front_desk_monthly',
  'Pro can provide its explicitly granted cumulative Communication Hub entitlement'
);
select is(
  (select count(*)::integer from public.resolve_location_subscription(
    '10000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    'communication_hub'
  )),
  0,
  'a location never resolves through a mismatched organization'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);
select is(
  (select plan_code from public.resolve_location_subscription(
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    null
  )),
  'communication_hub_monthly',
  'an authorized owner can resolve an unambiguous location plan'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000104', true);
select is(
  (select count(*)::integer from public.resolve_location_subscription(
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    null
  )),
  0,
  'an authenticated user without location access gets no subscription data'
);

reset role;

insert into public.business_ai_profiles (
  id, organization_id, location_id, business_name, status
)
values
  (
    '94000000-0000-0000-0000-000000000001',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    'Standard fixture',
    'in_review'
  ),
  (
    '94000000-0000-0000-0000-000000000002',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000002',
    'Pro fixture',
    'active'
  );

insert into public.business_ai_profile_revisions (
  id,
  business_ai_profile_id,
  organization_id,
  location_id,
  version_number,
  status,
  greeting,
  business_information,
  approved_by,
  approved_at
)
values
  (
    '95000000-0000-0000-0000-000000000001',
    '94000000-0000-0000-0000-000000000001',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    1,
    'approved',
    'Hello from Standard',
    '{"business_name": "Standard fixture"}'::jsonb,
    '00000000-0000-0000-0000-000000000101',
    now()
  ),
  (
    '95000000-0000-0000-0000-000000000002',
    '94000000-0000-0000-0000-000000000002',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000002',
    1,
    'approved',
    'Hello from Pro',
    '{"business_name": "Pro fixture"}'::jsonb,
    '00000000-0000-0000-0000-000000000101',
    now()
  );

update public.business_ai_profiles profile
set approved_revision_id = case profile.location_id
      when '92000000-0000-0000-0000-000000000001' then '95000000-0000-0000-0000-000000000001'::uuid
      else '95000000-0000-0000-0000-000000000002'::uuid
    end,
    current_revision_id = case profile.location_id
      when '92000000-0000-0000-0000-000000000001' then null
      else '95000000-0000-0000-0000-000000000002'::uuid
    end
where profile.organization_id = '91000000-0000-0000-0000-000000000001';

insert into public.managed_activations (
  id,
  organization_id,
  location_id,
  business_ai_profile_id,
  profile_revision_id,
  active_profile_revision_id,
  target_subscription_id,
  status,
  owner_user_id
)
values
  (
    '96000000-0000-0000-0000-000000000001',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    '94000000-0000-0000-0000-000000000001',
    '95000000-0000-0000-0000-000000000001',
    null,
    '93000000-0000-0000-0000-000000000001',
    'activation_pending',
    '00000000-0000-0000-0000-000000000102'
  ),
  (
    '96000000-0000-0000-0000-000000000002',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000002',
    '94000000-0000-0000-0000-000000000002',
    '95000000-0000-0000-0000-000000000002',
    '95000000-0000-0000-0000-000000000002',
    '93000000-0000-0000-0000-000000000002',
    'live',
    '00000000-0000-0000-0000-000000000102'
  );

insert into public.activated_services (
  id,
  organization_id,
  location_id,
  business_ai_profile_id,
  profile_revision_id,
  subscription_id,
  service_type,
  status,
  activated_at
)
values
  (
    '97000000-0000-0000-0000-000000000001',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    '94000000-0000-0000-0000-000000000001',
    '95000000-0000-0000-0000-000000000001',
    '93000000-0000-0000-0000-000000000001',
    'communication_hub',
    'active',
    now()
  ),
  (
    '97000000-0000-0000-0000-000000000002',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000002',
    '94000000-0000-0000-0000-000000000002',
    '95000000-0000-0000-0000-000000000002',
    '93000000-0000-0000-0000-000000000002',
    'communication_hub',
    'active',
    now()
  ),
  (
    '97000000-0000-0000-0000-000000000003',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000002',
    '94000000-0000-0000-0000-000000000002',
    '95000000-0000-0000-0000-000000000002',
    '93000000-0000-0000-0000-000000000002',
    'ai_front_desk',
    'active',
    now()
  );

insert into public.communication_endpoints (
  id,
  organization_id,
  location_id,
  activated_service_id,
  channel,
  normalized_address,
  provider_key,
  provider_account_reference,
  external_reference,
  status
)
values
  (
    '98000000-0000-0000-0000-000000000001',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    '97000000-0000-0000-0000-000000000001',
    'phone',
    '+15555559101',
    'vapi',
    'vapi-location-isolation',
    'vapi-standard-location',
    'active'
  ),
  (
    '98000000-0000-0000-0000-000000000002',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000002',
    '97000000-0000-0000-0000-000000000003',
    'phone',
    '+15555559102',
    'vapi',
    'vapi-location-isolation',
    'vapi-pro-location',
    'active'
  );

-- The final activation function is intentionally overridden after the phone
-- routing foundation. Supply verified evidence here so this isolation test
-- exercises the production activation path, not the pre-phone interim body.
insert into public.phone_routing_setups (
  id,
  organization_id,
  location_id,
  environment_type,
  provider_slug,
  provider_name,
  instruction_version,
  instruction_snapshot,
  forwarding_method,
  destination_endpoint_id,
  status,
  rollback_instructions
)
values
  (
    '99000000-0000-0000-0000-000000000001',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    'cloud_phone',
    'test-provider',
    'Test Provider',
    'test-v1',
    '{"source": "pgTAP fixture"}'::jsonb,
    'cloud_phone_rule',
    '98000000-0000-0000-0000-000000000001',
    'verified',
    'Disable the test forwarding rule.'
  ),
  (
    '99000000-0000-0000-0000-000000000002',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000002',
    'cloud_phone',
    'test-provider',
    'Test Provider',
    'test-v1',
    '{"source": "pgTAP fixture"}'::jsonb,
    'cloud_phone_rule',
    '98000000-0000-0000-0000-000000000002',
    'verified',
    'Disable the test forwarding rule.'
  );

insert into public.phone_routing_verifications (
  phone_routing_setup_id,
  organization_id,
  location_id,
  scenario,
  status,
  evidence,
  verified_by,
  verified_at
)
select
  fixture.setup_id,
  '91000000-0000-0000-0000-000000000001',
  fixture.location_id,
  scenario,
  'passed',
  '{"observed": true}'::jsonb,
  '00000000-0000-0000-0000-000000000101',
  now()
from (values
  ('99000000-0000-0000-0000-000000000001'::uuid, '92000000-0000-0000-0000-000000000001'::uuid),
  ('99000000-0000-0000-0000-000000000002'::uuid, '92000000-0000-0000-0000-000000000002'::uuid)
) as fixture(setup_id, location_id)
cross join unnest(array[
  'no_answer',
  'caller_id',
  'voicemail_conflict',
  'team_notification',
  'lead_creation',
  'rollback'
]) as scenario;

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

select ok(
  public.has_active_communication_entitlement('92000000-0000-0000-0000-000000000001'),
  'Standard has active communications through its exact subscription'
);
select isnt(
  public.check_entitlement(
    '91000000-0000-0000-0000-000000000001',
    'ai_front_desk',
    '92000000-0000-0000-0000-000000000001'
  ),
  true,
  'Standard does not gain the Pro activated service from another location'
);
select ok(
  public.check_entitlement(
    '91000000-0000-0000-0000-000000000001',
    'ai_front_desk',
    '92000000-0000-0000-0000-000000000002'
  ),
  'Pro has AI Front Desk through its exact subscription and service'
);

select isnt(
  (public.resolve_voice_assistant_request(
    'vapi',
    'vapi-location-isolation',
    'evt-standard-isolation',
    'call-standard-isolation',
    '+15555550001',
    '+15555559101',
    'digest-standard-isolation',
    '{}'::jsonb
  )->>'resolved')::boolean,
  true,
  'Standard voice does not activate because another location has Pro'
);
select is(
  public.resolve_voice_assistant_request(
    'vapi',
    'vapi-location-isolation',
    'evt-standard-isolation-2',
    'call-standard-isolation-2',
    '+15555550001',
    '+15555559101',
    'digest-standard-isolation-2',
    '{}'::jsonb
  )->>'reason',
  'not_entitled',
  'Standard voice fails closed as not entitled'
);
select ok(
  (public.resolve_voice_assistant_request(
    'vapi',
    'vapi-location-isolation',
    'evt-pro-isolation',
    'call-pro-isolation',
    '+15555550002',
    '+15555559102',
    'digest-pro-isolation',
    '{}'::jsonb
  )->>'resolved')::boolean,
  'Pro voice resolves at the Pro location'
);
select is(
  (select subscription_plan_code
   from (
     select public.resolve_voice_assistant_request(
       'vapi',
       'vapi-location-isolation',
       'evt-pro-isolation',
       'call-pro-isolation',
       '+15555550002',
       '+15555559102',
       'digest-pro-isolation',
       '{}'::jsonb
     ) as result
   ) duplicate_call
   cross join lateral jsonb_to_record(duplicate_call.result) as response(subscription_plan_code text)),
  'ai_front_desk_monthly',
  'duplicate Pro voice resolution preserves the exact location plan'
);

reset role;
insert into public.business_ai_profile_revisions (
  id,
  business_ai_profile_id,
  organization_id,
  location_id,
  version_number,
  status,
  greeting,
  business_information,
  submitted_at
)
values (
  '95000000-0000-0000-0000-000000000003',
  '94000000-0000-0000-0000-000000000002',
  '91000000-0000-0000-0000-000000000001',
  '92000000-0000-0000-0000-000000000002',
  2,
  'in_review',
  'Hello from staged Pro revision',
  '{"business_name": "Pro fixture"}'::jsonb,
  now()
);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000101', true);
select lives_ok(
  $$ select public.approve_business_ai_profile_revision('95000000-0000-0000-0000-000000000003') $$,
  'a newer Pro revision can enter setup while the prior revision stays live'
);
select is(
  (select status::text from public.managed_activations where id = '96000000-0000-0000-0000-000000000002'),
  'activation_pending',
  'newly approved revision is preparation-only'
);
select is(
  (select active_profile_revision_id from public.managed_activations where id = '96000000-0000-0000-0000-000000000002'),
  '95000000-0000-0000-0000-000000000002'::uuid,
  'preparation preserves the prior active runtime revision'
);

reset role;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(
  public.resolve_voice_assistant_request(
    'vapi',
    'vapi-location-isolation',
    'evt-pro-staged-revision',
    'call-pro-staged-revision',
    '+15555550003',
    '+15555559102',
    'digest-pro-staged-revision',
    '{}'::jsonb
  )->>'approved_revision_id',
  '95000000-0000-0000-0000-000000000002',
  'voice remains on live revision A while approved revision B is staged'
);

update public.subscriptions
set status = 'past_due',
    grace_period_ends_at = now() + interval '7 days'
where id = '93000000-0000-0000-0000-000000000002';

select ok(
  public.has_active_communication_entitlement('92000000-0000-0000-0000-000000000002'),
  'past-due Pro retains communication access during the billing grace period'
);
select ok(
  (public.resolve_voice_assistant_request(
    'vapi',
    'vapi-location-isolation',
    'evt-pro-past-due',
    'call-pro-past-due',
    '+15555550002',
    '+15555559102',
    'digest-pro-past-due',
    '{}'::jsonb
  )->>'resolved')::boolean,
  'past-due Pro retains voice access during the billing grace period'
);

reset role;
update public.subscriptions
set grace_period_ends_at = now() - interval '1 second'
where id = '93000000-0000-0000-0000-000000000002';

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select isnt(
  public.has_active_communication_entitlement('92000000-0000-0000-0000-000000000002'),
  true,
  'an expired past-due grace period grants no communication runtime even before cron suspension'
);
select is(
  public.resolve_voice_assistant_request(
    'vapi',
    'vapi-location-isolation',
    'evt-pro-grace-expired',
    'call-pro-grace-expired',
    '+15555550002',
    '+15555559102',
    'digest-pro-grace-expired',
    '{}'::jsonb
  )->>'reason',
  'not_entitled',
  'an expired past-due grace period grants no voice runtime even before cron suspension'
);

reset role;
update public.subscriptions
set grace_period_ends_at = now() + interval '7 days'
where id = '93000000-0000-0000-0000-000000000002';

update public.communication_endpoints
set status = 'paused'
where id = '98000000-0000-0000-0000-000000000002';
update public.communication_endpoints
set status = 'active'
where id = '98000000-0000-0000-0000-000000000002';

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(
  public.resolve_voice_assistant_request(
    'vapi',
    'vapi-location-isolation',
    'evt-pro-route-reverify',
    'call-pro-route-reverify',
    '+15555550002',
    '+15555559102',
    'digest-pro-route-reverify',
    '{}'::jsonb
  )->>'reason',
  'routing_not_verified',
  'reactivating an endpoint cannot resume voice until the exact route is fully reverified'
);

reset role;
-- Activation must keep provisioning through the billing grace period, not only
-- allow reads and voice before failing at the activated-services loop.
update public.subscriptions
set status = 'past_due',
    grace_period_ends_at = now() + interval '7 days'
where id = '93000000-0000-0000-0000-000000000001';

-- Simulate the pre-fix stale binding: the Standard service points at the Pro
-- subscription from the other location. Activation must repair, not preserve,
-- that cross-location reference.
update public.activated_services
set subscription_id = '93000000-0000-0000-0000-000000000002'
where id = '97000000-0000-0000-0000-000000000001';
update public.phone_routing_verifications
set verified_at = now() - interval '1 second'
where phone_routing_setup_id = '99000000-0000-0000-0000-000000000001';

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000101', true);
select throws_ok(
  $$ select public.activate_business_ai_profile('94000000-0000-0000-0000-000000000001') $$,
  'Required phone routing verification evidence is incomplete',
  'evidence older than the bound subscription update cannot activate a package'
);

reset role;
update public.phone_routing_verifications
set verified_at = now() + interval '1 second'
where phone_routing_setup_id = '99000000-0000-0000-0000-000000000001';

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000101', true);
select lives_ok(
  $$ select public.activate_business_ai_profile('94000000-0000-0000-0000-000000000001') $$,
  'location-scoped activation succeeds for Standard during the past-due grace period'
);
select is(
  (select subscription_id
   from public.activated_services
   where location_id = '92000000-0000-0000-0000-000000000001'
     and service_type = 'communication_hub'),
  '93000000-0000-0000-0000-000000000001'::uuid,
  'activation repairs the service binding to the Standard location subscription'
);
select is(
  (select count(*)::integer
   from public.activated_services
   where location_id = '92000000-0000-0000-0000-000000000001'
     and service_type = 'ai_front_desk'),
  0,
  'activation does not provision Pro at the Standard location'
);

reset role;
insert into public.subscriptions (
  id,
  organization_id,
  location_id,
  scope,
  plan_code,
  status,
  billing_plan_id,
  entitlements
)
values (
  '93000000-0000-0000-0000-000000000007',
  '91000000-0000-0000-0000-000000000001',
  '92000000-0000-0000-0000-000000000001',
  'location',
  'ai_front_desk_monthly',
  'pending_activation',
  (select id from public.billing_plans where plan_code = 'ai_front_desk_monthly'),
  '{"communication_hub": true, "ai_front_desk": true}'::jsonb
);
update public.managed_activations
set status = 'activation_pending', target_subscription_id = null
where id = '96000000-0000-0000-0000-000000000001';

update public.subscriptions
set entitlements = '{"ai_front_desk": true}'::jsonb
where id = '93000000-0000-0000-0000-000000000007';

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000101', true);
select throws_ok(
  $$ select public.prepare_business_ai_profile_activation('94000000-0000-0000-0000-000000000001') $$,
  'Activation package entitlements are not cumulative',
  'setup rejects Pro entitlement shapes that omit the Standard layer'
);

reset role;
update public.subscriptions
set entitlements = '{"communication_hub": true, "ai_front_desk": true}'::jsonb
where id = '93000000-0000-0000-0000-000000000007';

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000101', true);
select lives_ok(
  $$ select public.prepare_business_ai_profile_activation('94000000-0000-0000-0000-000000000001') $$,
  'upgrade setup binds the one pending Pro package before endpoint provisioning'
);
select is(
  (select target_subscription_id from public.managed_activations where id = '96000000-0000-0000-0000-000000000001'),
  '93000000-0000-0000-0000-000000000007'::uuid,
  'pending Pro is the durable activation target instead of the older active Standard package'
);
select is(
  (select subscription_id from public.activated_services
   where location_id = '92000000-0000-0000-0000-000000000001'
     and service_type = 'communication_hub'),
  '93000000-0000-0000-0000-000000000001'::uuid,
  'upgrade setup preserves the currently active Standard runtime binding'
);
select is(
  (select status::text || ':' || subscription_id::text from public.activated_services
   where location_id = '92000000-0000-0000-0000-000000000001'
     and service_type = 'ai_front_desk'),
  'setup:93000000-0000-0000-0000-000000000007',
  'upgrade setup creates the missing non-runtime Pro service row'
);

reset role;
update public.activated_services
set status = 'cancelled'
where location_id = '92000000-0000-0000-0000-000000000001'
  and service_type = 'ai_front_desk';
update public.subscriptions
set status = 'active'
where id = '93000000-0000-0000-0000-000000000007';
update public.phone_routing_verifications
set verified_at = now()
where phone_routing_setup_id = '99000000-0000-0000-0000-000000000001';

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000101', true);
select throws_ok(
  $$ select public.activate_business_ai_profile('94000000-0000-0000-0000-000000000001') $$,
  'Target package service is not active',
  'final activation refuses to reactivate a cancelled target package service'
);
select is(
  (select status::text from public.activated_services
   where location_id = '92000000-0000-0000-0000-000000000001'
     and service_type = 'ai_front_desk'),
  'cancelled',
  'failed final activation preserves the cancelled service state'
);

reset role;
update public.activated_services
set status = 'setup'
where location_id = '92000000-0000-0000-0000-000000000001'
  and service_type = 'ai_front_desk';

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000101', true);
select lives_ok(
  $$ select public.activate_business_ai_profile('94000000-0000-0000-0000-000000000001') $$,
  'reviewed setup state permits final activation of the exact Pro target'
);
select is(
  (select status::text || ':' || subscription_id::text from public.activated_services
   where location_id = '92000000-0000-0000-0000-000000000001'
     and service_type = 'communication_hub'),
  'active:93000000-0000-0000-0000-000000000001',
  'the exact Standard layer remains bound to Standard during Pro activation'
);
select is(
  (select status::text || ':' || subscription_id::text from public.activated_services
   where location_id = '92000000-0000-0000-0000-000000000001'
     and service_type = 'ai_front_desk'),
  'active:93000000-0000-0000-0000-000000000007',
  'the Pro layer activates against the exact bound Pro subscription'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);
select lives_ok(
  $$ select public.cancel_subscription(
    '93000000-0000-0000-0000-000000000001',
    'Upgrade transition regression',
    false
  ) $$,
  'an organization owner can retire the lower Standard package after upgrading to Pro'
);

reset role;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(
  (select subscription_id from public.activated_services
   where location_id = '92000000-0000-0000-0000-000000000001'
     and service_type = 'communication_hub'),
  '93000000-0000-0000-0000-000000000007'::uuid,
  'retiring Standard rebinds the active Communication Hub layer to cumulative Pro'
);
select ok(
  public.has_active_communication_entitlement('92000000-0000-0000-0000-000000000001'),
  'retiring Standard does not interrupt Communication Hub while Pro remains active'
);

reset role;
update public.subscriptions
set status = 'active',
    grace_period_ends_at = null
where id = '93000000-0000-0000-0000-000000000001';

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(
  (select subscription_id from public.activated_services
   where location_id = '92000000-0000-0000-0000-000000000001'
     and service_type = 'communication_hub'),
  '93000000-0000-0000-0000-000000000001'::uuid,
  'restoring Standard moves Communication Hub back to the exact lower-layer package'
);
select ok(
  public.has_active_communication_entitlement('92000000-0000-0000-0000-000000000001'),
  'restoring Standard preserves Communication Hub entitlement'
);

reset role;
update public.subscriptions
set status = 'cancelled'
where id = '93000000-0000-0000-0000-000000000007';

insert into public.subscriptions (
  id,
  organization_id,
  location_id,
  scope,
  plan_code,
  status,
  billing_plan_id,
  entitlements
)
values (
  '93000000-0000-0000-0000-000000000004',
  '91000000-0000-0000-0000-000000000001',
  null,
  'organization',
  'ai_business_operations_monthly',
  'active',
  (select id from public.billing_plans where plan_code = 'ai_business_operations_monthly'),
  '{"ai_business_operations": true}'::jsonb
);

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(
  (select count(*)::integer from public.resolve_location_subscription(
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    'ai_business_operations'
  )),
  0,
  'legacy organization-scoped Pro+ fails closed at the Standard location'
);
select is(
  (select count(*)::integer from public.resolve_location_subscription(
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000002',
    'ai_business_operations'
  )),
  0,
  'legacy organization-scoped Pro+ fails closed at the Pro location'
);
select is(
  (select plan_code from public.resolve_location_subscription(
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    null
  )),
  'communication_hub_monthly',
  'workspace plan resolution ignores unresolved organization-scoped Pro+ and keeps the exact Standard identity'
);

reset role;
insert into public.subscriptions (
  id,
  organization_id,
  location_id,
  scope,
  plan_code,
  status,
  billing_plan_id,
  entitlements
)
values
  (
    '93000000-0000-0000-0000-000000000005',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    'location',
    'ai_front_desk_monthly',
    'active',
    (select id from public.billing_plans where plan_code = 'ai_front_desk_monthly'),
    '{"communication_hub": true, "ai_front_desk": true}'::jsonb
  ),
  (
    '93000000-0000-0000-0000-000000000006',
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    'location',
    'ai_front_desk_annual',
    'active',
    (select id from public.billing_plans where plan_code = 'ai_front_desk_annual'),
    '{"ai_front_desk": true}'::jsonb
  );

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(
  (select count(*)::integer from public.resolve_location_subscription(
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    'ai_front_desk'
  )),
  0,
  'two equally applicable Pro subscriptions fail closed as ambiguous'
);
select is(
  (select subscription_id from public.resolve_location_subscription(
    '91000000-0000-0000-0000-000000000001',
    '92000000-0000-0000-0000-000000000001',
    'communication_hub'
  )),
  '93000000-0000-0000-0000-000000000001'::uuid,
  'an exact Standard package outranks cumulative Communication Hub grants'
);

rollback;
