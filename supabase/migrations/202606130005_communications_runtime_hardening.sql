create type public.communication_address_type as enum ('phone', 'email', 'web', 'provider');
create type public.communication_actor_type as enum (
  'human_contact', 'human_user', 'system', 'automation', 'ai_agent', 'provider', 'workflow'
);
create type public.message_part_type as enum (
  'text', 'html', 'attachment', 'image', 'audio', 'video', 'transcript', 'structured'
);
create type public.communication_asset_status as enum (
  'pending', 'available', 'quarantined', 'deleted'
);

alter table public.integration_connections
  add column external_account_reference text;

drop index if exists public.integration_connections_scope_provider_idx;
create unique index integration_connections_scope_provider_account_idx
on public.integration_connections (
  provider_key,
  coalesce(organization_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(location_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(external_account_reference, '__default__')
);

insert into public.integration_connections (
  organization_id, location_id, provider_key, external_account_reference,
  display_name, purpose, connection_status, health_status, configuration
)
select distinct
  endpoint.organization_id,
  endpoint.location_id,
  endpoint.provider_key,
  endpoint.provider_account_reference,
  initcap(endpoint.provider_key) || ' communications',
  'Provider connection for communication endpoints.',
  'connected'::public.integration_connection_status,
  'unknown'::public.health_status,
  '{}'::jsonb
from public.communication_endpoints endpoint
where endpoint.integration_connection_id is null
  and not exists (
    select 1
    from public.integration_connections connection
    where connection.organization_id = endpoint.organization_id
      and connection.location_id = endpoint.location_id
      and connection.provider_key = endpoint.provider_key
      and connection.external_account_reference is not distinct from endpoint.provider_account_reference
  );

update public.integration_connections connection
set external_account_reference = endpoint.provider_account_reference
from public.communication_endpoints endpoint
where endpoint.integration_connection_id = connection.id
  and connection.external_account_reference is null;

update public.communication_endpoints endpoint
set integration_connection_id = connection.id
from public.integration_connections connection
where endpoint.integration_connection_id is null
  and connection.organization_id = endpoint.organization_id
  and connection.location_id = endpoint.location_id
  and connection.provider_key = endpoint.provider_key
  and connection.external_account_reference is not distinct from endpoint.provider_account_reference;

alter table public.integration_connections
  add constraint integration_connections_id_tenant_provider_unique
  unique (id, organization_id, location_id, provider_key);

alter table public.communication_endpoints
  alter column integration_connection_id set not null,
  drop constraint communication_endpoints_integration_connection_id_fkey,
  add constraint communication_endpoints_connection_tenant_provider_fk
    foreign key (integration_connection_id, organization_id, location_id, provider_key)
    references public.integration_connections(id, organization_id, location_id, provider_key)
    on delete restrict;

create or replace function public.resolve_endpoint_provider_connection()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  resolved_connection_id uuid;
begin
  if new.integration_connection_id is not null then return new; end if;
  select connection.id into resolved_connection_id
  from public.integration_connections connection
  where connection.organization_id = new.organization_id
    and connection.location_id = new.location_id
    and connection.provider_key = new.provider_key
    and connection.external_account_reference is not distinct from new.provider_account_reference
  limit 1;
  if resolved_connection_id is null then
    insert into public.integration_connections (
      organization_id, location_id, provider_key, external_account_reference,
      display_name, purpose, connection_status, health_status, configuration
    ) values (
      new.organization_id, new.location_id, new.provider_key, new.provider_account_reference,
      initcap(new.provider_key) || ' communications',
      'Provider connection for communication endpoints.',
      'connected', 'unknown', '{}'::jsonb
    ) returning id into resolved_connection_id;
  end if;
  new.integration_connection_id := resolved_connection_id;
  return new;
end;
$$;

create trigger resolve_communication_endpoint_connection
before insert or update of integration_connection_id, organization_id, location_id, provider_key, provider_account_reference
on public.communication_endpoints
for each row execute function public.resolve_endpoint_provider_connection();

create table public.contact_addresses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null,
  contact_id uuid not null,
  address_type public.communication_address_type not null,
  normalized_address text not null,
  display_address text,
  verified_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contact_addresses_id_tenant_contact_unique
    unique (id, contact_id, organization_id, location_id),
  constraint contact_addresses_contact_tenant_fk
    foreign key (contact_id, organization_id, location_id)
    references public.contacts(id, organization_id, location_id) on delete cascade,
  constraint contact_addresses_address_not_blank
    check (nullif(trim(normalized_address), '') is not null),
  constraint contact_addresses_scope_address_unique
    unique (organization_id, location_id, address_type, normalized_address)
);

do $$
begin
  if exists (
    select 1
    from public.contact_channel_identities identity
    group by
      identity.organization_id,
      identity.location_id,
      case
        when identity.channel in ('phone', 'sms') then 'phone'
        when identity.channel = 'email' then 'email'
        when identity.channel = 'web' then 'web'
        else 'provider'
      end,
      identity.normalized_address
    having count(distinct identity.contact_id) > 1
  ) then
    raise exception 'Canonical contact address collision must be resolved before hardening';
  end if;
end;
$$;

insert into public.contact_addresses (
  organization_id, location_id, contact_id, address_type,
  normalized_address, display_address, verified_at, metadata, created_at, updated_at
)
select
  identity.organization_id,
  identity.location_id,
  min(identity.contact_id::text)::uuid,
  case
    when identity.channel in ('phone', 'sms') then 'phone'::public.communication_address_type
    when identity.channel = 'email' then 'email'::public.communication_address_type
    when identity.channel = 'web' then 'web'::public.communication_address_type
    else 'provider'::public.communication_address_type
  end,
  identity.normalized_address,
  max(identity.display_address),
  max(identity.verified_at),
  '{}'::jsonb,
  min(identity.created_at),
  max(identity.updated_at)
from public.contact_channel_identities identity
group by
  identity.organization_id,
  identity.location_id,
  case
    when identity.channel in ('phone', 'sms') then 'phone'::public.communication_address_type
    when identity.channel = 'email' then 'email'::public.communication_address_type
    when identity.channel = 'web' then 'web'::public.communication_address_type
    else 'provider'::public.communication_address_type
  end,
  identity.normalized_address;

alter table public.contact_channel_identities
  add column contact_address_id uuid;

update public.contact_channel_identities identity
set contact_address_id = address.id
from public.contact_addresses address
where address.organization_id = identity.organization_id
  and address.location_id = identity.location_id
  and address.contact_id = identity.contact_id
  and address.normalized_address = identity.normalized_address
  and address.address_type = case
    when identity.channel in ('phone', 'sms') then 'phone'::public.communication_address_type
    when identity.channel = 'email' then 'email'::public.communication_address_type
    when identity.channel = 'web' then 'web'::public.communication_address_type
    else 'provider'::public.communication_address_type
  end;

alter table public.contact_channel_identities
  alter column contact_address_id set not null,
  add constraint contact_identities_address_tenant_contact_fk
    foreign key (contact_address_id, contact_id, organization_id, location_id)
    references public.contact_addresses(id, contact_id, organization_id, location_id) on delete cascade,
  add constraint contact_identities_id_contact_tenant_channel_unique
    unique (id, contact_id, organization_id, location_id, channel),
  add constraint contact_identities_id_tenant_channel_unique
    unique (id, organization_id, location_id, channel);

create unique index contact_identities_address_channel_unique_idx
on public.contact_channel_identities(contact_address_id, channel);

create or replace function public.resolve_contact_canonical_address()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  resolved_address_id uuid;
  resolved_address_type public.communication_address_type;
begin
  if new.contact_address_id is not null then return new; end if;
  resolved_address_type := case
    when new.channel in ('phone', 'sms') then 'phone'::public.communication_address_type
    when new.channel = 'email' then 'email'::public.communication_address_type
    when new.channel = 'web' then 'web'::public.communication_address_type
    else 'provider'::public.communication_address_type
  end;
  select address.id into resolved_address_id
  from public.contact_addresses address
  where address.organization_id = new.organization_id
    and address.location_id = new.location_id
    and address.contact_id = new.contact_id
    and address.address_type = resolved_address_type
    and address.normalized_address = new.normalized_address
  limit 1;
  if resolved_address_id is null then
    insert into public.contact_addresses (
      organization_id, location_id, contact_id, address_type,
      normalized_address, display_address, verified_at
    ) values (
      new.organization_id, new.location_id, new.contact_id, resolved_address_type,
      new.normalized_address, new.display_address, new.verified_at
    ) returning id into resolved_address_id;
  end if;
  new.contact_address_id := resolved_address_id;
  return new;
end;
$$;

create trigger resolve_contact_channel_identity_address
before insert or update of contact_address_id, contact_id, organization_id, location_id, channel, normalized_address
on public.contact_channel_identities
for each row execute function public.resolve_contact_canonical_address();

alter table public.communication_endpoints
  add constraint communication_endpoints_id_tenant_channel_unique
  unique (id, organization_id, location_id, channel);

alter table public.conversations
  alter column business_ai_profile_id drop not null,
  add column thread_key text,
  add column external_thread_id text,
  add column thread_metadata jsonb not null default '{}'::jsonb;

update public.conversations
set thread_key = case
  when channel = 'sms' and communication_endpoint_id is not null
    then 'sms:' || contact_id::text || ':' || communication_endpoint_id::text
  else channel::text || ':' || id::text
end;

alter table public.conversations
  alter column thread_key set not null,
  add constraint conversations_thread_key_not_blank
    check (nullif(trim(thread_key), '') is not null),
  add constraint conversations_id_contact_tenant_channel_unique
    unique (id, contact_id, organization_id, location_id, channel),
  add constraint conversations_id_tenant_channel_unique
    unique (id, organization_id, location_id, channel),
  add constraint conversations_endpoint_channel_fk
    foreign key (communication_endpoint_id, organization_id, location_id, channel)
    references public.communication_endpoints(id, organization_id, location_id, channel) on delete restrict;

drop index if exists public.conversations_one_open_sms_thread_idx;
create unique index conversations_one_open_sms_thread_idx
on public.conversations(contact_id, communication_endpoint_id)
where channel = 'sms' and closed_at is null and communication_endpoint_id is not null;

create unique index conversations_thread_key_unique_idx
on public.conversations(organization_id, location_id, channel, thread_key);

create unique index conversations_external_thread_unique_idx
on public.conversations(communication_endpoint_id, channel, external_thread_id)
where communication_endpoint_id is not null and external_thread_id is not null;

create or replace function public.derive_conversation_thread_key()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if nullif(trim(new.thread_key), '') is null then
    new.thread_key := case
      when new.channel = 'sms' and new.communication_endpoint_id is not null
        then 'sms:' || new.contact_id::text || ':' || new.communication_endpoint_id::text
      else new.channel::text || ':' || new.id::text
    end;
  end if;
  return new;
end;
$$;

create trigger derive_conversation_thread_key
before insert or update of thread_key, channel, contact_id, communication_endpoint_id
on public.conversations
for each row execute function public.derive_conversation_thread_key();

alter table public.communication_consents
  add constraint communication_consents_identity_channel_fk
    foreign key (contact_channel_identity_id, contact_id, organization_id, location_id, channel)
    references public.contact_channel_identities(id, contact_id, organization_id, location_id, channel)
    on delete cascade;

alter table public.messages
  alter column business_ai_profile_id drop not null,
  alter column body drop not null,
  drop constraint messages_body_not_blank,
  add constraint messages_body_not_blank check (
    body is null or nullif(trim(body), '') is not null
  ),
  add column channel public.conversation_channel,
  add column actor_type public.communication_actor_type,
  add column actor_reference text,
  add column actor_metadata jsonb not null default '{}'::jsonb;

update public.messages message
set channel = conversation.channel,
    actor_type = case
      when message.sender_type = 'contact' then 'human_contact'::public.communication_actor_type
      when message.sender_type = 'user' then 'human_user'::public.communication_actor_type
      else 'system'::public.communication_actor_type
    end
from public.conversations conversation
where conversation.id = message.conversation_id;

alter table public.messages
  alter column channel set not null,
  alter column actor_type set not null,
  add constraint messages_ai_actor_profile_check check (
    actor_type <> 'ai_agent'
    or (business_ai_profile_id is not null and profile_revision_id is not null)
  ),
  add constraint messages_human_user_actor_check check (
    actor_type <> 'human_user' or sender_user_id is not null
  ),
  add constraint messages_conversation_channel_fk
    foreign key (conversation_id, contact_id, organization_id, location_id, channel)
    references public.conversations(id, contact_id, organization_id, location_id, channel) on delete cascade,
  add constraint messages_identity_channel_fk
    foreign key (contact_channel_identity_id, contact_id, organization_id, location_id, channel)
    references public.contact_channel_identities(id, contact_id, organization_id, location_id, channel)
    on delete restrict,
  add constraint messages_endpoint_channel_fk
    foreign key (communication_endpoint_id, organization_id, location_id, channel)
    references public.communication_endpoints(id, organization_id, location_id, channel)
    on delete restrict;

create or replace function public.derive_message_channel_and_actor()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.channel is null then
    select conversation.channel into new.channel
    from public.conversations conversation
    where conversation.id = new.conversation_id;
  end if;
  if new.actor_type is null then
    new.actor_type := case
      when new.sender_type = 'contact' then 'human_contact'::public.communication_actor_type
      when new.sender_type = 'user' then 'human_user'::public.communication_actor_type
      else 'system'::public.communication_actor_type
    end;
  end if;
  return new;
end;
$$;

create trigger derive_message_channel_and_actor
before insert or update of channel, actor_type, sender_type, conversation_id
on public.messages
for each row execute function public.derive_message_channel_and_actor();

create table public.communication_assets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null,
  communication_endpoint_id uuid,
  provider_key text,
  provider_asset_id text,
  storage_bucket text,
  storage_path text,
  media_type text not null,
  byte_size bigint check (byte_size is null or byte_size >= 0),
  checksum_sha256 text,
  status public.communication_asset_status not null default 'pending',
  scan_status text not null default 'pending',
  retention_expires_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint communication_assets_id_tenant_unique unique (id, organization_id, location_id),
  constraint communication_assets_location_tenant_fk foreign key (location_id, organization_id)
    references public.locations(id, organization_id),
  constraint communication_assets_endpoint_tenant_fk
    foreign key (communication_endpoint_id, organization_id, location_id)
    references public.communication_endpoints(id, organization_id, location_id) on delete restrict,
  constraint communication_assets_media_type_not_blank check (nullif(trim(media_type), '') is not null),
  constraint communication_assets_storage_pair_check check (
    (storage_bucket is null and storage_path is null)
    or (nullif(trim(storage_bucket), '') is not null and nullif(trim(storage_path), '') is not null)
  )
);

