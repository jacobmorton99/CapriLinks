-- Resolve plans and entitlements at the location boundary. A subscription is
-- eligible only when its stored scope agrees with its catalog plan and that
-- explicit scope covers the requested location. Ambiguous or legacy rows fail
-- closed instead of falling back to another location in the organization.

alter table public.communication_endpoints
  add constraint communication_endpoints_active_phone_account_check check (
    channel <> 'phone' or status <> 'active' or nullif(trim(provider_account_reference), '') is not null
  );

-- A provider account/number can route to only one active phone endpoint. If
-- hosted data violates this invariant the migration must stop for explicit
-- reconciliation instead of choosing a tenant arbitrarily.
create unique index communication_endpoints_phone_route_unique_idx
on public.communication_endpoints(provider_key, provider_account_reference, normalized_address)
where channel = 'phone' and status = 'active';

create or replace function public.resolve_location_subscription(
  target_organization_id uuid,
  target_location_id uuid,
  required_entitlement public.activated_service_type default null
)
returns table (
  subscription_id uuid,
  plan_code text,
  status public.subscription_status,
  scope public.subscription_scope
)
language sql
stable
security definer
set search_path = public
as $$
  with candidates as (
    select
      subscription.id as subscription_id,
      subscription.plan_code,
      subscription.status,
      subscription.scope,
      case
        -- With no requested entitlement (workspace display), every applicable
        -- package must agree; multiple packages intentionally resolve to none.
        when required_entitlement is null then 0
        when subscription.scope = 'location' and billing_plan.package = required_entitlement then 0
        when subscription.scope = 'location' then 1
        when billing_plan.package = required_entitlement then 2
        else 3
      end as priority
    from public.locations location
    join public.subscriptions subscription
      on subscription.organization_id = location.organization_id
    join public.billing_plans billing_plan
      on billing_plan.id = subscription.billing_plan_id
     and billing_plan.plan_code = subscription.plan_code
     and billing_plan.scope = subscription.scope
    where location.id = target_location_id
      and location.organization_id = target_organization_id
      and (
        auth.role() = 'service_role'
        or public.is_platform_operator()
        or public.can_access_location(target_location_id)
      )
      and subscription.status in ('trialing', 'active', 'past_due')
      and (
        subscription.status <> 'past_due'
        or subscription.grace_period_ends_at > now()
      )
      -- The legacy Pro+ catalog row is organization-scoped even though the
      -- commercial activation unit is one location. Until that data model is
      -- reconciled, it is not runtime authority for any location or layer.
      and not (
        subscription.scope = 'organization'
        and billing_plan.package = 'ai_business_operations'
      )
      and (
        (subscription.scope = 'location' and subscription.location_id = target_location_id)
        or
        (subscription.scope = 'organization' and subscription.location_id is null)
      )
      and (
        required_entitlement is null
        or coalesce(subscription.entitlements -> required_entitlement::text, 'false'::jsonb) = 'true'::jsonb
      )
  ),
  best_priority as (
    select min(priority) as priority from candidates
  ),
  best_candidates as (
    select candidate.*
    from candidates candidate
    join best_priority best on best.priority = candidate.priority
  )
  select candidate.subscription_id, candidate.plan_code, candidate.status, candidate.scope
  from best_candidates candidate
  where (select count(*) from best_candidates) = 1;
$$;

revoke all on function public.resolve_location_subscription(uuid, uuid, public.activated_service_type)
  from public, anon, authenticated;
grant execute on function public.resolve_location_subscription(uuid, uuid, public.activated_service_type)
  to authenticated, service_role;

