create type public.communication_consent_status as enum ('unknown', 'granted', 'denied', 'opted_out');
create type public.communication_consent_purpose as enum ('transactional', 'marketing');
create type public.provider_event_status as enum ('pending', 'processing', 'processed', 'ignored', 'failed', 'dead_letter');
create type public.delivery_attempt_status as enum ('queued', 'submitted', 'sent', 'delivered', 'failed', 'undelivered', 'cancelled');
create type public.communication_outbox_status as enum ('pending', 'processing', 'processed', 'failed', 'dead_letter');

alter table public.messages
  add column contact_channel_identity_id uuid,
  add column consent_purpose public.communication_consent_purpose not null default 'transactional';

update public.messages message
set contact_channel_identity_id = identity.id
from public.contact_channel_identities identity, public.conversations conversation
where conversation.id = message.conversation_id
  and message.contact_channel_identity_id is null
  and identity.contact_id = message.contact_id
  and identity.organization_id = message.organization_id
  and identity.location_id = message.location_id
  and identity.channel = conversation.channel
  and identity.is_primary;

do $$
begin
  if exists (select 1 from public.messages where contact_channel_identity_id is null) then
    raise exception 'Every existing message must resolve to a contact channel identity before Phase 2';
  end if;
end;
$$;

alter table public.messages
  alter column contact_channel_identity_id set not null,
  add constraint messages_identity_tenant_fk
    foreign key (contact_channel_identity_id, organization_id, location_id)
    references public.contact_channel_identities(id, organization_id, location_id) on delete restrict;

create table public.communication_consents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null,
  contact_id uuid not null,
  contact_channel_identity_id uuid not null,
  channel public.conversation_channel not null,
  purpose public.communication_consent_purpose not null,
  status public.communication_consent_status not null,
  source text not null,
  evidence jsonb not null default '{}'::jsonb,
  effective_at timestamptz not null default now(),
  expires_at timestamptz,
  superseded_at timestamptz,
  created_at timestamptz not null default now(),
  constraint communication_consents_id_tenant_unique unique (id, organization_id, location_id),
  constraint communication_consents_contact_tenant_fk
    foreign key (contact_id, organization_id, location_id)
    references public.contacts(id, organization_id, location_id) on delete cascade,
  constraint communication_consents_identity_tenant_fk
    foreign key (contact_channel_identity_id, organization_id, location_id)
    references public.contact_channel_identities(id, organization_id, location_id) on delete cascade,
  constraint communication_consents_source_not_blank check (nullif(trim(source), '') is not null),
  constraint communication_consents_expiry_check check (expires_at is null or expires_at > effective_at)
);

create unique index communication_consents_one_current_idx
on public.communication_consents(contact_channel_identity_id, purpose)
where superseded_at is null;

create table public.provider_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  location_id uuid,
  communication_endpoint_id uuid,
  provider_key text not null,
  provider_account_reference text not null,
  external_event_id text not null,
  event_type text not null,
  payload_digest text not null,
  payload jsonb not null default '{}'::jsonb,
  status public.provider_event_status not null default 'pending',
  attempt_count integer not null default 0 check (attempt_count >= 0),
  available_at timestamptz not null default now(),
  locked_at timestamptz,
  locked_by text,
  processed_at timestamptz,
  last_error text,
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint provider_events_tenant_presence_check check (
    (organization_id is null and location_id is null and communication_endpoint_id is null)
    or (organization_id is not null and location_id is not null and communication_endpoint_id is not null)
  ),
  constraint provider_events_endpoint_tenant_fk
    foreign key (communication_endpoint_id, organization_id, location_id)
    references public.communication_endpoints(id, organization_id, location_id) on delete restrict,
  constraint provider_events_provider_not_blank check (nullif(trim(provider_key), '') is not null),
  constraint provider_events_account_not_blank check (nullif(trim(provider_account_reference), '') is not null),
  constraint provider_events_external_id_not_blank check (nullif(trim(external_event_id), '') is not null),
  constraint provider_events_type_not_blank check (nullif(trim(event_type), '') is not null),
  constraint provider_events_digest_not_blank check (nullif(trim(payload_digest), '') is not null),
  constraint provider_events_idempotency_unique unique (provider_key, provider_account_reference, external_event_id)
);

