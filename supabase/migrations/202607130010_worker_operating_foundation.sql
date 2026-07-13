-- Permanent Worker operating foundation. This migration advances only the
-- Standard Call Intake Specialist. Planned Worker definitions live in the
-- typed application registry and do not receive runtime authority here.

create or replace function public.has_admin_capability(required_capability public.admin_capability)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_platform_roles platform_role
    where platform_role.user_id = auth.uid()
      and (
        platform_role.role in ('platform_admin', 'operations')
        or (platform_role.role = 'support' and required_capability in (
          'tenant_directory_view', 'support_manage', 'reliability_manage',
          'platform_health_view', 'customer_health_view', 'communication_manage',
          'ai_front_desk_manage', 'role_lab_manage'
        ))
        or (platform_role.role = 'billing_admin' and required_capability in (
          'tenant_directory_view', 'subscription_manage'
        ))
        or (platform_role.role = 'analyst' and required_capability in (
          'platform_health_view', 'customer_health_view', 'analytics_view'
        ))
      )
  );
$$;

create table public.role_lab_runs (
  id uuid primary key default gen_random_uuid(),
  correlation_id uuid not null default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  profile_revision_id uuid references public.business_ai_profile_revisions(id) on delete restrict,
  package_id text not null,
  role_id text not null,
  agent_id text,
  runtime_component text not null,
  model text,
  prompt_version text,
  tool_name text,
  owner_team text not null,
  deployment_version text,
  mode text not null check (mode in ('synthetic', 'provider_backed')),
  scenario text not null,
  status text not null default 'created' check (status in (
    'created', 'awaiting_provider_event', 'running', 'passed', 'failed', 'cancelled', 'expired'
  )),
  expected_result jsonb not null default '{}'::jsonb,
  actual_result jsonb not null default '{}'::jsonb,
  entitlement_evidence jsonb not null default '{}'::jsonb,
  provider_status jsonb not null default '{}'::jsonb,
  failure_category text check (failure_category is null or failure_category in (
    'provider', 'application', 'model', 'tool', 'configuration', 'entitlement',
    'data', 'human_setup', 'expected_external_block'
  )),
  failure_summary text,
  call_session_id uuid,
  conversation_id uuid references public.conversations(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewer_decision text check (reviewer_decision is null or reviewer_decision in ('accepted', 'rejected')),
  reviewer_notes text,
  expires_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint role_lab_runs_location_tenant_fk foreign key (location_id, organization_id)
    references public.locations(id, organization_id),
  constraint role_lab_runs_role_not_blank check (nullif(trim(role_id), '') is not null),
  constraint role_lab_runs_runtime_not_blank check (nullif(trim(runtime_component), '') is not null)
);

create unique index role_lab_runs_one_waiting_call_idx
on public.role_lab_runs(location_id, role_id)
where status = 'awaiting_provider_event' and mode = 'provider_backed';
create index role_lab_runs_worker_history_idx
on public.role_lab_runs(role_id, location_id, created_at desc);

create table public.role_lab_events (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.role_lab_runs(id) on delete cascade,
  sequence_number integer not null check (sequence_number > 0),
  event_type text not null,
  status text not null check (status in ('info', 'passed', 'failed', 'blocked')),
  title text not null,
  detail text,
  evidence jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (run_id, sequence_number)
);
create index role_lab_events_timeline_idx on public.role_lab_events(run_id, sequence_number);

alter table public.call_sessions
  add column package_id text,
  add column role_id text,
  add column agent_id text,
  add column runtime_component text,
  add column model text,
  add column prompt_version text,
  add column owner_team text,
  add column deployment_version text,
  add column correlation_id uuid not null default gen_random_uuid(),
  add column role_lab_run_id uuid references public.role_lab_runs(id) on delete set null,
  add column webhook_authenticated boolean not null default false,
  add column assistant_request_latency_ms integer check (
    assistant_request_latency_ms is null or assistant_request_latency_ms >= 0
  ),
  add column transcript text,
  add column intake_data jsonb not null default '{}'::jsonb;

alter table public.role_lab_runs
  add constraint role_lab_runs_call_session_fkey foreign key (call_session_id)
    references public.call_sessions(id) on delete set null;

create table public.call_intake_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null references public.locations(id) on delete cascade,
  call_session_id uuid not null unique references public.call_sessions(id) on delete cascade,
  role_lab_run_id uuid references public.role_lab_runs(id) on delete set null,
  conversation_id uuid references public.conversations(id) on delete set null,
  profile_revision_id uuid references public.business_ai_profile_revisions(id) on delete restrict,
  role_id text not null default 'standard.call_intake_specialist',
  status text not null default 'review_required' check (status in ('captured', 'review_required', 'failed')),
  caller_name text,
  callback_number text,
  reason_for_call text,
  service_requested text,
  service_location text,
  urgency text,
  summary text,
  transcript text not null,
  structured_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint call_intake_records_location_tenant_fk foreign key (location_id, organization_id)
    references public.locations(id, organization_id)
);
create index call_intake_records_location_created_idx
on public.call_intake_records(location_id, created_at desc);

