-- Local development credentials. Never reuse these passwords outside local Supabase.
-- admin@bacc.local / LocalAdmin123!
-- jacobmorton99@gmail.com / LocalJacobAdmin123!
-- owner@crestline.local / LocalOwner123!
-- manager@crestline.local / LocalManager123!
-- staff@crestline.local / LocalStaff123!

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_token,
  email_change,
  email_change_token_new,
  recovery_token
)
values
  (
    '00000000-0000-0000-0000-000000000000',
    '00000000-0000-0000-0000-000000000101',
    'authenticated',
    'authenticated',
    'admin@bacc.local',
    crypt('LocalAdmin123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Sam Rivera"}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '00000000-0000-0000-0000-000000000102',
    'authenticated',
    'authenticated',
    'owner@crestline.local',
    crypt('LocalOwner123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Avery Chen"}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'b6d4b63d-446b-4a41-aa62-1f6fdbee7f3f',
    'authenticated',
    'authenticated',
    'jacobmorton99@gmail.com',
    crypt('LocalJacobAdmin123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Jacob Morton"}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '00000000-0000-0000-0000-000000000103',
    'authenticated',
    'authenticated',
    'manager@crestline.local',
    crypt('LocalManager123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Nina Brooks"}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '00000000-0000-0000-0000-000000000104',
    'authenticated',
    'authenticated',
    'staff@crestline.local',
    crypt('LocalStaff123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Marcus Hill"}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  )
on conflict (id) do update
set email = excluded.email,
    encrypted_password = excluded.encrypted_password,
    raw_user_meta_data = excluded.raw_user_meta_data,
    updated_at = now();

insert into auth.identities (
  id,
  provider_id,
  user_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
select
  gen_random_uuid(),
  users.id::text,
  users.id,
  jsonb_build_object('sub', users.id::text, 'email', users.email),
  'email',
  now(),
  now(),
  now()
from auth.users users
where users.id in (
  '00000000-0000-0000-0000-000000000101',
  'b6d4b63d-446b-4a41-aa62-1f6fdbee7f3f',
  '00000000-0000-0000-0000-000000000102',
  '00000000-0000-0000-0000-000000000103',
  '00000000-0000-0000-0000-000000000104'
)
and not exists (
  select 1 from auth.identities identities
  where identities.user_id = users.id and identities.provider = 'email'
);

insert into public.user_platform_roles (user_id, role, granted_by)
values
  (
    '00000000-0000-0000-0000-000000000101',
    'platform_admin',
    '00000000-0000-0000-0000-000000000101'
  ),
  (
    'b6d4b63d-446b-4a41-aa62-1f6fdbee7f3f',
    'platform_admin',
    'b6d4b63d-446b-4a41-aa62-1f6fdbee7f3f'
  )
on conflict (user_id, role) do nothing;

insert into public.organizations (id, name, legal_name, billing_email, website_url, created_by)
values (
  '10000000-0000-0000-0000-000000000001',
  'Crestline Services Group',
  'Crestline Services Group LLC',
  'billing@crestline.local',
  'https://crestline.example',
  '00000000-0000-0000-0000-000000000102'
)
on conflict (id) do update set name = excluded.name;

insert into public.organization_memberships (id, organization_id, user_id, role, status, invited_by)
values
  (
    '11000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000102',
    'owner',
    'active',
    '00000000-0000-0000-0000-000000000101'
  ),
  (
    '11000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000103',
    'manager',
    'active',
    '00000000-0000-0000-0000-000000000102'
  ),
  (
    '11000000-0000-0000-0000-000000000003',
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000104',
    'staff',
    'active',
    '00000000-0000-0000-0000-000000000102'
  )
on conflict (organization_id, user_id) do update
set role = excluded.role, status = excluded.status;

insert into public.locations (
  id, organization_id, name, address_line_1, city, region, postal_code, timezone
)
values
  (
    '20000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    'Downtown Office',
    '214 Market Street, Suite 400',
    'San Francisco',
    'CA',
    '94105',
    'America/Los_Angeles'
  ),
  (
    '20000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000001',
    'North Branch',
    '88 Ridge Parkway',
    'San Francisco',
    'CA',
    '94118',
    'America/Los_Angeles'
  )
on conflict (id) do update set name = excluded.name;

insert into public.location_memberships (organization_id, location_id, user_id, role)
values
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000102', 'owner'),
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000102', 'owner'),
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000103', 'manager'),
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000104', 'staff')
on conflict (location_id, user_id) do update set role = excluded.role;

insert into public.business_ai_profiles (
  id, organization_id, location_id, business_name, status, profile_health, profile_strength
)
values (
  '30000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  'Crestline Services Group',
  'active',
  'needs_review',
  86
)
on conflict (id) do update set profile_strength = excluded.profile_strength;

insert into public.business_ai_profile_revisions (
  id,
  business_ai_profile_id,
  organization_id,
  location_id,
  version_number,
  status,
  primary_goal,
  greeting,
  business_information,
  services,
  service_areas,
  hours,
  communication_rules,
  escalation_rules,
  lead_qualification_rules,
  knowledge_sources,
  change_summary,
  created_by,
  approved_by,
  approved_at
)
values (
  '31000000-0000-0000-0000-000000000001',
  '30000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  1,
  'approved',
  'Respond faster, qualify new inquiries, and keep follow-ups moving.',
  'Thanks for calling Crestline Services Group. How can I help today?',
  '{"business_name":"Crestline Services Group","legal_name":"Crestline Services Group LLC","website_url":"https://crestline.example","phone":"415-555-0147","address":"214 Market Street, Suite 400"}'::jsonb,
  '[{"name":"Consultations"},{"name":"Maintenance requests"},{"name":"Emergency intake"},{"name":"Account follow-up"}]'::jsonb,
  '[{"name":"Downtown"},{"name":"Midtown"},{"name":"North County"},{"name":"West Valley"}]'::jsonb,
  '[{"day":"Monday-Friday","value":"8:00 AM - 6:00 PM"},{"day":"Saturday","value":"9:00 AM - 2:00 PM"},{"day":"Sunday","value":"Closed"}]'::jsonb,
  '["Confirm preferred contact method","Send summaries after booking"]'::jsonb,
  '["Urgent service requests","Unhappy customers","Requests outside service areas"]'::jsonb,
  '["Capture service type","Capture location","Capture timeline"]'::jsonb,
  '[{"name":"Website service pages","type":"website","priority":"primary","status":"ready"},{"name":"Holiday hours","type":"document","priority":"standard","status":"needs_review"}]'::jsonb,
  'Initial approved demo profile.',
  '00000000-0000-0000-0000-000000000102',
  '00000000-0000-0000-0000-000000000101',
  now()
)
on conflict (id) do update set status = excluded.status, approved_at = excluded.approved_at;

update public.business_ai_profiles
set current_revision_id = '31000000-0000-0000-0000-000000000001',
    approved_revision_id = '31000000-0000-0000-0000-000000000001',
    working_revision_id = '31000000-0000-0000-0000-000000000001'
where id = '30000000-0000-0000-0000-000000000001';

insert into public.subscriptions (
  id, organization_id, scope, plan_code, status, current_period_start, current_period_end, entitlements
)
values (
  '32000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  'organization',
  'ai_front_desk',
  'active',
  now(),
  now() + interval '1 month',
  '{"communication_hub":true,"ai_front_desk":true,"ai_business_operations":false,"location_limit":5}'::jsonb
)
on conflict (id) do update set status = excluded.status, entitlements = excluded.entitlements;

insert into public.managed_activations (
  id, organization_id, location_id, business_ai_profile_id, profile_revision_id, status,
  owner_user_id, checklist, confidence_score, profile_health_score, go_live_at, active_profile_revision_id
)
values (
  '33000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '30000000-0000-0000-0000-000000000001',
  '31000000-0000-0000-0000-000000000001',
  'live',
  '00000000-0000-0000-0000-000000000101',
  '[{"label":"Profile approved","status":"completed"},{"label":"Communication test","status":"completed"},{"label":"Go-live approval","status":"completed"}]'::jsonb,
  92,
  86,
  now(),
  '31000000-0000-0000-0000-000000000001'
)
on conflict (id) do update set status = excluded.status;

insert into public.activated_services (
  id, organization_id, location_id, business_ai_profile_id, profile_revision_id, subscription_id,
  service_type, status, activated_at, settings
)
values
  (
    '40000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001',
    '31000000-0000-0000-0000-000000000001',
    '32000000-0000-0000-0000-000000000001',
    'communication_hub',
    'active',
    now(),
    '{}'::jsonb
  ),
  (
    '40000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001',
    '31000000-0000-0000-0000-000000000001',
    '32000000-0000-0000-0000-000000000001',
    'ai_front_desk',
    'setup',
    null,
    '{}'::jsonb
  )
on conflict (location_id, service_type) do update set status = excluded.status;

insert into public.contacts (
  id, organization_id, location_id, display_name, status, timezone
)
values (
  '49000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  'Maya Thompson',
  'active',
  'America/Los_Angeles'
)
on conflict (id) do update set display_name = excluded.display_name;

insert into public.contact_channel_identities (
  id, organization_id, location_id, contact_id, channel,
  normalized_address, display_address, is_primary, verified_at
)
values (
  '49100000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '49000000-0000-0000-0000-000000000001',
  'sms',
  '+15555550101',
  '+1 (555) 555-0101',
  true,
  now()
)
on conflict (id) do update set normalized_address = excluded.normalized_address;

insert into public.communication_endpoints (
  id, organization_id, location_id, activated_service_id, channel,
  normalized_address, display_name, provider_key, provider_account_reference, external_reference, status, capabilities
)
values (
  '49200000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '40000000-0000-0000-0000-000000000001',
  'sms',
  '+15555550147',
  'Downtown SMS',
  'twilio',
  'AC_TEST',
  'local-demo-number',
  'active',
  '{"sms":true,"inbound":true,"outbound":false,"test_outbound":true,"delivery_receipts":true,"a2p_10dlc_status":"pending"}'::jsonb
)
on conflict (id) do update set status = excluded.status, capabilities = excluded.capabilities;

insert into public.conversations (
  id, organization_id, location_id, business_ai_profile_id, activated_service_id,
  contact_id, communication_endpoint_id, customer_name, customer_phone, channel, status, summary
)
values (
  '50000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '30000000-0000-0000-0000-000000000001',
  '40000000-0000-0000-0000-000000000001',
  '49000000-0000-0000-0000-000000000001',
  '49200000-0000-0000-0000-000000000001',
  'Maya Thompson',
  '+15555550101',
  'sms',
  'booked',
  'Asked about a consultation and accepted Tuesday at 10:30 AM.'
)
on conflict (id) do nothing;

insert into public.messages (
  id, organization_id, location_id, conversation_id, contact_id,
  contact_channel_identity_id, communication_endpoint_id, business_ai_profile_id,
  profile_revision_id, direction, sender_type, body, status, occurred_at
) values (
  '49300000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '50000000-0000-0000-0000-000000000001',
  '49000000-0000-0000-0000-000000000001',
  '49100000-0000-0000-0000-000000000001',
  '49200000-0000-0000-0000-000000000001',
  '30000000-0000-0000-0000-000000000001',
  '31000000-0000-0000-0000-000000000001',
  'inbound',
  'contact',
  'Hi, I would like to confirm my consultation time.',
  'received',
  now() - interval '12 minutes'
)
on conflict (id) do nothing;

update public.conversations
set first_message_at = coalesce(first_message_at, now() - interval '12 minutes'),
    last_activity_at = now() - interval '12 minutes',
    unread_count = 1
where id = '50000000-0000-0000-0000-000000000001';

insert into public.leads (
  id, organization_id, location_id, business_ai_profile_id, conversation_id,
  name, source, stage, estimated_value, next_step
)
values (
  '51000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '30000000-0000-0000-0000-000000000001',
  '50000000-0000-0000-0000-000000000001',
  'Maya Thompson',
  'phone',
  'scheduled',
  650,
  'Prepare intake notes.'
)
on conflict (id) do nothing;

insert into public.tasks (
  id, organization_id, location_id, business_ai_profile_id, lead_id, conversation_id,
  title, owner_label, assigned_to, due_at, priority, status
)
values (
  '52000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '30000000-0000-0000-0000-000000000001',
  '51000000-0000-0000-0000-000000000001',
  '50000000-0000-0000-0000-000000000001',
  'Prepare consultation intake notes',
  'Front Desk',
  '00000000-0000-0000-0000-000000000103',
  now() + interval '1 day',
  'normal',
  'open'
)
on conflict (id) do nothing;

insert into public.integration_connections (
  id, provider_key, display_name, purpose, connection_status, health_status, last_test_at
)
values (
  '60000000-0000-0000-0000-000000000001',
  'supabase',
  'Supabase',
  'Authentication, tenant data, storage, and realtime foundation.',
  'connected',
  'healthy',
  now()
)
on conflict (id) do update set health_status = excluded.health_status;

insert into public.feature_flags (
  id, key, display_name, description, environment, enabled, created_by
)
values (
  '61000000-0000-0000-0000-000000000001',
  'communication_hub',
  'Communication Hub',
  'Controls platform-wide availability of the Communication Hub.',
  'development',
  true,
  '00000000-0000-0000-0000-000000000101'
)
on conflict (id) do update set enabled = excluded.enabled;

insert into public.support_tickets (
  id, organization_id, location_id, requester_user_id, subject, description, status, priority, category
)
values (
  '62000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000102',
  'Holiday hours review',
  'Confirm the upcoming holiday schedule before the profile is marked healthy.',
  'open',
  'normal',
  'profile'
)
on conflict (id) do nothing;

insert into public.reliability_events (
  id, organization_id, location_id, business_ai_profile_id, profile_revision_id,
  event_type, severity, status, summary, details
)
values (
  '63000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '30000000-0000-0000-0000-000000000001',
  '31000000-0000-0000-0000-000000000001',
  'profile_health',
  'medium',
  'open',
  'Holiday hours require review.',
  '{"field":"hours","reason":"upcoming_holiday"}'::jsonb
)
on conflict (id) do nothing;

insert into public.audit_logs (
  id, organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata
)
values (
  '64000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000101',
  'profile_revision.approved',
  'business_ai_profile_revision',
  '31000000-0000-0000-0000-000000000001',
  '{"version":1}'::jsonb
)
on conflict (id) do nothing;
