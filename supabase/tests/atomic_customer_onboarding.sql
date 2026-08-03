begin;

create extension if not exists pgtap with schema extensions;
select plan(20);

select has_function(
  'public',
  'complete_customer_onboarding_setup',
  array['text', 'text', 'text', 'text', 'text', 'text', 'text', 'text', 'text', 'text'],
  'transactional customer onboarding RPC exists'
);
select ok(
  has_function_privilege(
    'authenticated',
    'public.complete_customer_onboarding_setup(text,text,text,text,text,text,text,text,text,text)',
    'execute'
  ),
  'authenticated customers can execute the transactional onboarding RPC'
);
select isnt(
  has_function_privilege(
    'anon',
    'public.complete_customer_onboarding_setup(text,text,text,text,text,text,text,text,text,text)',
    'execute'
  ),
  true,
  'anonymous callers cannot execute transactional onboarding'
);
select isnt(
  has_function_privilege(
    'authenticated',
    'public.create_customer_foundation(text,text,text)',
    'execute'
  ),
  true,
  'the retired non-atomic foundation RPC is unavailable to browser clients'
);
select isnt(
  has_table_privilege('authenticated', 'public.customer_onboarding_setups', 'select'),
  true,
  'customers cannot read onboarding idempotency records directly'
);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, email_change,
  email_change_token_new, recovery_token
) values
  (
    '00000000-0000-0000-0000-000000000000',
    '97000000-0000-0000-0000-000000000001',
    'authenticated', 'authenticated', 'onboarding-one@example.test',
    crypt('LocalOnboarding123!', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
    now(), now(), '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '97000000-0000-0000-0000-000000000002',
    'authenticated', 'authenticated', 'onboarding-two@example.test',
    crypt('LocalOnboarding123!', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
    now(), now(), '', '', '', ''
  );

set local role authenticated;
select set_config('request.jwt.claim.sub', '97000000-0000-0000-0000-000000000001', true);

select throws_ok(
  $$
    select public.complete_customer_onboarding_setup(
      'standard', 'Forged Legal Tenant', '(555) 555-0100', 'legal',
      'Seattle, WA', 'America/Los_Angeles',
      'Missed-call callback essentials', 'Send all leads to me first',
      'Professional', 'Notify me right away'
    )
  $$,
  'That business category is not available in self-serve setup',
  'a forged category is rejected by database authority'
);

reset role;
select is(
  (select count(*)::integer from public.organization_memberships
   where user_id = '97000000-0000-0000-0000-000000000001'),
  0,
  'validation failure creates no tenant membership'
);

create function public.test_reject_onboarding_completion()
returns trigger
language plpgsql
as $$
begin
  if new.user_id = '97000000-0000-0000-0000-000000000002'::uuid then
    raise exception 'forced final-step failure';
  end if;
  return new;
end;
$$;
create trigger test_reject_onboarding_completion
before insert on public.customer_onboarding_setups
for each row execute function public.test_reject_onboarding_completion();

set local role authenticated;
select set_config('request.jwt.claim.sub', '97000000-0000-0000-0000-000000000002', true);
select throws_ok(
  $$
    select public.complete_customer_onboarding_setup(
      'pro', 'Rollback HVAC', '(555) 555-0101', 'hvac',
      'Portland, OR', 'America/Los_Angeles',
      'Live AI Receptionist', 'Send leads to my team',
      'Friendly', 'Send a basic response and notify me'
    )
  $$,
  'forced final-step failure',
  'a failure at the final write aborts onboarding'
);

reset role;
select is(
  (select count(*)::integer from public.organization_memberships
   where user_id = '97000000-0000-0000-0000-000000000002'),
  0,
  'final-step failure rolls back the whole tenant graph'
);
drop trigger test_reject_onboarding_completion on public.customer_onboarding_setups;
drop function public.test_reject_onboarding_completion();

set local role authenticated;
select set_config('request.jwt.claim.sub', '97000000-0000-0000-0000-000000000001', true);
select lives_ok(
  $$
    select public.complete_customer_onboarding_setup(
      'standard', 'Atomic Restoration', '(555) 555-0102', 'restoration',
      'Tacoma, WA', 'America/Los_Angeles',
      'Missed-call callback essentials', 'Send all leads to me first',
      'Warm and helpful', 'Notify me right away'
    )
  $$,
  'a valid Standard setup completes in one call'
);

reset role;
select is(
  (select count(*)::integer from public.customer_onboarding_setups
   where user_id = '97000000-0000-0000-0000-000000000001'),
  1,
  'one durable idempotency record is stored'
);
select ok(
  (
    select count(*) = 1
    from public.customer_onboarding_setups setup
    join public.organizations organization on organization.id = setup.organization_id
    join public.locations location on location.id = setup.location_id
    join public.business_ai_profiles profile on profile.id = setup.business_ai_profile_id
    join public.business_ai_profile_revisions revision on revision.id = setup.profile_revision_id
    join public.organization_memberships membership
      on membership.organization_id = setup.organization_id
     and membership.user_id = setup.user_id
     and membership.role = 'owner'
     and membership.status = 'active'
    join public.location_memberships location_membership
      on location_membership.location_id = setup.location_id
     and location_membership.user_id = setup.user_id
     and location_membership.role = 'owner'
    where setup.user_id = '97000000-0000-0000-0000-000000000001'
      and location.organization_id = organization.id
      and profile.organization_id = organization.id
      and profile.location_id = location.id
      and revision.business_ai_profile_id = profile.id
      and profile.working_revision_id = revision.id
      and profile.current_revision_id is null
  ),
  'the tenant, location, membership, profile, and draft are tenant-consistent'
);
select is(
  (
    select location.phone
    from public.customer_onboarding_setups setup
    join public.locations location on location.id = setup.location_id
    where setup.user_id = '97000000-0000-0000-0000-000000000001'
  ),
  '(555) 555-0102',
  'location basics are committed with the tenant graph'
);
select ok(
  (
    select revision.services @> '[{"name":"Restoration"}]'::jsonb
       and revision.service_areas @> '[{"name":"Tacoma, WA"}]'::jsonb
       and revision.communication_rules @> '["Onboarding selected package: standard"]'::jsonb
    from public.customer_onboarding_setups setup
    join public.business_ai_profile_revisions revision
      on revision.id = setup.profile_revision_id
    where setup.user_id = '97000000-0000-0000-0000-000000000001'
  ),
  'the approved category and package-bounded preferences are stored in the draft'
);
select is(
  (
    select count(*)::integer
    from public.subscriptions subscription
    join public.customer_onboarding_setups setup
      on setup.organization_id = subscription.organization_id
    where setup.user_id = '97000000-0000-0000-0000-000000000001'
  ),
  0,
  'onboarding does not invent a trial or paid subscription before checkout'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '97000000-0000-0000-0000-000000000001', true);
select lives_ok(
  $$
    select public.complete_customer_onboarding_setup(
      'pro', 'Changed Name Must Not Apply', '(555) 555-9999', 'plumbing',
      'Changed Area', 'America/New_York',
      'Live AI Receptionist', 'Send leads to my team',
      'Direct and simple', 'Save it for the next business day'
    )
  $$,
  'retry returns the completed setup without creating or mutating a tenant'
);

reset role;
select is(
  (select count(*)::integer from public.customer_onboarding_setups
   where user_id = '97000000-0000-0000-0000-000000000001'),
  1,
  'retry keeps exactly one setup record'
);
select is(
  (
    select organization.name
    from public.customer_onboarding_setups setup
    join public.organizations organization on organization.id = setup.organization_id
    where setup.user_id = '97000000-0000-0000-0000-000000000001'
  ),
  'Atomic Restoration',
  'retry cannot overwrite the completed tenant'
);
select is(
  (select selected_package from public.customer_onboarding_setups
   where user_id = '97000000-0000-0000-0000-000000000001'),
  'standard',
  'retry preserves the original package selection'
);
select is(
  (select count(*)::integer from public.organization_memberships
   where user_id = '97000000-0000-0000-0000-000000000001'),
  1,
  'retry creates no duplicate tenant membership'
);

select * from finish();
rollback;