alter table public.reliability_events
  add column package_id text,
  add column role_id text,
  add column agent_id text,
  add column runtime_component text,
  add column model text,
  add column prompt_version text,
  add column tool_name text,
  add column run_id uuid references public.role_lab_runs(id) on delete set null,
  add column correlation_id uuid,
  add column owner_team text,
  add column deployment_version text,
  add column failure_category text check (failure_category is null or failure_category in (
    'provider', 'application', 'model', 'tool', 'configuration', 'entitlement',
    'data', 'human_setup', 'expected_external_block'
  )),
  add column customer_impact text,
  add column recovery_status text check (recovery_status is null or recovery_status in (
    'unrecovered', 'retry_available', 'mitigated', 'recovered', 'not_applicable'
  ));

alter table public.role_lab_runs enable row level security;
alter table public.role_lab_events enable row level security;
alter table public.call_intake_records enable row level security;
revoke all on table public.role_lab_runs, public.role_lab_events, public.call_intake_records
  from public, anon, authenticated;
grant all on table public.role_lab_runs, public.role_lab_events, public.call_intake_records
  to service_role;

create trigger set_role_lab_runs_updated_at before update on public.role_lab_runs
for each row execute function public.set_updated_at();
create trigger set_call_intake_records_updated_at before update on public.call_intake_records
for each row execute function public.set_updated_at();