create table public.delivery_attempts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null,
  message_id uuid not null,
  communication_endpoint_id uuid not null,
  provider_key text not null,
  attempt_number integer not null check (attempt_number > 0),
  provider_message_id text,
  status public.delivery_attempt_status not null default 'queued',
  error_code text,
  error_category text,
  error_detail text,
  next_retry_at timestamptz,
  submitted_at timestamptz,
  sent_at timestamptz,
  delivered_at timestamptz,
  failed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint delivery_attempts_id_tenant_unique unique (id, organization_id, location_id),
  constraint delivery_attempts_message_tenant_fk
    foreign key (message_id, organization_id, location_id)
    references public.messages(id, organization_id, location_id) on delete cascade,
  constraint delivery_attempts_endpoint_tenant_fk
    foreign key (communication_endpoint_id, organization_id, location_id)
    references public.communication_endpoints(id, organization_id, location_id) on delete restrict,
  constraint delivery_attempts_message_number_unique unique (message_id, attempt_number)
);

create unique index delivery_attempts_provider_message_idx
on public.delivery_attempts(provider_key, provider_message_id)
where provider_message_id is not null;

create table public.communication_outbox (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null,
  aggregate_type text not null,
  aggregate_id uuid not null,
  event_type text not null,
  idempotency_key text not null,
  payload jsonb not null default '{}'::jsonb,
  status public.communication_outbox_status not null default 'pending',
  attempt_count integer not null default 0 check (attempt_count >= 0),
  max_attempts integer not null default 8 check (max_attempts between 1 and 25),
  available_at timestamptz not null default now(),
  locked_at timestamptz,
  locked_by text,
  processed_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint communication_outbox_id_tenant_unique unique (id, organization_id, location_id),
  constraint communication_outbox_location_tenant_fk foreign key (location_id, organization_id)
    references public.locations(id, organization_id),
  constraint communication_outbox_aggregate_not_blank check (nullif(trim(aggregate_type), '') is not null),
  constraint communication_outbox_event_not_blank check (nullif(trim(event_type), '') is not null),
  constraint communication_outbox_key_not_blank check (nullif(trim(idempotency_key), '') is not null),
  constraint communication_outbox_idempotency_unique unique (idempotency_key)
);

create index communication_consents_identity_effective_idx
on public.communication_consents(contact_channel_identity_id, purpose, effective_at desc);
create index provider_events_processing_idx on public.provider_events(status, available_at, received_at);
create index delivery_attempts_message_created_idx on public.delivery_attempts(message_id, created_at desc);
create index communication_outbox_processing_idx on public.communication_outbox(status, available_at, created_at);

create trigger set_delivery_attempts_updated_at before update on public.delivery_attempts
for each row execute function public.set_updated_at();
create trigger set_communication_outbox_updated_at before update on public.communication_outbox
for each row execute function public.set_updated_at();