-- Setup needs the purchased package identity before runtime activation, but it
-- must not turn pending payment/activation into a service entitlement. Prefer
-- one unambiguous pending-activation package (the setup target), then the
-- current service-eligible package, and fail closed on ties.
create or replace function public.resolve_location_package_identity(
  target_organization_id uuid,
  target_location_id uuid
)
returns table (
  subscription_id uuid,
  plan_code text,
  status public.subscription_status,
  scope public.subscription_scope
)
language sql
stable
security definer
set search_path = public
as $$
  with candidates as (
    select
      subscription.id as subscription_id,
      subscription.plan_code,
      subscription.status,
      subscription.scope,
      case subscription.status
        when 'pending_activation' then 0
        when 'active' then case billing_plan.package
          when 'ai_business_operations' then 1
          when 'ai_front_desk' then 2
          else 3
        end
        when 'trialing' then case billing_plan.package
          when 'ai_business_operations' then 1
          when 'ai_front_desk' then 2
          else 3
        end
        when 'past_due' then case billing_plan.package
          when 'ai_business_operations' then 1
          when 'ai_front_desk' then 2
          else 3
        end
        when 'pending_payment' then 4
        when 'paused' then case billing_plan.package
          when 'ai_business_operations' then 5
          when 'ai_front_desk' then 6
          else 7
        end
        else 8
      end as priority
    from public.locations location
    join public.subscriptions subscription
      on subscription.organization_id = location.organization_id
    join public.billing_plans billing_plan
      on billing_plan.id = subscription.billing_plan_id
     and billing_plan.plan_code = subscription.plan_code
     and billing_plan.scope = subscription.scope
    where location.id = target_location_id
      and location.organization_id = target_organization_id
      and (
        auth.role() = 'service_role'
        or public.is_platform_operator()
        or public.can_access_location(target_location_id)
      )
      and subscription.status in (
        'pending_payment', 'pending_activation', 'trialing',
        'active', 'past_due', 'paused'
      )
      and (
        subscription.status <> 'past_due'
        or subscription.grace_period_ends_at > now()
      )
      -- Do not turn the unresolved organization-scoped Pro+ legacy row into
      -- package identity for every location. Pro+ stays contact-gated until a
      -- reviewed per-location commitment exists.
      and not (
        subscription.scope = 'organization'
        and billing_plan.package = 'ai_business_operations'
      )
      and (
        (subscription.scope = 'location' and subscription.location_id = target_location_id)
        or
        (subscription.scope = 'organization' and subscription.location_id is null)
      )
  ),
  best_priority as (
    select min(priority) as priority from candidates
  ),
  best_candidates as (
    select candidate.*
    from candidates candidate
    join best_priority best on best.priority = candidate.priority
  )
  select candidate.subscription_id, candidate.plan_code, candidate.status, candidate.scope
  from best_candidates candidate
  where (select count(*) from best_candidates) = 1;
$$;

