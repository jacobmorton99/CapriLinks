create table public.business_ai_profiles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  business_name text not null,
  status public.profile_status not null default 'draft',
  profile_health public.profile_health_status not null default 'action_required',
  profile_strength integer not null default 0 check (profile_strength between 0 and 100),
  current_revision_id uuid,
  approved_revision_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (location_id)
);

create table public.business_ai_profile_revisions (
  id uuid primary key default gen_random_uuid(),
  business_ai_profile_id uuid not null references public.business_ai_profiles(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  version_number integer not null check (version_number > 0),
  status public.profile_revision_status not null default 'draft',
  primary_goal text,
  greeting text,
  business_information jsonb not null default '{}'::jsonb,
  hours jsonb not null default '[]'::jsonb,
  services jsonb not null default '[]'::jsonb,
  service_areas jsonb not null default '[]'::jsonb,
  faqs jsonb not null default '[]'::jsonb,
  policies jsonb not null default '[]'::jsonb,
  staff_directory jsonb not null default '[]'::jsonb,
  communication_rules jsonb not null default '[]'::jsonb,
  escalation_rules jsonb not null default '[]'::jsonb,
  lead_qualification_rules jsonb not null default '[]'::jsonb,
  workflow_rules jsonb not null default '[]'::jsonb,
  scheduling_rules jsonb not null default '[]'::jsonb,
  crm_rules jsonb not null default '[]'::jsonb,
  knowledge_sources jsonb not null default '[]'::jsonb,
  change_summary text,
  created_by uuid references auth.users(id) on delete set null,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_ai_profile_id, version_number),
  check ((status = 'approved' and approved_at is not null and approved_by is not null) or status <> 'approved')
);

alter table public.business_ai_profiles
  add constraint business_ai_profiles_current_revision_fk
  foreign key (current_revision_id) references public.business_ai_profile_revisions(id) on delete set null,
  add constraint business_ai_profiles_approved_revision_fk
  foreign key (approved_revision_id) references public.business_ai_profile_revisions(id) on delete set null;

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid references public.locations(id) on delete cascade,
  scope public.subscription_scope not null default 'organization',
  plan_code text not null,
  status public.subscription_status not null default 'trialing',
  provider text,
  provider_customer_id text,
  provider_subscription_id text,
  billing_cycle_anchor date,
  current_period_start timestamptz,
  current_period_end timestamptz,
  entitlements jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (scope = 'organization' and location_id is null)
    or (scope = 'location' and location_id is not null)
  )
);

create unique index subscriptions_one_live_org_scope_idx
on public.subscriptions(organization_id)
where scope = 'organization' and status in ('trialing', 'active', 'past_due', 'paused');

create unique index subscriptions_one_live_location_scope_idx
on public.subscriptions(location_id)
where scope = 'location' and status in ('trialing', 'active', 'past_due', 'paused');

create table public.managed_activations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  business_ai_profile_id uuid not null references public.business_ai_profiles(id) on delete restrict,
  profile_revision_id uuid not null references public.business_ai_profile_revisions(id) on delete restrict,
  status public.activation_status not null default 'new_signup',
  owner_user_id uuid references auth.users(id) on delete set null,
  checklist jsonb not null default '[]'::jsonb,
  notes text,
  confidence_score integer check (confidence_score between 0 and 100),
  profile_health_score integer check (profile_health_score between 0 and 100),
  go_live_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.activated_services (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  business_ai_profile_id uuid not null references public.business_ai_profiles(id) on delete restrict,
  profile_revision_id uuid not null references public.business_ai_profile_revisions(id) on delete restrict,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  service_type public.activated_service_type not null,
  status public.activated_service_status not null default 'setup',
  activated_at timestamptz,
  paused_at timestamptz,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (location_id, service_type)
);

create index business_ai_profiles_org_location_idx on public.business_ai_profiles(organization_id, location_id);
create index profile_revisions_profile_version_idx on public.business_ai_profile_revisions(business_ai_profile_id, version_number desc);
create index managed_activations_status_idx on public.managed_activations(status, updated_at desc);
create index activated_services_location_idx on public.activated_services(location_id, status);

create trigger set_business_ai_profiles_updated_at before update on public.business_ai_profiles
for each row execute function public.set_updated_at();
create trigger set_business_ai_profile_revisions_updated_at before update on public.business_ai_profile_revisions
for each row execute function public.set_updated_at();
create trigger set_subscriptions_updated_at before update on public.subscriptions
for each row execute function public.set_updated_at();
create trigger set_managed_activations_updated_at before update on public.managed_activations
for each row execute function public.set_updated_at();
create trigger set_activated_services_updated_at before update on public.activated_services
for each row execute function public.set_updated_at();

create or replace function public.validate_approved_profile_revision()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  revision public.business_ai_profile_revisions;
begin
  select * into revision
  from public.business_ai_profile_revisions
  where id = new.profile_revision_id;

  if revision.id is null or revision.status <> 'approved' then
    raise exception 'Activation requires an approved Business AI Profile revision';
  end if;

  if revision.business_ai_profile_id <> new.business_ai_profile_id
    or revision.organization_id <> new.organization_id
    or revision.location_id <> new.location_id then
    raise exception 'Profile revision does not match activation tenant context';
  end if;

  return new;
end;
$$;

create trigger validate_managed_activation_revision
before insert or update of profile_revision_id, business_ai_profile_id, organization_id, location_id
on public.managed_activations
for each row execute function public.validate_approved_profile_revision();

create trigger validate_activated_service_revision
before insert or update of profile_revision_id, business_ai_profile_id, organization_id, location_id
on public.activated_services
for each row execute function public.validate_approved_profile_revision();

