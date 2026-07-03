create table public.integration_connections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  location_id uuid references public.locations(id) on delete cascade,
  provider_key text not null,
  display_name text not null,
  purpose text not null,
  connection_status public.integration_connection_status not null default 'not_connected',
  health_status public.health_status not null default 'unknown',
  configuration jsonb not null default '{}'::jsonb,
  secret_reference text,
  last_sync_at timestamptz,
  last_test_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (location_id is null or organization_id is not null)
);

create unique index integration_connections_scope_provider_idx
on public.integration_connections (
  provider_key,
  coalesce(organization_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(location_id, '00000000-0000-0000-0000-000000000000'::uuid)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  location_id uuid references public.locations(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now()
);

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  location_id uuid references public.locations(id) on delete set null,
  requester_user_id uuid references auth.users(id) on delete set null,
  assigned_to uuid references auth.users(id) on delete set null,
  subject text not null,
  description text not null,
  status public.support_ticket_status not null default 'open',
  priority public.task_priority not null default 'normal',
  category text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.reliability_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  location_id uuid references public.locations(id) on delete cascade,
  business_ai_profile_id uuid references public.business_ai_profiles(id) on delete set null,
  profile_revision_id uuid references public.business_ai_profile_revisions(id) on delete set null,
  integration_connection_id uuid references public.integration_connections(id) on delete set null,
  event_type text not null,
  severity public.reliability_severity not null default 'info',
  status public.reliability_event_status not null default 'open',
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  detected_at timestamptz not null default now(),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.feature_flags (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  display_name text not null,
  description text,
  environment public.feature_flag_environment not null default 'development',
  enabled boolean not null default false,
  organization_id uuid references public.organizations(id) on delete cascade,
  location_id uuid references public.locations(id) on delete cascade,
  rules jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (location_id is null or organization_id is not null)
);

create unique index feature_flags_scope_key_idx
on public.feature_flags (
  key,
  environment,
  coalesce(organization_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(location_id, '00000000-0000-0000-0000-000000000000'::uuid)
);

create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  location_id uuid references public.locations(id) on delete cascade,
  name text not null,
  key_prefix text not null,
  secret_hash text not null,
  scopes text[] not null default '{}',
  status public.api_key_status not null default 'active',
  created_by uuid references auth.users(id) on delete set null,
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (location_id is null or organization_id is not null)
);

create table public.webhooks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  location_id uuid references public.locations(id) on delete cascade,
  name text not null,
  endpoint_url text not null,
  signing_secret_hash text not null,
  event_types text[] not null default '{}',
  status public.webhook_status not null default 'active',
  last_delivery_at timestamptz,
  last_status_code integer,
  failure_count integer not null default 0 check (failure_count >= 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (location_id is null or organization_id is not null)
);

create index audit_logs_org_created_idx on public.audit_logs(organization_id, created_at desc);
create index support_tickets_status_priority_idx on public.support_tickets(status, priority, updated_at desc);
create index reliability_events_status_severity_idx on public.reliability_events(status, severity, detected_at desc);
create index api_keys_org_status_idx on public.api_keys(organization_id, status);
create index webhooks_org_status_idx on public.webhooks(organization_id, status);

create trigger set_integration_connections_updated_at before update on public.integration_connections
for each row execute function public.set_updated_at();
create trigger set_support_tickets_updated_at before update on public.support_tickets
for each row execute function public.set_updated_at();
create trigger set_reliability_events_updated_at before update on public.reliability_events
for each row execute function public.set_updated_at();
create trigger set_feature_flags_updated_at before update on public.feature_flags
for each row execute function public.set_updated_at();
create trigger set_webhooks_updated_at before update on public.webhooks
for each row execute function public.set_updated_at();