create unique index communication_assets_provider_unique_idx
on public.communication_assets(provider_key, provider_asset_id)
where provider_key is not null and provider_asset_id is not null;

create table public.message_parts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null,
  message_id uuid not null,
  sequence_number integer not null check (sequence_number > 0),
  part_type public.message_part_type not null,
  content text,
  communication_asset_id uuid,
  content_language text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint message_parts_id_tenant_unique unique (id, organization_id, location_id),
  constraint message_parts_message_tenant_fk
    foreign key (message_id, organization_id, location_id)
    references public.messages(id, organization_id, location_id) on delete cascade,
  constraint message_parts_asset_tenant_fk
    foreign key (communication_asset_id, organization_id, location_id)
    references public.communication_assets(id, organization_id, location_id) on delete restrict,
  constraint message_parts_sequence_unique unique (message_id, sequence_number),
  constraint message_parts_content_check check (
    nullif(trim(content), '') is not null or communication_asset_id is not null
  )
);

insert into public.message_parts (
  organization_id, location_id, message_id, sequence_number, part_type, content
)
select organization_id, location_id, id, 1, 'text', body
from public.messages
where nullif(trim(body), '') is not null;

create or replace function public.assert_message_has_content(target_message_id uuid)
returns void
language plpgsql
set search_path = public
as $$
declare
  target_body text;
