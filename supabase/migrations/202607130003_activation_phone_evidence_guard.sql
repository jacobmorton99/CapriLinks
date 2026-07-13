-- Activation must be backed by phone-routing evidence, not endpoint status,
-- customer self-attestation, or the existence of an arbitrary conversation.
-- Outbound SMS/A2P is intentionally absent from this gate.

create or replace function public.activate_business_ai_profile(profile_id uuid)
returns public.managed_activations
language plpgsql
security definer
set search_path = public
as $$
declare
  activation public.managed_activations;
  phone_setup public.phone_routing_setups;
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

  select * into phone_setup
  from public.phone_routing_setups setup
  where setup.organization_id = activation.organization_id
    and setup.location_id = activation.location_id
  for update;

  if phone_setup.id is null or phone_setup.status <> 'verified' then
    raise exception 'Verified phone routing is required before activation';
  end if;

  if phone_setup.destination_endpoint_id is null
     or phone_setup.forwarding_method = 'unknown'
     or nullif(trim(coalesce(phone_setup.instruction_version, '')), '') is null
     or phone_setup.instruction_snapshot = '{}'::jsonb
     or nullif(trim(coalesce(phone_setup.rollback_instructions, '')), '') is null
     or not exists (
       select 1
       from public.communication_endpoints endpoint
       where endpoint.id = phone_setup.destination_endpoint_id
         and endpoint.organization_id = activation.organization_id
         and endpoint.location_id = activation.location_id
         and endpoint.channel = 'phone'
         and endpoint.status = 'active'
     ) then
    raise exception 'Complete, active phone routing configuration is required before activation';
  end if;

  if exists (
    select required.scenario
    from unnest(array[
      'no_answer', 'caller_id', 'voicemail_conflict',
      'team_notification', 'lead_creation', 'rollback'
    ]) as required(scenario)
    where not exists (
      select 1
      from public.phone_routing_verifications verification
      where verification.phone_routing_setup_id = phone_setup.id
        and verification.organization_id = activation.organization_id
        and verification.location_id = activation.location_id
        and verification.scenario = required.scenario
        and (
          (verification.status = 'passed' and verification.evidence <> '{}'::jsonb)
          or (
            required.scenario not in (
              'no_answer', 'caller_id', 'team_notification',
              'lead_creation', 'rollback'
            )
            and verification.status = 'not_applicable'
            and nullif(trim(coalesce(verification.notes, '')), '') is not null
          )
        )
    )
  ) then
    raise exception 'Required phone routing verification evidence is incomplete';
  end if;

  if exists (
    select 1
    from public.phone_routing_verifications verification
    where verification.phone_routing_setup_id = phone_setup.id
      and verification.status = 'failed'
  ) then
    raise exception 'Failed phone routing verification must be resolved before activation';
  end if;

  -- Resolve at least one exact subscription before changing any live state.
  if not exists (
    select 1
    from unnest(enum_range(null::public.activated_service_type)) entitlement(service_type)
    join lateral public.resolve_location_subscription(
      activation.organization_id,
      activation.location_id,
      entitlement.service_type
    ) resolution on true
    where resolution.status in ('trialing', 'active', 'past_due')
  ) then
    raise exception 'No unambiguous service-eligible subscription found for location';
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
    target_subscription_id := null;
    target_subscription_status := null;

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
    entity_id,
    metadata
  )
  values (
    activation.organization_id,
    activation.location_id,
    auth.uid(),
    'profile.activated',
    'business_ai_profile',
    activation.business_ai_profile_id,
    jsonb_build_object(
      'phone_routing_setup_id', phone_setup.id,
      'phone_instruction_version', phone_setup.instruction_version,
      'phone_routing_verified_at', phone_setup.updated_at,
      'a2p_required_for_voice_activation', false
    )
  );

  return activation;
end;
$$;
