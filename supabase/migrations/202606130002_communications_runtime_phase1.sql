create type public.contact_status as enum ('active', 'blocked', 'archived');
create type public.communication_endpoint_status as enum ('provisioning', 'active', 'paused', 'disabled');
create type public.message_direction as enum ('inbound', 'outbound');
create type public.message_sender_type as enum ('contact', 'user', 'system');
create type public.message_status as enum ('received', 'queued', 'sent', 'delivered', 'failed', 'cancelled');

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null,
  display_name text,
  status public.contact_status not null default 'active',
  timezone text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contacts_id_tenant_unique unique (id, organization_id, location_id),
  constraint contacts_location_tenant_fk foreign key (location_id, organization_id)
    references public.locations(id, organization_id),
  constraint contacts_display_name_not_blank check (display_name is null or nullif(trim(display_name), '') is not null)
);

create table public.contact_channel_identities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null,
  contact_id uuid not null,
  channel public.conversation_channel not null,
  normalized_address text not null,
  display_address text,
  is_primary boolean not null default false,
  verified_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contact_identities_id_tenant_unique unique (id, organization_id, location_id),
  constraint contact_identities_contact_tenant_fk
    foreign key (contact_id, organization_id, location_id)
    references public.contacts(id, organization_id, location_id) on delete cascade,
  constraint contact_identities_address_not_blank check (nullif(trim(normalized_address), '') is not null),
  constraint contact_identities_scope_address_unique unique (organization_id, location_id, channel, normalized_address)
);

alter table public.activated_services
  add constraint activated_services_id_tenant_unique unique (id, organization_id, location_id);

create table public.communication_endpoints (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null,
  activated_service_id uuid not null,
  integration_connection_id uuid references public.integration_connections(id) on delete set null,
  channel public.conversation_channel not null,
  normalized_address text not null,
  display_name text,
  provider_key text not null,
  provider_account_reference text,
  external_reference text,
  status public.communication_endpoint_status not null default 'provisioning',
  capabilities jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint communication_endpoints_id_tenant_unique unique (id, organization_id, location_id),
  constraint communication_endpoints_location_tenant_fk foreign key (location_id, organization_id)
    references public.locations(id, organization_id),
  constraint communication_endpoints_service_tenant_fk
    foreign key (activated_service_id, organization_id, location_id)
    references public.activated_services(id, organization_id, location_id) on delete restrict,
  constraint communication_endpoints_address_not_blank check (nullif(trim(normalized_address), '') is not null),
  constraint communication_endpoints_provider_not_blank check (nullif(trim(provider_key), '') is not null),
  constraint communication_endpoints_scope_address_unique unique (organization_id, location_id, channel, normalized_address)
);

alter table public.conversations
  add column contact_id uuid,
  add column communication_endpoint_id uuid,
  add column assigned_to uuid references auth.users(id) on delete set null,
  add column unread_count integer not null default 0 check (unread_count >= 0),
  add column first_message_at timestamptz,
  add column closed_at timestamptz,
  add constraint conversations_id_tenant_unique unique (id, organization_id, location_id);

do $$
declare
  existing_conversation public.conversations;
  created_contact_id uuid;
  identity_address text;
begin
  for existing_conversation in select * from public.conversations where contact_id is null order by created_at, id loop
    insert into public.contacts (organization_id, location_id, display_name, created_at, updated_at)
    values (
      existing_conversation.organization_id,
      existing_conversation.location_id,
      nullif(trim(existing_conversation.customer_name), ''),
      existing_conversation.created_at,
      existing_conversation.updated_at
    )
    returning id into created_contact_id;

    identity_address := case
      when existing_conversation.channel in ('phone', 'sms') then nullif(trim(existing_conversation.customer_phone), '')
      when existing_conversation.channel = 'email' then lower(nullif(trim(existing_conversation.customer_email), ''))
      else null
    end;

    if identity_address is not null and not exists (
      select 1 from public.contact_channel_identities identity
      where identity.organization_id = existing_conversation.organization_id
        and identity.location_id = existing_conversation.location_id
        and identity.channel = existing_conversation.channel
        and identity.normalized_address = identity_address
    ) then
      insert into public.contact_channel_identities (
        organization_id, location_id, contact_id, channel, normalized_address, display_address, is_primary
      ) values (
        existing_conversation.organization_id,
        existing_conversation.location_id,
        created_contact_id,
        existing_conversation.channel,
        identity_address,
        identity_address,
        true
      );
    end if;

    update public.conversations set contact_id = created_contact_id where id = existing_conversation.id;
  end loop;
