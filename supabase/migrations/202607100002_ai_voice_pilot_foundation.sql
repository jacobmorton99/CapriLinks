-- Foundation for the Vapi voice pilot (feature-flagged, single-location,
-- internal only — see docs/communications-future-channel-roadmap.md's
-- "Narrow override (2026-07-10)" note). Deliberately isolated from the SMS
-- ingestion path: ingest_inbound_sms/ingest_missed_call/queue_ai_sms_reply
-- are untouched. Reuses communication_endpoints (channel='phone',
-- provider_key='vapi', external_reference=<vapi phone number id>),
-- provider_events (idempotency), and the existing has_active_communication_
-- entitlement/check_entitlement helpers rather than duplicating tenant
-- resolution or entitlement logic.

create type public.call_session_type as enum (
  'ai_answered', 'transferred', 'message_taken', 'missed', 'voicemail', 'abandoned'
);
create type public.call_session_status as enum (
  'ringing', 'in_progress', 'transferring', 'completed', 'failed'
);

-- One row per Vapi call. call_type/status are the outcome/lifecycle
-- distinction ChatGPT's review correctly argued for instead of a second
-- "voice" channel value — the channel stays 'phone' (conversations.channel,
-- communication_endpoints.channel), this table carries what actually
-- happened with that phone interaction.
create table public.call_sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  business_ai_profile_id uuid references public.business_ai_profiles(id) on delete restrict,
  profile_revision_id uuid references public.business_ai_profile_revisions(id) on delete restrict,
  communication_endpoint_id uuid not null references public.communication_endpoints(id) on delete restrict,
  conversation_id uuid references public.conversations(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  provider_key text not null,
  provider_call_id text not null,
  from_address text not null,
  to_address text not null,
  call_type public.call_session_type,
  status public.call_session_status not null default 'ringing',
  transfer_destination text,
  effective_capabilities jsonb not null default '[]'::jsonb,
  assistant_config_fingerprint text,
  summary text,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint call_sessions_provider_call_unique unique (provider_key, provider_call_id),
  constraint call_sessions_location_tenant_fk foreign key (location_id, organization_id)
    references public.locations(id, organization_id)
);
create index call_sessions_location_idx on public.call_sessions(location_id, started_at desc);

-- Compiled/cached transient-assistant JSON per location. This is a cache,
-- never an authority: the fingerprint covers every input that should
-- invalidate it (profile revision, plan, entitlements, transfer config,
-- template version — see lib/ai-voice/config-compiler.mjs), and every tool
-- endpoint still independently re-checks capabilities at execution time
-- regardless of whether the cached config it was served is stale, so a
-- missed invalidation degrades to "wrong tool list offered" at worst, never
-- to "unauthorized tool executed."
create table public.voice_assistant_configs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  fingerprint text not null,
  compiled_config jsonb not null,
  compiled_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (location_id)
);

