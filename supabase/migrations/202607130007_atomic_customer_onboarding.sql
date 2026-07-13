-- Customer onboarding must either create the complete tenant/profile draft or
-- create nothing.  A per-user transaction lock and durable completion row make
-- retries return the original workspace instead of creating duplicate tenants.

create table public.customer_onboarding_setups (
  user_id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid not null unique references public.organizations(id) on delete cascade,
  location_id uuid not null unique references public.locations(id) on delete cascade,
  business_ai_profile_id uuid not null unique references public.business_ai_profiles(id) on delete cascade,
  profile_revision_id uuid not null unique references public.business_ai_profile_revisions(id) on delete cascade,
  selected_package text not null check (selected_package in ('standard', 'pro')),
  completed_at timestamptz not null default now()
);

alter table public.customer_onboarding_setups enable row level security;
revoke all on table public.customer_onboarding_setups from public, anon, authenticated;

create or replace function public.complete_customer_onboarding_setup(
  p_selected_package text,
  p_business_name text,
  p_business_phone text,
  p_business_category text,
  p_service_area text,
  p_timezone text,
  p_primary_focus text,
  p_lead_handling text,
  p_tone text,
  p_after_hours text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_confirmed_at timestamptz;
  v_existing public.customer_onboarding_setups;
  v_organization public.organizations;
  v_location public.locations;
  v_profile public.business_ai_profiles;
  v_revision public.business_ai_profile_revisions;
  v_category_label text;
  v_purpose text;
  v_greeting text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select confirmed_at into v_confirmed_at
  from auth.users
  where id = v_user_id;
  if v_confirmed_at is null then
    raise exception 'Email confirmation required. Please check your inbox and confirm your email address before setting up your organization.';
  end if;

  -- Serialize all first-time setup attempts for this account.  The lock is
  -- transaction-scoped, so it is released on both commit and rollback.
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));

  select * into v_existing
  from public.customer_onboarding_setups
  where user_id = v_user_id;

  if v_existing.user_id is not null then
    return jsonb_build_object(
      'organization_id', v_existing.organization_id,
      'location_id', v_existing.location_id,
      'business_ai_profile_id', v_existing.business_ai_profile_id,
      'profile_revision_id', v_existing.profile_revision_id,
      'selected_package', v_existing.selected_package,
      'already_completed', true
    );
  end if;

  if p_selected_package is null
     or p_selected_package not in ('standard', 'pro')
  then
    raise exception 'Only Standard and Pro are available through self-serve onboarding';
  end if;

  if nullif(trim(p_business_name), '') is null
     or nullif(trim(p_business_phone), '') is null
     or nullif(trim(p_service_area), '') is null
  then
    raise exception 'Business name, phone, and service area are required';
  end if;
  if length(trim(p_business_name)) > 200
     or length(trim(p_business_phone)) > 64
     or length(trim(p_service_area)) > 500
  then
    raise exception 'One or more business fields exceed the supported length';
  end if;

  v_category_label := case lower(trim(p_business_category))
    when 'restoration' then 'Restoration'
    when 'hvac' then 'HVAC'
    when 'plumbing' then 'Plumbing'
    else null
  end;
  if v_category_label is null then
    raise exception 'That business category is not available in self-serve setup';
  end if;

  if p_timezone is null or p_timezone not in (
    'America/New_York', 'America/Chicago', 'America/Denver',
    'America/Los_Angeles', 'America/Phoenix', 'America/Anchorage',
    'Pacific/Honolulu'
  ) then
    raise exception 'Unsupported timezone';
  end if;

  if p_primary_focus is null
     or (p_selected_package = 'standard' and p_primary_focus not in (
      'Missed-call callback essentials', 'Basic urgency capture',
      'Organized lead context', 'Team alerts after missed calls'
    )) or (p_selected_package = 'pro' and p_primary_focus not in (
      'Live AI Receptionist', 'Approved question handling',
      'Deeper service intake', 'Qualification and human handoff'
    )) then
    raise exception 'Unsupported package focus';
  end if;

  if p_lead_handling is null
     or p_tone is null
     or p_after_hours is null
     or p_lead_handling not in (
      'Send all leads to me first', 'Send leads to my team',
      'Let me decide later'
    )
     or p_tone not in (
      'Professional', 'Friendly', 'Direct and simple', 'Warm and helpful'
    )
     or p_after_hours not in (
      'Notify me right away', 'Send a basic response and notify me',
      'Save it for the next business day', 'I''ll set this up later'
    )
  then
    raise exception 'Unsupported AI system preference';
  end if;

  -- A caller may belong to exactly one customer workspace at first setup.
  -- Existing invited/active memberships are never repurposed implicitly.
  if exists (
    select 1 from public.organization_memberships
    where user_id = v_user_id and status = 'active'
  ) then
    raise exception 'Account already belongs to an organization';
  end if;

  insert into public.organizations (name, created_by)
  values (trim(p_business_name), v_user_id)
  returning * into v_organization;

  insert into public.organization_memberships (organization_id, user_id, role, status)
  values (v_organization.id, v_user_id, 'owner', 'active');

  insert into public.locations (organization_id, name, phone, timezone)
  values (
    v_organization.id,
    trim(p_business_name),
    trim(p_business_phone),
    p_timezone
  )
  returning * into v_location;

  insert into public.location_memberships (organization_id, location_id, user_id, role)
  values (v_organization.id, v_location.id, v_user_id, 'owner');

  insert into public.business_ai_profiles (
    organization_id, location_id, business_name
  ) values (
    v_organization.id, v_location.id, trim(p_business_name)
  )
  returning * into v_profile;

  insert into public.business_ai_profile_revisions (
    business_ai_profile_id, organization_id, location_id, version_number,
    status, business_information, created_by
  ) values (
    v_profile.id, v_organization.id, v_location.id, 1,
    'draft', jsonb_build_object('business_name', trim(p_business_name)), v_user_id
  )
  returning * into v_revision;

  update public.business_ai_profiles
  set working_revision_id = v_revision.id
  where id = v_profile.id;

  v_purpose := case p_selected_package
    when 'standard' then 'I can take a few callback details so the team can follow up.'
    else 'I can help with approved questions and collect details about your service request.'
  end;
  v_greeting := case p_tone
    when 'Direct and simple' then format(
      'Thanks for contacting %s. %s', trim(p_business_name), v_purpose
    )
    when 'Professional' then format(
      'Thank you for contacting %s. %s', trim(p_business_name), v_purpose
    )
    else format(
      'Hi, thanks for reaching out to %s. %s', trim(p_business_name), v_purpose
    )
  end;

  select * into v_revision
  from public.save_business_ai_profile_draft(
    v_revision.id,
    format(
      'Capture more leads%sBusiness category: %s%sInitial focus: %s',
      E'\n', v_category_label, E'\n', p_primary_focus
    ),
    v_greeting,
    jsonb_build_object(
      'business_name', trim(p_business_name),
      'legal_name', '',
      'website_url', '',
      'phone', trim(p_business_phone),
      'address', ''
    ),
    '[]'::jsonb,
    jsonb_build_array(jsonb_build_object(
      'name', v_category_label,
      'description', 'Business category captured during setup.'
    )),
    jsonb_build_array(jsonb_build_object('name', trim(p_service_area))),
    '[]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    jsonb_build_array(
      format('Onboarding selected package: %s', p_selected_package),
      format('AI system focus: %s', p_primary_focus),
      format('Lead handling preference: %s', p_lead_handling),
      format('Tone preference: %s', p_tone),
      format('After-hours preference: %s', p_after_hours)
    ),
    jsonb_build_array(
      format('After hours: %s', p_after_hours),
      format('Lead routing: %s', p_lead_handling)
    ),
    '[]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    'Initial lightweight setup completed before payment.'
  );

  insert into public.customer_onboarding_setups (
    user_id, organization_id, location_id, business_ai_profile_id,
    profile_revision_id, selected_package
  ) values (
    v_user_id, v_organization.id, v_location.id, v_profile.id,
    v_revision.id, p_selected_package
  );

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id, action,
    entity_type, entity_id, metadata
  ) values (
    v_organization.id, v_location.id, v_user_id,
    'customer_onboarding.completed', 'business_ai_profile', v_profile.id,
    jsonb_build_object(
      'profile_revision_id', v_revision.id,
      'selected_package', p_selected_package,
      'business_category', lower(trim(p_business_category))
    )
  );

  return jsonb_build_object(
    'organization_id', v_organization.id,
    'location_id', v_location.id,
    'business_ai_profile_id', v_profile.id,
    'profile_revision_id', v_revision.id,
    'selected_package', p_selected_package,
    'already_completed', false
  );
end;
$$;

revoke all on function public.complete_customer_onboarding_setup(
  text, text, text, text, text, text, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.complete_customer_onboarding_setup(
  text, text, text, text, text, text, text, text, text, text
) to authenticated;

-- Retire the old multi-step entry point for browser clients.  It remains
-- callable by the service role only for controlled recovery tooling.
revoke all on function public.create_customer_foundation(text, text, text)
  from public, anon, authenticated;
grant execute on function public.create_customer_foundation(text, text, text)
  to service_role;