begin
  select body into target_body from public.messages where id = target_message_id;
  if not found then return; end if;
  if nullif(trim(target_body), '') is null
    and not exists (select 1 from public.message_parts part where part.message_id = target_message_id) then
    raise exception 'Message requires a body or at least one message part';
  end if;
end;
$$;

create or replace function public.enforce_message_content()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.assert_message_has_content(coalesce(new.id, old.id));
  return coalesce(new, old);
end;
$$;

create or replace function public.enforce_message_part_content()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and old.message_id <> new.message_id then
    perform public.assert_message_has_content(old.message_id);
  end if;
  perform public.assert_message_has_content(coalesce(new.message_id, old.message_id));
  return coalesce(new, old);
end;
$$;

create constraint trigger messages_require_content
after insert or update of body on public.messages
deferrable initially deferred
for each row execute function public.enforce_message_content();

create constraint trigger message_parts_preserve_content
after insert or update or delete on public.message_parts
deferrable initially deferred
for each row execute function public.enforce_message_part_content();

alter table public.provider_events
  add column event_category text not null default 'other';

update public.provider_events
set event_category = case
  when event_type = 'message.received' then 'inbound'
  when event_type = 'message.delivery_status' then 'delivery'
  else 'other'
end;

alter table public.provider_events
  add constraint provider_events_category_not_blank check (nullif(trim(event_category), '') is not null),
  drop constraint provider_events_idempotency_unique,
  add constraint provider_events_idempotency_unique
    unique (provider_key, provider_account_reference, event_category, event_type, external_event_id);