create or replace function public.can_send_communication(
  target_identity_id uuid,
  target_purpose public.communication_consent_purpose default 'transactional'
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  with current_consent as (
    select consent.status
    from public.communication_consents consent
    where consent.contact_channel_identity_id = target_identity_id
      and consent.purpose = target_purpose
      and consent.superseded_at is null
      and consent.effective_at <= now()
      and (consent.expires_at is null or consent.expires_at > now())
    order by consent.effective_at desc, consent.created_at desc
    limit 1
  )
  select case
    when target_purpose = 'marketing' then coalesce((select status = 'granted' from current_consent), false)
    else coalesce((select status not in ('denied', 'opted_out') from current_consent), true)
  end;
$$;

create or replace function public.enforce_outbound_message_consent()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.direction = 'outbound' and not public.can_send_communication(new.contact_channel_identity_id, new.consent_purpose) then
    raise exception 'Communication consent does not permit this outbound message';
  end if;
  return new;
end;
$$;

create trigger enforce_outbound_message_consent
before insert or update of contact_channel_identity_id, direction, consent_purpose
on public.messages
for each row execute function public.enforce_outbound_message_consent();

create or replace function public.claim_communication_outbox(
  worker_id text,
  batch_size integer default 25,
  lease_seconds integer default 60
)
returns setof public.communication_outbox
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  if nullif(trim(worker_id), '') is null then raise exception 'Worker id is required'; end if;

  return query
  with candidates as (
    select outbox.id
    from public.communication_outbox outbox
    where outbox.attempt_count < outbox.max_attempts
      and (
        (outbox.status in ('pending', 'failed') and outbox.available_at <= now())
        or (outbox.status = 'processing' and outbox.locked_at < now() - make_interval(secs => greatest(lease_seconds, 1)))
      )
    order by outbox.available_at, outbox.created_at
    for update skip locked
    limit least(greatest(batch_size, 1), 100)
  )
  update public.communication_outbox outbox
  set status = 'processing', attempt_count = outbox.attempt_count + 1,
      locked_at = now(), locked_by = trim(worker_id), last_error = null
  from candidates
  where outbox.id = candidates.id
  returning outbox.*;
end;
$$;

create or replace function public.complete_communication_outbox(outbox_id uuid, worker_id text)
returns public.communication_outbox
language plpgsql
security definer
set search_path = public
as $$
declare completed public.communication_outbox;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  update public.communication_outbox
  set status = 'processed', processed_at = now(), locked_at = null, locked_by = null, last_error = null
  where id = outbox_id and status = 'processing' and locked_by = worker_id
  returning * into completed;
  if completed.id is null then raise exception 'Outbox lease not found'; end if;
  return completed;
end;
$$;

create or replace function public.fail_communication_outbox(outbox_id uuid, worker_id text, error_detail text)
returns public.communication_outbox
language plpgsql
security definer
set search_path = public
as $$
declare failed public.communication_outbox;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  update public.communication_outbox
  set status = case when attempt_count >= max_attempts then 'dead_letter'::public.communication_outbox_status else 'failed'::public.communication_outbox_status end,
      available_at = case when attempt_count >= max_attempts then available_at
        else now() + make_interval(secs => least(3600, (15 * power(2, greatest(attempt_count - 1, 0)))::integer)) end,
      locked_at = null, locked_by = null,
      last_error = left(coalesce(error_detail, 'Unknown processing failure'), 2000)
  where id = outbox_id and status = 'processing' and locked_by = worker_id
  returning * into failed;
  if failed.id is null then raise exception 'Outbox lease not found'; end if;

  if failed.status = 'dead_letter' then
    insert into public.reliability_events (
      organization_id, location_id, event_type, severity, status, summary, details
    ) values (
      failed.organization_id, failed.location_id, 'communication_outbox_dead_letter', 'high', 'open',
      'Communication event exhausted all delivery attempts.',
      jsonb_build_object('outbox_id', failed.id, 'event_type', failed.event_type, 'attempt_count', failed.attempt_count)
    );
  end if;
  return failed;
end;
$$;

create or replace function public.audit_communication_consent_change()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    new.organization_id, new.location_id, auth.uid(), 'communication_consent.recorded',
    'communication_consent', new.id,
    jsonb_build_object('purpose', new.purpose, 'status', new.status, 'source', new.source)
  );
  return new;
end;
$$;

create trigger audit_communication_consent_change
after insert on public.communication_consents
for each row execute function public.audit_communication_consent_change();

alter table public.communication_consents enable row level security;
alter table public.provider_events enable row level security;
alter table public.delivery_attempts enable row level security;
alter table public.communication_outbox enable row level security;

create policy communication_consents_location_read on public.communication_consents for select
using (public.can_access_location(location_id));

revoke all privileges on public.provider_events, public.delivery_attempts, public.communication_outbox from authenticated;
revoke insert, update, delete on public.communication_consents from authenticated;
grant select on public.communication_consents to authenticated;
grant all privileges on public.communication_consents, public.provider_events, public.delivery_attempts, public.communication_outbox to service_role;

revoke all on function public.can_send_communication(uuid, public.communication_consent_purpose) from public, anon, authenticated;
revoke all on function public.claim_communication_outbox(text, integer, integer) from public, anon, authenticated;
revoke all on function public.complete_communication_outbox(uuid, text) from public, anon, authenticated;
revoke all on function public.fail_communication_outbox(uuid, text, text) from public, anon, authenticated;
grant execute on function public.can_send_communication(uuid, public.communication_consent_purpose) to service_role;
grant execute on function public.claim_communication_outbox(text, integer, integer) to service_role;
grant execute on function public.complete_communication_outbox(uuid, text) to service_role;
grant execute on function public.fail_communication_outbox(uuid, text, text) to service_role;