-- Both tables are service-role-only for this pilot phase (no policies
-- beyond RLS-enabled — matches provider_events' own pattern). No customer
-- or admin UI reads these yet; add org/location-scoped read policies when
-- call history gets a UI, same sequencing as the AI profile pre-screen's
-- silent-mode column.
alter table public.call_sessions enable row level security;
alter table public.voice_assistant_configs enable row level security;

-- Resolves tenant + entitlement + approved profile for an inbound Vapi
-- assistant-request, and idempotently records the call session. Mirrors
-- ingest_missed_call's shape (endpoint lookup by receiving address,
-- provider_events dedup, entitlement re-check) but returns data for the
-- caller to compile a transient assistant config from, rather than writing
-- a conversation/message itself — that happens on end-of-call, not here,
-- since assistant-request must resolve in well under Vapi's 7.5s budget.
create or replace function public.resolve_voice_assistant_request(
  provider_key text,
  provider_account_reference text,
  external_event_id text,
  provider_call_id text,
  from_address text,
  to_address text,
  payload_digest text,
  sanitized_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  endpoint public.communication_endpoints;
  provider_event public.provider_events;
  session public.call_sessions;
  approved_revision_id uuid;
  target_subscription public.subscriptions;
  normalized_from text := trim(from_address);
  normalized_to text := trim(to_address);
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  if normalized_from = '' or normalized_to = '' then raise exception 'Call addresses are required'; end if;

  select * into endpoint from public.communication_endpoints candidate
  where candidate.channel = 'phone' and candidate.normalized_address = normalized_to
    and candidate.provider_key = resolve_voice_assistant_request.provider_key and candidate.status = 'active'
    and candidate.provider_account_reference = resolve_voice_assistant_request.provider_account_reference
  for update;
  if endpoint.id is null then
    return jsonb_build_object('resolved', false, 'reason', 'endpoint_not_found');
  end if;
  if not public.has_active_communication_entitlement(endpoint.location_id)
    or not public.check_entitlement(endpoint.organization_id, 'ai_front_desk', endpoint.location_id) then
    return jsonb_build_object('resolved', false, 'reason', 'not_entitled',
      'organization_id', endpoint.organization_id, 'location_id', endpoint.location_id);
  end if;

  -- Idempotent provider event ledger, same shape/constraint as SMS/missed-call.
  insert into public.provider_events (
    organization_id, location_id, communication_endpoint_id, provider_key,
    provider_account_reference, external_event_id, event_category, event_type, payload_digest, payload
  ) values (
    endpoint.organization_id, endpoint.location_id, endpoint.id, resolve_voice_assistant_request.provider_key,
    resolve_voice_assistant_request.provider_account_reference, resolve_voice_assistant_request.external_event_id,
    'inbound', 'call.assistant_request', resolve_voice_assistant_request.payload_digest, coalesce(sanitized_payload, '{}'::jsonb)
  ) on conflict on constraint provider_events_idempotency_unique do nothing
  returning * into provider_event;

  if provider_event.id is null then
    select * into session from public.call_sessions
    where call_sessions.provider_key = resolve_voice_assistant_request.provider_key
      and call_sessions.provider_call_id = resolve_voice_assistant_request.provider_call_id;
    return jsonb_build_object('resolved', true, 'duplicate', true, 'call_session_id', session.id,
      'organization_id', endpoint.organization_id, 'location_id', endpoint.location_id);
  end if;

  select revision.id into approved_revision_id
  from public.business_ai_profiles profile
  join public.business_ai_profile_revisions revision on revision.id = profile.approved_revision_id
  where profile.location_id = endpoint.location_id;

  select * into target_subscription
  from public.subscriptions
  where organization_id = endpoint.organization_id
    and status in ('trialing', 'active')
  order by created_at desc
  limit 1;

  insert into public.call_sessions (
    organization_id, location_id, business_ai_profile_id, profile_revision_id,
    communication_endpoint_id, provider_key, provider_call_id, from_address, to_address, status
  ) values (
    endpoint.organization_id, endpoint.location_id,
    (select profile.id from public.business_ai_profiles profile where profile.location_id = endpoint.location_id),
    approved_revision_id, endpoint.id, resolve_voice_assistant_request.provider_key,
    resolve_voice_assistant_request.provider_call_id, normalized_from, normalized_to, 'ringing'
  )
  on conflict on constraint call_sessions_provider_call_unique do nothing
  returning * into session;

  if session.id is null then
    select * into session from public.call_sessions
    where call_sessions.provider_key = resolve_voice_assistant_request.provider_key
      and call_sessions.provider_call_id = resolve_voice_assistant_request.provider_call_id;
  end if;

  return jsonb_build_object(
    'resolved', true,
    'duplicate', false,
    'call_session_id', session.id,
    'organization_id', endpoint.organization_id,
    'location_id', endpoint.location_id,
    'business_ai_profile_id', session.business_ai_profile_id,
    'approved_revision_id', approved_revision_id,
    'subscription_plan_code', target_subscription.plan_code,
    'subscription_status', target_subscription.status,
    'subscription_entitlements', coalesce(target_subscription.entitlements, '{}'::jsonb)
  );
end;
$$;

revoke all on function public.resolve_voice_assistant_request(text, text, text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.resolve_voice_assistant_request(text, text, text, text, text, text, text, jsonb) to service_role;
