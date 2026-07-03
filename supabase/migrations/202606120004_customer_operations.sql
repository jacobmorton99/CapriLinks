create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  business_ai_profile_id uuid not null references public.business_ai_profiles(id) on delete restrict,
  activated_service_id uuid references public.activated_services(id) on delete set null,
  customer_name text not null,
  customer_phone text,
  customer_email text,
  channel public.conversation_channel not null,
  status public.conversation_status not null default 'needs_reply',
  summary text,
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  business_ai_profile_id uuid not null references public.business_ai_profiles(id) on delete restrict,
  conversation_id uuid references public.conversations(id) on delete set null,
  name text not null,
  source text not null,
  stage public.lead_stage not null default 'new',
  estimated_value numeric(12, 2),
  next_step text,
  assigned_to uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  business_ai_profile_id uuid not null references public.business_ai_profiles(id) on delete restrict,
  lead_id uuid references public.leads(id) on delete set null,
  conversation_id uuid references public.conversations(id) on delete set null,
  title text not null,
  owner_label text,
  assigned_to uuid references auth.users(id) on delete set null,
  due_at timestamptz,
  priority public.task_priority not null default 'normal',
  status public.task_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  business_ai_profile_id uuid references public.business_ai_profiles(id) on delete set null,
  recipient_user_id uuid references auth.users(id) on delete cascade,
  type public.notification_type not null,
  title text not null,
  detail text not null,
  requires_review boolean not null default false,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.reliability_reviews (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid references public.locations(id) on delete cascade,
  business_ai_profile_id uuid references public.business_ai_profiles(id) on delete set null,
  profile_revision_id uuid references public.business_ai_profile_revisions(id) on delete set null,
  title text not null,
  priority public.task_priority not null default 'normal',
  status public.task_status not null default 'open',
  summary text,
  assigned_to uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index conversations_location_activity_idx on public.conversations(location_id, last_activity_at desc);
create index leads_location_stage_idx on public.leads(location_id, stage);
create index tasks_location_status_idx on public.tasks(location_id, status);
create index notifications_recipient_created_idx on public.notifications(recipient_user_id, created_at desc);
create index reliability_reviews_status_idx on public.reliability_reviews(status, priority);

create trigger set_conversations_updated_at before update on public.conversations
for each row execute function public.set_updated_at();
create trigger set_leads_updated_at before update on public.leads
for each row execute function public.set_updated_at();
create trigger set_tasks_updated_at before update on public.tasks
for each row execute function public.set_updated_at();
create trigger set_reliability_reviews_updated_at before update on public.reliability_reviews
for each row execute function public.set_updated_at();