end;
$$;

alter table public.conversations
  alter column contact_id set not null,
  add constraint conversations_contact_tenant_fk
    foreign key (contact_id, organization_id, location_id)
    references public.contacts(id, organization_id, location_id) on delete restrict,
  add constraint conversations_endpoint_tenant_fk
    foreign key (communication_endpoint_id, organization_id, location_id)
    references public.communication_endpoints(id, organization_id, location_id) on delete restrict;

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null,
  conversation_id uuid not null,
  contact_id uuid not null,
  communication_endpoint_id uuid,
  business_ai_profile_id uuid not null,
  profile_revision_id uuid,
  direction public.message_direction not null,
  sender_type public.message_sender_type not null,
  sender_user_id uuid references auth.users(id) on delete set null,
  body text not null,
  status public.message_status not null,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  constraint messages_id_tenant_unique unique (id, organization_id, location_id),
  constraint messages_body_not_blank check (nullif(trim(body), '') is not null),
  constraint messages_direction_sender_check check (
    (direction = 'inbound' and sender_type = 'contact' and sender_user_id is null)
    or (direction = 'outbound' and sender_type in ('user', 'system'))
  ),
  constraint messages_user_sender_check check (sender_type <> 'user' or sender_user_id is not null),
  constraint messages_conversation_tenant_fk
    foreign key (conversation_id, organization_id, location_id)
    references public.conversations(id, organization_id, location_id) on delete cascade,
  constraint messages_contact_tenant_fk
    foreign key (contact_id, organization_id, location_id)
    references public.contacts(id, organization_id, location_id) on delete restrict,
  constraint messages_endpoint_tenant_fk
    foreign key (communication_endpoint_id, organization_id, location_id)
    references public.communication_endpoints(id, organization_id, location_id) on delete restrict,
  constraint messages_profile_tenant_fk
    foreign key (business_ai_profile_id, organization_id, location_id)
    references public.business_ai_profiles(id, organization_id, location_id) on delete restrict,
  constraint messages_revision_tenant_fk
    foreign key (profile_revision_id, business_ai_profile_id, organization_id, location_id)
    references public.business_ai_profile_revisions(id, business_ai_profile_id, organization_id, location_id) on delete restrict
);

create unique index contact_identities_one_primary_per_channel_idx
on public.contact_channel_identities(contact_id, channel)
where is_primary;

create index contacts_location_updated_idx on public.contacts(location_id, updated_at desc);
create index contact_identities_contact_idx on public.contact_channel_identities(contact_id, channel);
create index communication_endpoints_location_status_idx on public.communication_endpoints(location_id, channel, status);
create index conversations_contact_activity_idx on public.conversations(contact_id, last_activity_at desc);
create index conversations_assignment_activity_idx on public.conversations(location_id, assigned_to, last_activity_at desc);
create index messages_conversation_occurred_idx on public.messages(conversation_id, occurred_at, id);

create trigger set_contacts_updated_at before update on public.contacts
for each row execute function public.set_updated_at();
create trigger set_contact_channel_identities_updated_at before update on public.contact_channel_identities
for each row execute function public.set_updated_at();
create trigger set_communication_endpoints_updated_at before update on public.communication_endpoints
for each row execute function public.set_updated_at();

alter table public.contacts enable row level security;
alter table public.contact_channel_identities enable row level security;
alter table public.communication_endpoints enable row level security;
alter table public.messages enable row level security;

create policy contacts_location_read on public.contacts for select
using (public.can_access_location(location_id));
create policy contact_identities_location_read on public.contact_channel_identities for select
using (public.can_access_location(location_id));
create policy communication_endpoints_location_read on public.communication_endpoints for select
using (public.can_access_location(location_id));
create policy messages_location_read on public.messages for select
using (public.can_access_location(location_id));

drop policy if exists conversations_location_access on public.conversations;
create policy conversations_location_read on public.conversations for select
using (public.can_access_location(location_id));

revoke insert, update, delete on public.contacts from authenticated;
revoke insert, update, delete on public.contact_channel_identities from authenticated;
revoke insert, update, delete on public.communication_endpoints from authenticated;
revoke insert, update, delete on public.messages from authenticated;
revoke insert, update, delete on public.conversations from authenticated;
grant select on public.contacts, public.contact_channel_identities, public.communication_endpoints, public.messages to authenticated;
grant all privileges on public.contacts, public.contact_channel_identities, public.communication_endpoints, public.messages to service_role;
