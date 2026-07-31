\set ON_ERROR_STOP on

-- Phase 6B-R3 verification: a fresh, self-contained synthetic
-- organization/location/profile/revision (compliant RFC-4122 UUIDs,
-- verified against the app's UUID_PATTERN before use) with one queued
-- run, for a disposable-stack, mocked-provider proof that a valid v2
-- finding reaches a genuine succeeded outcome end to end. No real
-- customer data; not the Crestline seed fixture.

insert into public.organizations (id, name, legal_name, billing_email, website_url, created_by)
values (
  '70000000-0000-4000-8000-000000000001',
  'Phase 6B-R3 Synthetic Co',
  'Phase 6B-R3 Synthetic Co LLC',
  'billing@phase6b-r3.local',
  'https://phase6b-r3.example',
  '00000000-0000-0000-0000-000000000102'
);

insert into public.locations (
  id, organization_id, name, address_line_1, city, region, postal_code, timezone
)
values (
  '70000000-0000-4000-8000-000000000002',
  '70000000-0000-4000-8000-000000000001',
  'Synthetic Office',
  '1 Synthetic Way',
  'San Francisco',
  'CA',
  '94105',
  'America/Los_Angeles'
);

insert into public.business_ai_profiles (
  id, organization_id, location_id, business_name, status, profile_health, profile_strength
)
values (
  '70000000-0000-4000-8000-000000000003',
  '70000000-0000-4000-8000-000000000001',
  '70000000-0000-4000-8000-000000000002',
  'Phase 6B-R3 Synthetic Co',
  'active',
  'needs_review',
  86
);

insert into public.business_ai_profile_revisions (
  id, business_ai_profile_id, organization_id, location_id, version_number, status,
  primary_goal, greeting, business_information, hours, services, service_areas,
  faqs, policies, communication_rules, escalation_rules
) values (
  '70000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000003',
  '70000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000002',
  1, 'draft', 'Phase 6B-R3 disposable succeeded-outcome verification.',
  'Thanks for calling Phase 6B-R3 Synthetic Co.',
  '{"business_name":"Phase 6B-R3 Synthetic Co"}'::jsonb,
  '[{"day":"Monday-Friday","value":"8-6"}]'::jsonb,
  '[{"name":"Consultations"}]'::jsonb, '[{"name":"Downtown"}]'::jsonb,
  '[]'::jsonb,
  '[{"name":"Pricing","description":"Estimates are confirmed after an on-site visit."}]'::jsonb,
  '["Confirm preferred contact method."]'::jsonb,
  '["Escalate unhappy customers."]'::jsonb
);

insert into public.organization_memberships (
  id, organization_id, user_id, role, status, invited_by
)
values (
  '71000000-0000-4000-8000-000000000001',
  '70000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000102',
  'owner',
  'active',
  '00000000-0000-0000-0000-000000000102'
);

update public.profile_review_agent_settings
set shadow_enabled = true
where environment = 'development';

begin;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.submit_business_ai_profile_revision_with_review_queue(
  '70000000-0000-4000-8000-000000000004', 'development',
  '00000000-0000-0000-0000-000000000102', true
);
commit;

select 'PHASE6B_R3_FIXTURE_OK' as result;