create trigger set_contact_addresses_updated_at before update on public.contact_addresses
for each row execute function public.set_updated_at();
create trigger set_communication_assets_updated_at before update on public.communication_assets
for each row execute function public.set_updated_at();

alter table public.contact_addresses enable row level security;
alter table public.communication_assets enable row level security;
alter table public.message_parts enable row level security;

create policy contact_addresses_location_read on public.contact_addresses for select
using (public.can_access_location(location_id));
create policy communication_assets_location_read on public.communication_assets for select
using (public.can_access_location(location_id));
create policy message_parts_location_read on public.message_parts for select
using (public.can_access_location(location_id));

revoke insert, update, delete on public.contact_addresses, public.communication_assets, public.message_parts from authenticated;
grant select on public.contact_addresses, public.communication_assets, public.message_parts to authenticated;
grant all privileges on public.contact_addresses, public.communication_assets, public.message_parts to service_role;
revoke all on function public.assert_message_has_content(uuid) from public, anon, authenticated;
revoke all on function public.enforce_message_content() from public, anon, authenticated;
revoke all on function public.enforce_message_part_content() from public, anon, authenticated;

create or replace function public.ingest_inbound_sms(
  provider_key text, provider_account_reference text, external_event_id text,
  provider_message_id text, from_address text, to_address text, message_body text,
  payload_digest text, sanitized_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  endpoint public.communication_endpoints;
  identity public.contact_channel_identities;
  canonical_address public.contact_addresses;
  contact public.contacts;
  conversation public.conversations;
  provider_event public.provider_events;
  message public.messages;
  runtime_profile_id uuid;
  runtime_revision_id uuid;
  normalized_from text := trim(from_address);
  normalized_to text := trim(to_address);
  normalized_body text := trim(message_body);
  normalized_keyword text := upper(trim(message_body));
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  if normalized_from = '' or normalized_to = '' or normalized_body = '' then raise exception 'Inbound SMS fields are required'; end if;

  select * into endpoint from public.communication_endpoints candidate
  where candidate.channel = 'sms' and candidate.normalized_address = normalized_to
    and candidate.provider_key = ingest_inbound_sms.provider_key and candidate.status = 'active'
    and candidate.provider_account_reference = ingest_inbound_sms.provider_account_reference
  for update;
  if endpoint.id is null then raise exception 'Communication endpoint not found'; end if;
  if not public.has_active_communication_entitlement(endpoint.location_id) then raise exception 'Communication Hub entitlement is not active'; end if;

  select revision.business_ai_profile_id, revision.id
  into runtime_profile_id, runtime_revision_id
  from public.get_active_business_ai_profile_revision(endpoint.location_id) revision;

  insert into public.provider_events (
    organization_id, location_id, communication_endpoint_id, provider_key,
    provider_account_reference, external_event_id, event_category, event_type, payload_digest, payload
  ) values (
    endpoint.organization_id, endpoint.location_id, endpoint.id, ingest_inbound_sms.provider_key,
    ingest_inbound_sms.provider_account_reference, ingest_inbound_sms.external_event_id,
    'inbound', 'message.received', ingest_inbound_sms.payload_digest, coalesce(sanitized_payload, '{}'::jsonb)
  ) on conflict on constraint provider_events_idempotency_unique do nothing
  returning * into provider_event;

  if provider_event.id is null then
    select event.* into provider_event from public.provider_events event
    where event.provider_key = ingest_inbound_sms.provider_key
      and event.provider_account_reference = ingest_inbound_sms.provider_account_reference
      and event.event_category = 'inbound'
      and event.event_type = 'message.received'
      and event.external_event_id = ingest_inbound_sms.external_event_id;
    select existing_message.* into message from public.messages existing_message where existing_message.provider_event_id = provider_event.id;
    return jsonb_build_object('duplicate', true, 'provider_event_id', provider_event.id,
      'message_id', message.id, 'conversation_id', message.conversation_id);
  end if;

  select * into identity from public.contact_channel_identities candidate
  where candidate.organization_id = endpoint.organization_id and candidate.location_id = endpoint.location_id
    and candidate.channel = 'sms' and candidate.normalized_address = normalized_from
  for update;

  if identity.id is null then
    insert into public.contacts (organization_id, location_id, display_name)
    values (endpoint.organization_id, endpoint.location_id, normalized_from) returning * into contact;
    insert into public.contact_addresses (
      organization_id, location_id, contact_id, address_type, normalized_address,
      display_address, verified_at
    ) values (
      endpoint.organization_id, endpoint.location_id, contact.id, 'phone', normalized_from,
      normalized_from, now()
    ) returning * into canonical_address;
    insert into public.contact_channel_identities (
      organization_id, location_id, contact_id, contact_address_id, channel,
      normalized_address, display_address, is_primary, verified_at
    ) values (
      endpoint.organization_id, endpoint.location_id, contact.id, canonical_address.id, 'sms',
      normalized_from, normalized_from, true, now()
    ) returning * into identity;
  end if;
  select * into contact from public.contacts where id = identity.contact_id;

  select * into conversation from public.conversations candidate
  where candidate.contact_id = contact.id and candidate.communication_endpoint_id = endpoint.id
    and candidate.channel = 'sms' and candidate.closed_at is null
  for update;
  if conversation.id is null then
    insert into public.conversations (
      organization_id, location_id, business_ai_profile_id, activated_service_id,
      contact_id, communication_endpoint_id, customer_name, customer_phone,
      channel, thread_key, status, summary, first_message_at, last_activity_at, unread_count
    ) values (
      endpoint.organization_id, endpoint.location_id, runtime_profile_id, endpoint.activated_service_id,
      contact.id, endpoint.id, coalesce(contact.display_name, normalized_from), normalized_from,
      'sms', 'sms:' || contact.id::text || ':' || endpoint.id::text,
      'needs_reply', normalized_body, now(), now(), 0
    ) on conflict (contact_id, communication_endpoint_id)
      where channel = 'sms' and closed_at is null and communication_endpoint_id is not null do nothing
    returning * into conversation;
    if conversation.id is null then
      select * into conversation from public.conversations candidate
      where candidate.contact_id = contact.id and candidate.communication_endpoint_id = endpoint.id
        and candidate.channel = 'sms' and candidate.closed_at is null
      for update;
    end if;
  end if;

  insert into public.messages (
    organization_id, location_id, conversation_id, contact_id, contact_channel_identity_id,
    communication_endpoint_id, business_ai_profile_id, profile_revision_id, provider_event_id,
    channel, direction, sender_type, actor_type, body, status, occurred_at, metadata
  ) values (
    endpoint.organization_id, endpoint.location_id, conversation.id, contact.id, identity.id,
    endpoint.id, runtime_profile_id, runtime_revision_id, provider_event.id,
    'sms', 'inbound', 'contact', 'human_contact', normalized_body, 'received', now(),
    jsonb_build_object('provider_message_id', provider_message_id)
  ) returning * into message;
  insert into public.message_parts (organization_id, location_id, message_id, sequence_number, part_type, content)
  values (message.organization_id, message.location_id, message.id, 1, 'text', normalized_body);

  update public.conversations
  set business_ai_profile_id = coalesce(business_ai_profile_id, runtime_profile_id),
      channel = 'sms', status = 'needs_reply', summary = left(normalized_body, 500),
      first_message_at = coalesce(first_message_at, message.occurred_at),
      last_activity_at = message.occurred_at, unread_count = unread_count + 1
  where id = conversation.id returning * into conversation;

  if normalized_keyword in ('STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT') then
    update public.communication_consents set superseded_at = now()
    where contact_channel_identity_id = identity.id and purpose = 'transactional' and superseded_at is null;
    insert into public.communication_consents (
      organization_id, location_id, contact_id, contact_channel_identity_id, channel, purpose, status, source, evidence
    ) values (
      endpoint.organization_id, endpoint.location_id, contact.id, identity.id, 'sms', 'transactional',
      'opted_out', 'keyword_stop', jsonb_build_object('provider_event_id', provider_event.id)
    );
  elsif normalized_keyword in ('START', 'UNSTOP') then
    update public.communication_consents set superseded_at = now()
    where contact_channel_identity_id = identity.id and purpose = 'transactional' and superseded_at is null;
    insert into public.communication_consents (
      organization_id, location_id, contact_id, contact_channel_identity_id, channel, purpose, status, source, evidence
    ) values (
      endpoint.organization_id, endpoint.location_id, contact.id, identity.id, 'sms', 'transactional',
      'granted', 'keyword_start', jsonb_build_object('provider_event_id', provider_event.id)
    );
  end if;

  update public.provider_events set status = 'processed', processed_at = now() where id = provider_event.id;
  insert into public.audit_logs (organization_id, location_id, action, entity_type, entity_id, metadata)
  values (endpoint.organization_id, endpoint.location_id, 'message.inbound_received', 'message', message.id,
    jsonb_build_object('conversation_id', conversation.id, 'provider_event_id', provider_event.id));
  return jsonb_build_object('duplicate', false, 'provider_event_id', provider_event.id,
    'message_id', message.id, 'conversation_id', conversation.id);
end;
$$;

create or replace function public.queue_sms_reply(target_conversation_id uuid, message_body text)
returns public.messages
language plpgsql
security definer
set search_path = public
as $$
declare
  conversation public.conversations;
  endpoint public.communication_endpoints;
  identity public.contact_channel_identities;
  queued_message public.messages;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if nullif(trim(message_body), '') is null then raise exception 'Message body is required'; end if;
  if char_length(message_body) > 1600 then raise exception 'Message body exceeds SMS limit'; end if;
  select * into conversation from public.conversations where id = target_conversation_id for update;
  if conversation.id is null then raise exception 'Conversation not found'; end if;
  if not public.can_access_location(conversation.location_id) then raise exception 'Conversation access required'; end if;
  if not public.has_active_communication_entitlement(conversation.location_id) then raise exception 'Communication Hub entitlement is not active'; end if;
  select * into endpoint from public.communication_endpoints
  where id = conversation.communication_endpoint_id and channel = 'sms' and status = 'active';
  if endpoint.id is null then raise exception 'Active SMS endpoint is required'; end if;
  select * into identity from public.contact_channel_identities
  where contact_id = conversation.contact_id and organization_id = conversation.organization_id
    and location_id = conversation.location_id and channel = 'sms' and is_primary
  limit 1;
  if identity.id is null then raise exception 'SMS contact identity is required'; end if;
  if not public.can_send_communication(identity.id, 'transactional') then
    raise exception 'Communication consent does not permit this outbound message';
  end if;

  insert into public.messages (
    organization_id, location_id, conversation_id, contact_id, contact_channel_identity_id,
    communication_endpoint_id, business_ai_profile_id, profile_revision_id,
    channel, direction, sender_type, sender_user_id, actor_type, body, status, occurred_at
  ) values (
    conversation.organization_id, conversation.location_id, conversation.id, conversation.contact_id, identity.id,
    endpoint.id, null, null,
    'sms', 'outbound', 'user', auth.uid(), 'human_user', trim(message_body), 'queued', now()
  ) returning * into queued_message;
  insert into public.message_parts (organization_id, location_id, message_id, sequence_number, part_type, content)
  values (queued_message.organization_id, queued_message.location_id, queued_message.id, 1, 'text', trim(message_body));
  insert into public.communication_outbox (
    organization_id, location_id, aggregate_type, aggregate_id, event_type, idempotency_key, payload
  ) values (
    queued_message.organization_id, queued_message.location_id, 'message', queued_message.id,
    'message.send_requested', 'message:' || queued_message.id || ':send', jsonb_build_object('message_id', queued_message.id)
  );
  update public.conversations set summary = left(trim(message_body), 500),
    last_activity_at = queued_message.occurred_at, status = 'handled', unread_count = 0
  where id = conversation.id;
  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (queued_message.organization_id, queued_message.location_id, auth.uid(),
    'message.outbound_queued', 'message', queued_message.id, jsonb_build_object('conversation_id', conversation.id));
  return queued_message;
end;
$$;

create or replace function public.apply_sms_delivery_receipt(
  provider_key text, provider_account_reference text, external_event_id text,
  provider_message_id text, delivery_status public.delivery_attempt_status,
  payload_digest text, error_code text default null, error_detail text default null,
  sanitized_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  attempt public.delivery_attempts;
  provider_event public.provider_events;
  mapped_message_status public.message_status;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  select * into attempt from public.delivery_attempts candidate
  where candidate.provider_key = apply_sms_delivery_receipt.provider_key
    and candidate.provider_message_id = apply_sms_delivery_receipt.provider_message_id for update;
  if attempt.id is null then raise exception 'Delivery attempt not found'; end if;
  insert into public.provider_events (
    organization_id, location_id, communication_endpoint_id, provider_key,
    provider_account_reference, external_event_id, event_category, event_type, payload_digest, payload
  ) values (
    attempt.organization_id, attempt.location_id, attempt.communication_endpoint_id,
    apply_sms_delivery_receipt.provider_key, apply_sms_delivery_receipt.provider_account_reference,
    apply_sms_delivery_receipt.external_event_id, 'delivery', 'message.delivery_status',
    payload_digest, coalesce(sanitized_payload, '{}'::jsonb)
  ) on conflict on constraint provider_events_idempotency_unique do nothing returning * into provider_event;
  if provider_event.id is null then
    return jsonb_build_object('duplicate', true, 'delivery_attempt_id', attempt.id, 'message_id', attempt.message_id);
  end if;
  update public.delivery_attempts
  set status = delivery_status,
      error_code = apply_sms_delivery_receipt.error_code,
      error_detail = left(apply_sms_delivery_receipt.error_detail, 2000),
      sent_at = case when delivery_status = 'sent' and sent_at is null then now() else sent_at end,
      delivered_at = case when delivery_status = 'delivered' then now() else delivered_at end,
      failed_at = case when delivery_status in ('failed', 'undelivered') then now() else failed_at end
  where id = attempt.id returning * into attempt;
  mapped_message_status := case
    when attempt.status = 'delivered' then 'delivered'
    when attempt.status = 'sent' then 'sent'
    when attempt.status in ('failed', 'undelivered') then 'failed'
    when attempt.status = 'cancelled' then 'cancelled'
    else 'queued' end;
  update public.messages set status = case when status = 'delivered' then status else mapped_message_status end
  where id = attempt.message_id;
  update public.provider_events set status = 'processed', processed_at = now() where id = provider_event.id;
  if attempt.status in ('failed', 'undelivered') then
    insert into public.reliability_events (
      organization_id, location_id, event_type, severity, status, summary, details
    ) values (
      attempt.organization_id, attempt.location_id, 'communication_delivery_failed', 'high', 'open',
      'A communication delivery attempt failed.',
      jsonb_build_object(
        'message_id', attempt.message_id,
        'delivery_attempt_id', attempt.id,
        'provider_key', attempt.provider_key,
        'error_code', apply_sms_delivery_receipt.error_code
      )
    );
  end if;
  return jsonb_build_object('duplicate', false, 'delivery_attempt_id', attempt.id,
    'message_id', attempt.message_id, 'status', attempt.status);
end;
$$;