-- Standard-only resolver. It preserves the existing Pro resolver unchanged,
-- and is called only when that resolver returns not_entitled. Tenant identity
-- is always derived from the trusted provider account + receiving number.
create or replace function public.resolve_standard_call_intake_request(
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
  endpoint_ids uuid[];
  provider_event public.provider_events;
  session public.call_sessions;
  runtime_profile_id uuid;
  runtime_revision_id uuid;
  target_subscription record;
  target_subscription_entitlements jsonb;
  waiting_run public.role_lab_runs;
  normalized_from text := trim(from_address);
  normalized_to text := trim(to_address);
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  if nullif(normalized_from, '') is null or nullif(normalized_to, '') is null then
    raise exception 'Call addresses are required';
  end if;

  select array_agg(candidate.id order by candidate.id) into endpoint_ids
  from public.communication_endpoints candidate
  where candidate.channel = 'phone'
    and candidate.normalized_address = normalized_to
    and candidate.provider_key = resolve_standard_call_intake_request.provider_key
    and candidate.status = 'active'
    and candidate.provider_account_reference = resolve_standard_call_intake_request.provider_account_reference;
  if coalesce(cardinality(endpoint_ids), 0) = 0 then
    return jsonb_build_object('resolved', false, 'reason', 'endpoint_not_found');
  end if;
  if cardinality(endpoint_ids) <> 1 then
    return jsonb_build_object('resolved', false, 'reason', 'ambiguous_phone_route');
  end if;
  select * into endpoint from public.communication_endpoints where id = endpoint_ids[1] for update;

  if not exists (
    select 1 from public.phone_routing_setups setup
    where setup.organization_id = endpoint.organization_id
      and setup.location_id = endpoint.location_id
      and setup.destination_endpoint_id = endpoint.id
      and setup.status = 'verified'
      and setup.forwarding_method <> 'unknown'
      and nullif(trim(coalesce(setup.instruction_version, '')), '') is not null
      and setup.instruction_snapshot <> '{}'::jsonb
      and nullif(trim(coalesce(setup.rollback_instructions, '')), '') is not null
      and not exists (
        select required.scenario
        from unnest(array[
          'no_answer', 'caller_id', 'voicemail_conflict',
          'team_notification', 'lead_creation', 'rollback'
        ]) as required(scenario)
        where not exists (
          select 1 from public.phone_routing_verifications verification
          where verification.phone_routing_setup_id = setup.id
            and verification.scenario = required.scenario
            and (
              (verification.status = 'passed' and verification.evidence <> '{}'::jsonb)
              or (
                required.scenario = 'voicemail_conflict'
                and verification.status = 'not_applicable'
                and nullif(trim(coalesce(verification.notes, '')), '') is not null
              )
            )
        )
      )
  ) then
    return jsonb_build_object(
      'resolved', false, 'reason', 'routing_not_verified',
      'organization_id', endpoint.organization_id, 'location_id', endpoint.location_id
    );
  end if;

  select * into target_subscription
  from public.resolve_location_subscription(
    endpoint.organization_id, endpoint.location_id, 'communication_hub'
  );
  if target_subscription.subscription_id is null
    or target_subscription.status not in ('trialing', 'active', 'past_due')
    or target_subscription.plan_code not in ('communication_hub_monthly', 'communication_hub_annual')
    or not public.has_active_communication_entitlement(endpoint.location_id)
    or not public.check_entitlement(endpoint.organization_id, 'communication_hub', endpoint.location_id)
  then
    return jsonb_build_object(
      'resolved', false, 'reason', 'not_entitled',
      'organization_id', endpoint.organization_id, 'location_id', endpoint.location_id
    );
  end if;
  select subscription.entitlements into target_subscription_entitlements
  from public.subscriptions subscription
  where subscription.id = target_subscription.subscription_id
    and subscription.organization_id = endpoint.organization_id;

  insert into public.provider_events (
    organization_id, location_id, communication_endpoint_id, provider_key,
    provider_account_reference, external_event_id, event_category, event_type,
    payload_digest, payload
  ) values (
    endpoint.organization_id, endpoint.location_id, endpoint.id,
    resolve_standard_call_intake_request.provider_key,
    resolve_standard_call_intake_request.provider_account_reference,
    resolve_standard_call_intake_request.external_event_id,
    'inbound', 'call.assistant_request',
    resolve_standard_call_intake_request.payload_digest,
    coalesce(sanitized_payload, '{}'::jsonb)
  ) on conflict on constraint provider_events_idempotency_unique do nothing
  returning * into provider_event;

  if provider_event.id is null then
    select * into session from public.call_sessions candidate
    where candidate.provider_key = resolve_standard_call_intake_request.provider_key
      and candidate.provider_call_id = resolve_standard_call_intake_request.provider_call_id
      and candidate.organization_id = endpoint.organization_id
      and candidate.location_id = endpoint.location_id;
    if session.id is null then
      return jsonb_build_object('resolved', false, 'reason', 'call_session_conflict');
    end if;
    return jsonb_build_object(
      'resolved', true, 'duplicate', true, 'call_session_id', session.id,
      'organization_id', endpoint.organization_id, 'location_id', endpoint.location_id,
      'business_ai_profile_id', session.business_ai_profile_id,
      'approved_revision_id', session.profile_revision_id,
      'subscription_plan_code', target_subscription.plan_code,
      'subscription_status', target_subscription.status,
      'subscription_entitlements', coalesce(target_subscription_entitlements, '{}'::jsonb),
      'role_lab_run_id', session.role_lab_run_id
    );
  end if;

  select profile.id, revision.id into runtime_profile_id, runtime_revision_id
  from public.business_ai_profiles profile
  join public.managed_activations activation
    on activation.business_ai_profile_id = profile.id
   and activation.organization_id = profile.organization_id
   and activation.location_id = profile.location_id
   and activation.active_profile_revision_id is not null
  join public.activated_services service
    on service.business_ai_profile_id = profile.id
   and service.organization_id = profile.organization_id
   and service.location_id = profile.location_id
   and service.subscription_id = target_subscription.subscription_id
   and service.service_type = 'communication_hub'
   and service.status = 'active'
   and service.profile_revision_id = activation.active_profile_revision_id
  join public.business_ai_profile_revisions revision
    on revision.id = activation.active_profile_revision_id
   and revision.business_ai_profile_id = profile.id
   and revision.organization_id = profile.organization_id
   and revision.location_id = profile.location_id
  where profile.location_id = endpoint.location_id
    and profile.organization_id = endpoint.organization_id
    and profile.current_revision_id = activation.active_profile_revision_id;
  if runtime_profile_id is null or runtime_revision_id is null then
    return jsonb_build_object(
      'resolved', false, 'reason', 'runtime_revision_not_active',
      'organization_id', endpoint.organization_id, 'location_id', endpoint.location_id
    );
  end if;

  select * into waiting_run from public.role_lab_runs candidate
  where candidate.organization_id = endpoint.organization_id
    and candidate.location_id = endpoint.location_id
    and candidate.role_id = 'standard.call_intake_specialist'
    and candidate.mode = 'provider_backed'
    and candidate.status = 'awaiting_provider_event'
    and candidate.expires_at > now()
  order by candidate.created_at
  limit 1
  for update skip locked;

  insert into public.call_sessions (
    organization_id, location_id, business_ai_profile_id, profile_revision_id,
    communication_endpoint_id, provider_key, provider_call_id, from_address,
    to_address, status, package_id, role_id, agent_id, runtime_component,
    prompt_version, owner_team, deployment_version, role_lab_run_id
  ) values (
    endpoint.organization_id, endpoint.location_id, runtime_profile_id, runtime_revision_id,
    endpoint.id, resolve_standard_call_intake_request.provider_key,
    resolve_standard_call_intake_request.provider_call_id, normalized_from, normalized_to,
    'ringing', 'standard', 'standard.call_intake_specialist',
    'vapi.dynamic.call_intake', 'communications.vapi.inbound_call',
    'call-intake-v1', 'voice_platform', current_setting('app.deployment_version', true),
    waiting_run.id
  ) on conflict on constraint call_sessions_provider_call_unique do nothing
  returning * into session;
  if session.id is null then
    select * into session from public.call_sessions candidate
    where candidate.provider_key = resolve_standard_call_intake_request.provider_key
      and candidate.provider_call_id = resolve_standard_call_intake_request.provider_call_id
      and candidate.organization_id = endpoint.organization_id
      and candidate.location_id = endpoint.location_id;
  end if;
  if session.id is null then
    return jsonb_build_object('resolved', false, 'reason', 'call_session_conflict');
  end if;

  if waiting_run.id is not null then
    update public.role_lab_runs set
      status = 'running', started_at = coalesce(started_at, now()),
      call_session_id = session.id,
      actual_result = actual_result || jsonb_build_object(
        'provider_event_received', true,
        'call_session_id', session.id,
        'profile_revision_id', runtime_revision_id
      )
    where id = waiting_run.id;
    insert into public.role_lab_events (
      run_id, sequence_number, event_type, status, title, detail, evidence
    ) values (
      waiting_run.id,
      coalesce((select max(sequence_number) + 1 from public.role_lab_events where run_id = waiting_run.id), 1),
      'provider.assistant_request', 'passed', 'Trusted call route resolved',
      'The provider account and receiving number resolved to the selected location.',
      jsonb_build_object('call_session_id', session.id, 'profile_revision_id', runtime_revision_id)
    );
  end if;

  return jsonb_build_object(
    'resolved', true, 'duplicate', false, 'call_session_id', session.id,
    'organization_id', endpoint.organization_id, 'location_id', endpoint.location_id,
    'business_ai_profile_id', session.business_ai_profile_id,
    'approved_revision_id', runtime_revision_id,
    'subscription_plan_code', target_subscription.plan_code,
    'subscription_status', target_subscription.status,
    'subscription_entitlements', coalesce(target_subscription_entitlements, '{}'::jsonb),
    'role_lab_run_id', session.role_lab_run_id
  );
end;
$$;

revoke all on function public.resolve_standard_call_intake_request(text, text, text, text, text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.resolve_standard_call_intake_request(text, text, text, text, text, text, text, jsonb)
  to service_role;

-- Keeps the existing Pro path authoritative and falls through to Standard
-- only for a genuine entitlement miss on an otherwise trusted request.
create or replace function public.resolve_worker_voice_assistant_request(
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
  resolution jsonb;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  resolution := public.resolve_voice_assistant_request(
    provider_key, provider_account_reference, external_event_id, provider_call_id,
    from_address, to_address, payload_digest, sanitized_payload
  );
  if coalesce(resolution ->> 'reason', '') <> 'not_entitled' then return resolution; end if;
  return public.resolve_standard_call_intake_request(
    provider_key, provider_account_reference, external_event_id, provider_call_id,
    from_address, to_address, payload_digest, sanitized_payload
  );
end;
$$;
revoke all on function public.resolve_worker_voice_assistant_request(text, text, text, text, text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.resolve_worker_voice_assistant_request(text, text, text, text, text, text, text, jsonb)
  to service_role;

-- Idempotently stores Vapi lifecycle events and final Call Intake Specialist
-- evidence. It creates a conversation/transcript artifact, but deliberately
-- does not create a lead or notification owned by later Workers.
create or replace function public.record_worker_voice_event(
  provider_key text,
  provider_account_reference text,
  external_event_id text,
  provider_call_id text,
  event_type text,
  payload_digest text,
  sanitized_payload jsonb default '{}'::jsonb,
  transcript text default null,
  summary text default null,
  structured_data jsonb default '{}'::jsonb,
  failure_category text default null,
  failure_summary text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  session public.call_sessions;
  endpoint public.communication_endpoints;
  provider_event public.provider_events;
  phone_identity public.contact_channel_identities;
  contact public.contacts;
  existing_contact_id uuid;
  conversation public.conversations;
  transcript_message public.messages;
  intake public.call_intake_records;
  clean_transcript text := nullif(trim(coalesce(transcript, '')), '');
  clean_summary text := nullif(trim(coalesce(summary, '')), '');
  next_sequence integer;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  if record_worker_voice_event.failure_category is not null and record_worker_voice_event.failure_category not in (
    'provider', 'application', 'model', 'tool', 'configuration', 'entitlement',
    'data', 'human_setup', 'expected_external_block'
  ) then raise exception 'Invalid failure category'; end if;

  select candidate.* into session from public.call_sessions candidate
  where candidate.provider_key = record_worker_voice_event.provider_key
    and candidate.provider_call_id = record_worker_voice_event.provider_call_id
  for update;
  if session.id is null then
    return jsonb_build_object('resolved', false, 'reason', 'call_session_not_found');
  end if;
  select * into endpoint from public.communication_endpoints candidate
  where candidate.id = session.communication_endpoint_id
    and candidate.organization_id = session.organization_id
    and candidate.location_id = session.location_id
    and candidate.provider_key = record_worker_voice_event.provider_key
    and candidate.provider_account_reference = record_worker_voice_event.provider_account_reference;
  if endpoint.id is null then
    return jsonb_build_object('resolved', false, 'reason', 'provider_account_mismatch');
  end if;

  insert into public.provider_events (
    organization_id, location_id, communication_endpoint_id, provider_key,
    provider_account_reference, external_event_id, event_category, event_type,
    payload_digest, payload
  ) values (
    session.organization_id, session.location_id, session.communication_endpoint_id,
    record_worker_voice_event.provider_key, record_worker_voice_event.provider_account_reference,
    record_worker_voice_event.external_event_id, 'inbound',
    'call.' || record_worker_voice_event.event_type,
    record_worker_voice_event.payload_digest, coalesce(sanitized_payload, '{}'::jsonb)
  ) on conflict on constraint provider_events_idempotency_unique do nothing
  returning * into provider_event;
  if provider_event.id is null then
    return jsonb_build_object(
      'resolved', true, 'duplicate', true, 'call_session_id', session.id,
      'role_lab_run_id', session.role_lab_run_id, 'conversation_id', session.conversation_id
    );
  end if;

  if record_worker_voice_event.event_type = 'end-of-call-report' then
    select * into phone_identity from public.contact_channel_identities candidate
    where candidate.organization_id = session.organization_id
      and candidate.location_id = session.location_id
      and candidate.channel = 'phone'
      and candidate.normalized_address = session.from_address
    for update;
    if phone_identity.id is null then
      select address.contact_id into existing_contact_id from public.contact_addresses address
      where address.organization_id = session.organization_id
        and address.location_id = session.location_id
        and address.address_type = 'phone'
        and address.normalized_address = session.from_address
      limit 1;
      if existing_contact_id is null then
        insert into public.contacts (organization_id, location_id, display_name)
        values (session.organization_id, session.location_id, session.from_address)
        returning id into existing_contact_id;
      end if;
      insert into public.contact_channel_identities (
        organization_id, location_id, contact_id, channel, normalized_address,
        display_address, is_primary, verified_at
      ) values (
        session.organization_id, session.location_id, existing_contact_id, 'phone',
        session.from_address, session.from_address, true, now()
      ) on conflict (organization_id, location_id, channel, normalized_address) do nothing
      returning * into phone_identity;
      if phone_identity.id is null then
        select * into phone_identity from public.contact_channel_identities candidate
        where candidate.organization_id = session.organization_id
          and candidate.location_id = session.location_id
          and candidate.channel = 'phone'
          and candidate.normalized_address = session.from_address;
      end if;
    end if;
    select * into contact from public.contacts where id = phone_identity.contact_id;

    select * into conversation from public.conversations candidate
    where candidate.contact_id = contact.id
      and candidate.communication_endpoint_id = endpoint.id
      and candidate.channel = 'phone' and candidate.closed_at is null
    order by candidate.last_activity_at desc limit 1 for update;
    if conversation.id is null then
      insert into public.conversations (
        organization_id, location_id, business_ai_profile_id, activated_service_id,
        contact_id, communication_endpoint_id, customer_name, customer_phone,
        channel, status, summary, first_message_at, last_activity_at, unread_count
      ) values (
        session.organization_id, session.location_id, session.business_ai_profile_id,
        endpoint.activated_service_id, contact.id, endpoint.id,
        coalesce(contact.display_name, session.from_address), session.from_address,
        'phone', 'needs_reply', coalesce(clean_summary, 'Voice intake captured'), now(), now(), 0
      ) on conflict (contact_id, communication_endpoint_id)
        where channel = 'phone' and closed_at is null and communication_endpoint_id is not null
        do nothing returning * into conversation;
      if conversation.id is null then
        select * into conversation from public.conversations candidate
        where candidate.contact_id = contact.id
          and candidate.communication_endpoint_id = endpoint.id
          and candidate.channel = 'phone' and candidate.closed_at is null
        for update;
      end if;
    end if;

    insert into public.messages (
      organization_id, location_id, conversation_id, contact_id,
      contact_channel_identity_id, communication_endpoint_id,
      business_ai_profile_id, profile_revision_id, provider_event_id,
      channel, direction, sender_type, actor_type, body, status, occurred_at, metadata
    ) values (
      session.organization_id, session.location_id, conversation.id, contact.id,
      phone_identity.id, endpoint.id, session.business_ai_profile_id,
      session.profile_revision_id, provider_event.id, 'phone', 'inbound', 'contact',
      'human_contact', coalesce(clean_transcript, clean_summary, 'Voice intake completed'),
      'received', now(), jsonb_build_object(
        'artifact_kind', 'call_transcript', 'includes_assistant', true,
        'provider_call_id', session.provider_call_id, 'role_id', session.role_id,
        'run_id', session.role_lab_run_id, 'correlation_id', session.correlation_id
      )
    ) returning * into transcript_message;
    insert into public.message_parts (
      organization_id, location_id, message_id, sequence_number, part_type, content
    ) values (
      session.organization_id, session.location_id, transcript_message.id, 1, 'text',
      coalesce(clean_transcript, clean_summary, 'Voice intake completed')
    );

    insert into public.call_intake_records (
      organization_id, location_id, call_session_id, role_lab_run_id,
      conversation_id, profile_revision_id, status, caller_name, callback_number,
      reason_for_call, service_requested, service_location, urgency, summary,
      transcript, structured_data
    ) values (
      session.organization_id, session.location_id, session.id, session.role_lab_run_id,
      conversation.id, session.profile_revision_id,
      case when clean_transcript is null then 'review_required' else 'captured' end,
      nullif(trim(coalesce(structured_data ->> 'caller_name', '')), ''),
      coalesce(nullif(trim(coalesce(structured_data ->> 'callback_number', '')), ''), session.from_address),
      nullif(trim(coalesce(structured_data ->> 'reason_for_call', '')), ''),
      nullif(trim(coalesce(structured_data ->> 'service_requested', '')), ''),
      nullif(trim(coalesce(structured_data ->> 'service_location', '')), ''),
      nullif(trim(coalesce(structured_data ->> 'urgency', '')), ''),
      clean_summary, coalesce(clean_transcript, clean_summary, 'Voice intake completed'),
      coalesce(structured_data, '{}'::jsonb)
    ) on conflict (call_session_id) do update set
      conversation_id = excluded.conversation_id,
      status = excluded.status,
      summary = excluded.summary,
      transcript = excluded.transcript,
      structured_data = excluded.structured_data,
      updated_at = now()
    returning * into intake;

    update public.conversations set
      customer_name = coalesce(contact.display_name, session.from_address),
      customer_phone = session.from_address, status = 'needs_reply',
      summary = coalesce(clean_summary, 'Voice intake captured'),
      first_message_at = coalesce(first_message_at, transcript_message.occurred_at),
      last_activity_at = transcript_message.occurred_at,
      unread_count = unread_count + 1
    where id = conversation.id;
    update public.call_sessions set
      contact_id = contact.id, conversation_id = conversation.id,
      transcript = clean_transcript, summary = clean_summary,
      intake_data = coalesce(structured_data, '{}'::jsonb),
      status = (case when record_worker_voice_event.failure_category is null then 'completed' else 'failed' end)::public.call_session_status,
      call_type = case when record_worker_voice_event.failure_category is null then 'message_taken'::public.call_session_type else call_type end,
      ended_at = now()
    where id = session.id;

    if session.role_lab_run_id is not null then
      update public.role_lab_runs set
        status = case when record_worker_voice_event.failure_category is null then 'passed' else 'failed' end,
        failure_category = record_worker_voice_event.failure_category,
        failure_summary = record_worker_voice_event.failure_summary,
        conversation_id = conversation.id, completed_at = now(),
        actual_result = actual_result || jsonb_build_object(
          'end_of_call_report_received', true,
          'call_session_id', session.id, 'conversation_id', conversation.id,
          'call_intake_record_id', intake.id,
          'transcript_persisted', clean_transcript is not null,
          'standard_boundary_preserved', session.role_id = 'standard.call_intake_specialist'
        )
      where id = session.role_lab_run_id;
      select coalesce(max(sequence_number), 0) + 1 into next_sequence
      from public.role_lab_events where run_id = session.role_lab_run_id;
      insert into public.role_lab_events (
        run_id, sequence_number, event_type, status, title, detail, evidence
      ) values (
        session.role_lab_run_id, next_sequence, 'provider.end_of_call_report',
        case when record_worker_voice_event.failure_category is null then 'passed' else 'failed' end,
        case when record_worker_voice_event.failure_category is null then 'Call intake evidence persisted' else 'Call ended with a classified failure' end,
        coalesce(failure_summary, 'Transcript, conversation, and intake evidence were linked to this run.'),
        jsonb_build_object(
          'call_session_id', session.id, 'conversation_id', conversation.id,
          'call_intake_record_id', intake.id, 'provider_event_id', provider_event.id
        )
      );
    end if;
  end if;

  if record_worker_voice_event.failure_category is not null then
    insert into public.reliability_events (
      organization_id, location_id, business_ai_profile_id, profile_revision_id,
      event_type, severity, status, summary, details, package_id, role_id,
      agent_id, runtime_component, model, prompt_version, run_id, correlation_id,
      owner_team, deployment_version, failure_category, customer_impact,
      recovery_status
    ) values (
      session.organization_id, session.location_id, session.business_ai_profile_id,
      session.profile_revision_id, 'worker.voice_call_failed', 'high', 'open',
      coalesce(failure_summary, 'Voice call failed'),
      jsonb_build_object('call_session_id', session.id, 'provider_event_id', provider_event.id),
      session.package_id, session.role_id, session.agent_id, session.runtime_component,
      session.model, session.prompt_version, session.role_lab_run_id,
      session.correlation_id, session.owner_team, session.deployment_version,
      failure_category, 'Caller intake may be incomplete', 'retry_available'
    );
  end if;
  update public.provider_events set status = 'processed', processed_at = now()
  where id = provider_event.id;
  return jsonb_build_object(
    'resolved', true, 'duplicate', false, 'call_session_id', session.id,
    'role_lab_run_id', session.role_lab_run_id,
    'conversation_id', conversation.id, 'call_intake_record_id', intake.id
  );
end;
$$;

revoke all on function public.record_worker_voice_event(text, text, text, text, text, text, jsonb, text, text, jsonb, text, text)
  from public, anon, authenticated;
grant execute on function public.record_worker_voice_event(text, text, text, text, text, text, jsonb, text, text, jsonb, text, text)
  to service_role;