revoke all on function public.resolve_location_package_identity(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.resolve_location_package_identity(uuid, uuid)
  to authenticated, service_role;

-- Communication access must be backed by the exact subscription selected for
-- this location, not merely any subscription in the same organization.
create or replace function public.has_active_communication_entitlement(target_location_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.locations location
    join public.resolve_location_subscription(
      location.organization_id,
      location.id,
      'communication_hub'
    ) resolution on true
    join public.activated_services service
      on service.organization_id = location.organization_id
     and service.location_id = location.id
     and service.subscription_id = resolution.subscription_id
     and service.service_type = 'communication_hub'
     and service.status = 'active'
    where location.id = target_location_id
      and resolution.status in ('trialing', 'active', 'past_due')
  );
$$;

create or replace function public.check_entitlement(
  p_org_id uuid,
  p_package public.activated_service_type,
  p_location_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p_location_id is null then false
    else exists (
      select 1
      from public.resolve_location_subscription(p_org_id, p_location_id, p_package) resolution
      join public.activated_services service
        on service.organization_id = p_org_id
       and service.location_id = p_location_id
       and service.subscription_id = resolution.subscription_id
       and service.service_type = p_package
       and service.status = 'active'
    )
  end;
$$;

revoke all on function public.has_active_communication_entitlement(uuid) from public, anon;
grant execute on function public.has_active_communication_entitlement(uuid) to authenticated, service_role;
revoke all on function public.check_entitlement(uuid, public.activated_service_type, uuid) from public, anon;
grant execute on function public.check_entitlement(uuid, public.activated_service_type, uuid) to authenticated, service_role;

-- Activation resolves each package independently. This preserves additive
-- Standard + Pro packages while ensuring every activated service is bound to
-- the one subscription that safely resolved for this location and package.
create or replace function public.activate_business_ai_profile(profile_id uuid)
returns public.managed_activations
language plpgsql
security definer
set search_path = public
as $$
declare
  activation public.managed_activations;
  entitlement_type public.activated_service_type;
  target_subscription_id uuid;
  target_subscription_status public.subscription_status;
  provisioned_service_count integer := 0;
begin
  if not public.is_platform_operator() then
    raise exception 'Platform operations access required';
  end if;

  select * into activation
  from public.managed_activations
  where business_ai_profile_id = profile_id
  for update;

  if activation.id is null then raise exception 'Activation record not found'; end if;
  if activation.status <> 'activation_pending' then raise exception 'Profile is not pending activation'; end if;
  if not exists (
    select 1
    from public.business_ai_profile_revisions
    where id = activation.profile_revision_id and status = 'approved'
  ) then
    raise exception 'Activation target must be approved';
  end if;

  update public.business_ai_profile_revisions
  set status = 'superseded'
  where business_ai_profile_id = profile_id
    and status = 'approved'
    and id <> activation.profile_revision_id;

  update public.managed_activations
  set active_profile_revision_id = profile_revision_id,
      status = 'live',
      go_live_at = now(),
      updated_at = now()
  where id = activation.id
  returning * into activation;

  foreach entitlement_type in array enum_range(null::public.activated_service_type)
  loop
    select resolution.subscription_id, resolution.status
    into target_subscription_id, target_subscription_status
    from public.resolve_location_subscription(
      activation.organization_id,
      activation.location_id,
      entitlement_type
    ) resolution;

    continue when target_subscription_id is null;
    continue when target_subscription_status not in ('trialing', 'active', 'past_due');

    insert into public.activated_services (
      organization_id,
      location_id,
      business_ai_profile_id,
      profile_revision_id,
      subscription_id,
      service_type,
      status,
      activated_at,
      settings
    )
    values (
      activation.organization_id,
      activation.location_id,
      activation.business_ai_profile_id,
      activation.active_profile_revision_id,
      target_subscription_id,
      entitlement_type,
      'active',
      now(),
      '{}'::jsonb
    )
    on conflict (location_id, service_type) do update
      set profile_revision_id = excluded.profile_revision_id,
          subscription_id = excluded.subscription_id,
          status = 'active',
          activated_at = coalesce(public.activated_services.activated_at, now()),
          updated_at = now();

    provisioned_service_count := provisioned_service_count + 1;
  end loop;

  if provisioned_service_count = 0 then
    raise exception 'No unambiguous service-eligible subscription found for location';
  end if;

  update public.business_ai_profiles
  set current_revision_id = activation.active_profile_revision_id,
      status = 'active'
  where id = activation.business_ai_profile_id;

  insert into public.audit_logs (
    organization_id,
    location_id,
    actor_user_id,
    action,
    entity_type,
    entity_id
  )
  values (
    activation.organization_id,
    activation.location_id,
    auth.uid(),
    'profile.activated',
    'business_ai_profile',
    activation.business_ai_profile_id
  );

  return activation;
end;
$$;

-- Voice is a Pro entitlement. Standard's Communication Hub can satisfy the
-- base communications check but can never satisfy this AI Front Desk lookup.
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
  endpoint_ids uuid[];
  provider_event public.provider_events;
  session public.call_sessions;
  runtime_profile_id uuid;
  runtime_revision_id uuid;
  target_subscription record;
  target_subscription_entitlements jsonb;
  normalized_from text := trim(from_address);
  normalized_to text := trim(to_address);
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required'; end if;
  if normalized_from = '' or normalized_to = '' then raise exception 'Call addresses are required'; end if;

  select array_agg(candidate.id order by candidate.id) into endpoint_ids
  from public.communication_endpoints candidate
  where candidate.channel = 'phone'
    and candidate.normalized_address = normalized_to
    and candidate.provider_key = resolve_voice_assistant_request.provider_key
    and candidate.status = 'active'
    and candidate.provider_account_reference = resolve_voice_assistant_request.provider_account_reference;

  if coalesce(cardinality(endpoint_ids), 0) = 0 then
    return jsonb_build_object('resolved', false, 'reason', 'endpoint_not_found');
  end if;
  if cardinality(endpoint_ids) <> 1 then
    return jsonb_build_object('resolved', false, 'reason', 'ambiguous_phone_route');
  end if;

  select * into endpoint
  from public.communication_endpoints candidate
  where candidate.id = endpoint_ids[1]
    and candidate.channel = 'phone'
    and candidate.status = 'active'
  for update;
  if endpoint.id is null then
    return jsonb_build_object('resolved', false, 'reason', 'endpoint_not_found');
  end if;

  -- A live endpoint alone is not proof that the customer's conditional route
  -- is still verified. Endpoint identity/status changes clear the evidence;
  -- voice must stay fail-closed until the exact destination is configured and
  -- every required scenario is freshly satisfied again.
  if not exists (
    select 1
    from public.phone_routing_setups setup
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
          select 1
          from public.phone_routing_verifications verification
          where verification.phone_routing_setup_id = setup.id
            and verification.scenario = required.scenario
            and (
              (
                verification.status = 'passed'
                and verification.evidence <> '{}'::jsonb
              )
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
      'resolved', false,
      'reason', 'routing_not_verified',
      'organization_id', endpoint.organization_id,
      'location_id', endpoint.location_id
    );
  end if;

  select * into target_subscription
  from public.resolve_location_subscription(
    endpoint.organization_id,
    endpoint.location_id,
    'ai_front_desk'
  );

  if target_subscription.subscription_id is null
    or target_subscription.status not in ('trialing', 'active', 'past_due')
    or not public.has_active_communication_entitlement(endpoint.location_id)
    or not public.check_entitlement(endpoint.organization_id, 'ai_front_desk', endpoint.location_id)
  then
    return jsonb_build_object(
      'resolved', false,
      'reason', 'not_entitled',
      'organization_id', endpoint.organization_id,
      'location_id', endpoint.location_id
    );
  end if;

  select subscription.entitlements into target_subscription_entitlements
  from public.subscriptions subscription
  where subscription.id = target_subscription.subscription_id
    and subscription.organization_id = endpoint.organization_id;

  insert into public.provider_events (
    organization_id,
    location_id,
    communication_endpoint_id,
    provider_key,
    provider_account_reference,
    external_event_id,
    event_category,
    event_type,
    payload_digest,
    payload
  )
  values (
    endpoint.organization_id,
    endpoint.location_id,
    endpoint.id,
    resolve_voice_assistant_request.provider_key,
    resolve_voice_assistant_request.provider_account_reference,
    resolve_voice_assistant_request.external_event_id,
    'inbound',
    'call.assistant_request',
    resolve_voice_assistant_request.payload_digest,
    coalesce(sanitized_payload, '{}'::jsonb)
  )
  on conflict on constraint provider_events_idempotency_unique do nothing
  returning * into provider_event;

  if provider_event.id is null then
    select * into session
    from public.call_sessions candidate
    where candidate.provider_key = resolve_voice_assistant_request.provider_key
      and candidate.provider_call_id = resolve_voice_assistant_request.provider_call_id
      and candidate.organization_id = endpoint.organization_id
      and candidate.location_id = endpoint.location_id;

    if session.id is null then
      return jsonb_build_object('resolved', false, 'reason', 'call_session_conflict');
    end if;

    return jsonb_build_object(
      'resolved', true,
      'duplicate', true,
      'call_session_id', session.id,
      'organization_id', endpoint.organization_id,
      'location_id', endpoint.location_id,
      'business_ai_profile_id', session.business_ai_profile_id,
      'approved_revision_id', session.profile_revision_id,
      'subscription_plan_code', target_subscription.plan_code,
      'subscription_status', target_subscription.status,
      'subscription_entitlements', coalesce(target_subscription_entitlements, '{}'::jsonb)
    );
  end if;

  -- Approval is preparation-only. Resolve the exact live activation/service
  -- revision so approving revision B cannot replace live revision A before the
  -- final activation transaction advances all runtime pointers.
  select profile.id, revision.id
  into runtime_profile_id, runtime_revision_id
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
   and service.service_type = 'ai_front_desk'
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
      'resolved', false,
      'reason', 'runtime_revision_not_active',
      'organization_id', endpoint.organization_id,
      'location_id', endpoint.location_id
    );
  end if;

  insert into public.call_sessions (
    organization_id,
    location_id,
    business_ai_profile_id,
    profile_revision_id,
    communication_endpoint_id,
    provider_key,
    provider_call_id,
    from_address,
    to_address,
    status
  )
  values (
    endpoint.organization_id,
    endpoint.location_id,
    runtime_profile_id,
    runtime_revision_id,
    endpoint.id,
    resolve_voice_assistant_request.provider_key,
    resolve_voice_assistant_request.provider_call_id,
    normalized_from,
    normalized_to,
    'ringing'
  )
  on conflict on constraint call_sessions_provider_call_unique do nothing
  returning * into session;

  if session.id is null then
    select * into session
    from public.call_sessions candidate
    where candidate.provider_key = resolve_voice_assistant_request.provider_key
      and candidate.provider_call_id = resolve_voice_assistant_request.provider_call_id
      and candidate.organization_id = endpoint.organization_id
      and candidate.location_id = endpoint.location_id;
  end if;

  if session.id is null then
    return jsonb_build_object('resolved', false, 'reason', 'call_session_conflict');
  end if;

  return jsonb_build_object(
    'resolved', true,
    'duplicate', false,
    'call_session_id', session.id,
    'organization_id', endpoint.organization_id,
    'location_id', endpoint.location_id,
    'business_ai_profile_id', session.business_ai_profile_id,
    'approved_revision_id', runtime_revision_id,
    'subscription_plan_code', target_subscription.plan_code,
    'subscription_status', target_subscription.status,
    'subscription_entitlements', coalesce(target_subscription_entitlements, '{}'::jsonb)
  );
end;
$$;

revoke all on function public.resolve_voice_assistant_request(text, text, text, text, text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.resolve_voice_assistant_request(text, text, text, text, text, text, text, jsonb)
  to service_role;
