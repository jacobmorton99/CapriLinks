-- Bind activation setup to one exact package subscription before provider
-- provisioning. Setup rows are deliberately non-runtime (`status = 'setup'`);
-- the runtime entitlement helpers continue to require both a service-eligible
-- subscription and an `active` activated_services row.

alter table public.managed_activations
  add column if not exists target_subscription_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'managed_activations_target_subscription_id_fkey'
      and conrelid = 'public.managed_activations'::regclass
  ) then
    alter table public.managed_activations
      add constraint managed_activations_target_subscription_id_fkey
      foreign key (target_subscription_id)
      references public.subscriptions(id)
      on delete restrict;
  end if;
end
$$;

create index if not exists managed_activations_target_subscription_idx
on public.managed_activations(target_subscription_id)
where target_subscription_id is not null;

create or replace function public.prepare_business_ai_profile_activation(profile_id uuid)
returns public.managed_activations
language plpgsql
security definer
set search_path = public
as $$
declare
  activation public.managed_activations;
  target_identity record;
  target_subscription public.subscriptions;
  target_plan public.billing_plans;
  entitlement_type public.activated_service_type;
  prepared_service_count integer := 0;
begin
  if auth.role() <> 'service_role' and not public.is_platform_operator() then
    raise exception 'Platform operations access required';
  end if;

  select * into activation
  from public.managed_activations candidate
  where candidate.business_ai_profile_id = profile_id
  for update;

  if activation.id is null then
    raise exception 'Activation record not found';
  end if;
  if activation.status <> 'activation_pending' then
    raise exception 'Profile is not pending activation';
  end if;
  if not exists (
    select 1
    from public.business_ai_profile_revisions revision
    where revision.id = activation.profile_revision_id
      and revision.business_ai_profile_id = activation.business_ai_profile_id
      and revision.organization_id = activation.organization_id
      and revision.location_id = activation.location_id
      and revision.status = 'approved'
  ) then
    raise exception 'Activation target must be the approved location revision';
  end if;

  -- The canonical package-identity resolver prefers one pending_activation
  -- purchase over an older active package and fails closed on a tie. It also
  -- validates the billing catalog, explicit scope, and legacy Pro+ boundary.
  select * into target_identity
  from public.resolve_location_package_identity(
    activation.organization_id,
    activation.location_id
  );

  if target_identity.subscription_id is null then
    raise exception 'No unambiguous activation package found for location';
  end if;
  if target_identity.status not in ('pending_activation', 'trialing', 'active', 'past_due') then
    raise exception 'Activation package is not paid or service-eligible';
  end if;

  select * into target_subscription
  from public.subscriptions subscription
  where subscription.id = target_identity.subscription_id
    and subscription.organization_id = activation.organization_id
  for update;

  if target_subscription.id is null then
    raise exception 'Activation package no longer matches the activation tenant';
  end if;
  if target_subscription.status = 'past_due' and (
    target_subscription.grace_period_ends_at is null
    or target_subscription.grace_period_ends_at <= now()
  ) then
    raise exception 'Activation package billing grace period has expired';
  end if;

  select * into target_plan
  from public.billing_plans plan
  where plan.id = target_subscription.billing_plan_id;

  if target_plan.id is null
     or target_plan.plan_code <> target_subscription.plan_code
     or target_plan.scope <> target_subscription.scope
     or (
       target_subscription.scope = 'location'
       and target_subscription.location_id is distinct from activation.location_id
     )
     or (
       target_subscription.scope = 'organization'
       and target_subscription.location_id is not null
     )
     or (
       target_subscription.scope = 'organization'
       and target_plan.package = 'ai_business_operations'
     ) then
    raise exception 'Activation package no longer matches the location catalog';
  end if;

  if coalesce(
       target_subscription.entitlements -> target_plan.package::text,
       'false'::jsonb
     ) <> 'true'::jsonb
     or (
       coalesce(target_subscription.entitlements -> 'ai_front_desk', 'false'::jsonb) = 'true'::jsonb
       and coalesce(target_subscription.entitlements -> 'communication_hub', 'false'::jsonb) <> 'true'::jsonb
     )
     or (
       coalesce(target_subscription.entitlements -> 'ai_business_operations', 'false'::jsonb) = 'true'::jsonb
       and (
         coalesce(target_subscription.entitlements -> 'communication_hub', 'false'::jsonb) <> 'true'::jsonb
         or coalesce(target_subscription.entitlements -> 'ai_front_desk', 'false'::jsonb) <> 'true'::jsonb
       )
     ) then
    raise exception 'Activation package entitlements are not cumulative';
  end if;

  update public.managed_activations
  set target_subscription_id = target_subscription.id,
      updated_at = now()
  where id = activation.id
  returning * into activation;

  foreach entitlement_type in array enum_range(null::public.activated_service_type)
  loop
    continue when coalesce(
      target_subscription.entitlements -> entitlement_type::text,
      'false'::jsonb
    ) <> 'true'::jsonb;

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
      activation.profile_revision_id,
      target_subscription.id,
      entitlement_type,
      'setup',
      null,
      jsonb_build_object(
        'activation_target_subscription_id', target_subscription.id,
        'activation_target_profile_revision_id', activation.profile_revision_id
      )
    )
    on conflict (location_id, service_type) do update
      set business_ai_profile_id = case
            when public.activated_services.status = 'setup'
              then excluded.business_ai_profile_id
            else public.activated_services.business_ai_profile_id
          end,
          profile_revision_id = case
            when public.activated_services.status = 'setup'
              then excluded.profile_revision_id
            else public.activated_services.profile_revision_id
          end,
          subscription_id = case
            when public.activated_services.status = 'setup'
              then excluded.subscription_id
            else public.activated_services.subscription_id
          end,
          status = public.activated_services.status,
          activated_at = case
            when public.activated_services.status = 'setup' then null
            else public.activated_services.activated_at
          end,
          paused_at = case
            when public.activated_services.status = 'setup' then null
            else public.activated_services.paused_at
          end,
          settings = coalesce(public.activated_services.settings, '{}'::jsonb)
            || jsonb_build_object(
              'activation_target_subscription_id', target_subscription.id,
              'activation_target_profile_revision_id', activation.profile_revision_id
            ),
          updated_at = now();

    prepared_service_count := prepared_service_count + 1;
  end loop;

  if prepared_service_count = 0 then
    raise exception 'Activation package has no supported service entitlements';
  end if;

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
    'profile.activation_setup_bound',
    'managed_activation',
    activation.id,
    jsonb_build_object(
      'target_subscription_id', target_subscription.id,
      'profile_revision_id', activation.profile_revision_id,
      'subscription_status', target_subscription.status
    )
  );

  return activation;
end;
$$;

-- Keep an already-active service bound to the canonical subscription for its
-- layer when billing eligibility changes. This matters for additive upgrades:
-- while Standard and Pro are both active, Communication Hub intentionally
-- resolves to Standard; if Standard is later cancelled or otherwise becomes
-- ineligible, the same active layer must move to Pro's cumulative entitlement
-- instead of losing access through a stale foreign key.
--
-- Only active runtime rows are reconciled. Setup rows remain attached to the
-- reviewed activation target, and paused/cancelled rows are never reactivated
-- or repointed by a billing transition. An absent or ambiguous canonical
-- subscription leaves the old binding in place so the entitlement joins fail
-- closed.
create or replace function public.reconcile_active_service_subscription_bindings()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  active_service record;
  canonical_subscription_id uuid;
begin
  if new.scope <> 'location' or new.location_id is null then
    return new;
  end if;

  for active_service in
    select service.id, service.service_type, service.subscription_id
    from public.activated_services service
    where service.organization_id = new.organization_id
      and service.location_id = new.location_id
      and service.status = 'active'
    order by service.service_type
    for update
  loop
    canonical_subscription_id := null;

    select resolution.subscription_id
    into canonical_subscription_id
    from public.resolve_location_subscription(
      new.organization_id,
      new.location_id,
      active_service.service_type
    ) resolution;

    if canonical_subscription_id is not null
       and canonical_subscription_id is distinct from active_service.subscription_id then
      update public.activated_services service
      set subscription_id = canonical_subscription_id,
          updated_at = now()
      where service.id = active_service.id;
    end if;
  end loop;

  return new;
end;
$$;

revoke all on function public.reconcile_active_service_subscription_bindings()
  from public, anon, authenticated, service_role;

drop trigger if exists subscriptions_reconcile_active_service_bindings
  on public.subscriptions;

create trigger subscriptions_reconcile_active_service_bindings
after insert or update of
  status,
  grace_period_ends_at,
  entitlements,
  billing_plan_id,
  plan_code
on public.subscriptions
for each row
execute function public.reconcile_active_service_subscription_bindings();

revoke all on function public.prepare_business_ai_profile_activation(uuid)
  from public, anon;
grant execute on function public.prepare_business_ai_profile_activation(uuid)
  to authenticated, service_role;

-- Approval creates the activation record and immediately prepares provider
-- setup. If package selection is missing or ambiguous, approval rolls back
-- rather than leaving an activation that cannot acquire an endpoint.
create or replace function public.approve_business_ai_profile_revision(revision_id uuid)
returns public.business_ai_profile_revisions
language plpgsql
security definer
set search_path = public
as $$
declare
  approved_revision public.business_ai_profile_revisions;
  score integer;
begin
  if not public.is_platform_operator() then raise exception 'Platform operations access required'; end if;
  select * into approved_revision from public.business_ai_profile_revisions where id = revision_id for update;
  if approved_revision.id is null then raise exception 'Profile revision not found'; end if;
  if approved_revision.status <> 'in_review' then raise exception 'Only submitted revisions can be approved'; end if;
  update public.business_ai_profile_revisions set status = 'superseded'
  where business_ai_profile_id = approved_revision.business_ai_profile_id and status = 'approved'
    and id <> (select current_revision_id from public.business_ai_profiles where id = approved_revision.business_ai_profile_id);
  update public.business_ai_profile_revisions
  set status = 'approved', approved_by = auth.uid(), approved_at = now(), reviewed_by = auth.uid(), reviewed_at = now(), rejection_reason = null
  where id = revision_id returning * into approved_revision;
  score := public.calculate_profile_completeness(approved_revision);
  update public.business_ai_profiles
  set approved_revision_id = approved_revision.id, working_revision_id = approved_revision.id,
      status = 'activation_pending', profile_strength = score, profile_health = public.profile_health_for_score(score)
  where id = approved_revision.business_ai_profile_id;
  insert into public.managed_activations (organization_id, location_id, business_ai_profile_id, profile_revision_id, status, owner_user_id, profile_health_score)
  values (approved_revision.organization_id, approved_revision.location_id, approved_revision.business_ai_profile_id, approved_revision.id, 'activation_pending', auth.uid(), score)
  on conflict (business_ai_profile_id) do update
    set profile_revision_id = excluded.profile_revision_id,
        target_subscription_id = null,
        status = 'activation_pending',
        owner_user_id = excluded.owner_user_id,
        profile_health_score = excluded.profile_health_score,
        updated_at = now();

  perform public.prepare_business_ai_profile_activation(approved_revision.business_ai_profile_id);

  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id)
  values (approved_revision.organization_id, approved_revision.location_id, auth.uid(), 'profile_revision.approved', 'business_ai_profile_revision', approved_revision.id);
  begin
    perform public.sync_ai_knowledge_sources(approved_revision.organization_id, approved_revision.location_id);
  exception when others then
    -- Knowledge sync is a derived, recoverable cache. It can always be
    -- regenerated manually later; it must never roll back an approval.
    null;
  end;
  return approved_revision;
end;
$$;

-- Backfill safely resolvable activation-pending records. Rows with missing,
-- unpaid, or ambiguous package identity remain null and therefore fail closed
-- in both the admin readiness UI and final activation.
do $$
declare
  pending_activation record;
  previous_claim_role text := current_setting('request.jwt.claim.role', true);
begin
  perform set_config('request.jwt.claim.role', 'service_role', true);
  for pending_activation in
    select business_ai_profile_id
    from public.managed_activations
    where status = 'activation_pending'
      and target_subscription_id is null
  loop
    begin
      perform public.prepare_business_ai_profile_activation(pending_activation.business_ai_profile_id);
    exception when others then
      raise warning 'Activation setup backfill skipped for profile %: %',
        pending_activation.business_ai_profile_id, sqlerrm;
    end;
  end loop;
  perform set_config('request.jwt.claim.role', coalesce(previous_claim_role, ''), true);
end
$$;

-- Final activation consumes only the subscription bound during setup. An old
-- active Standard subscription cannot replace a paid Pro setup target, and a
-- still-pending target cannot become runtime authority.
create or replace function public.activate_business_ai_profile(profile_id uuid)
returns public.managed_activations
language plpgsql
security definer
set search_path = public
as $$
declare
  activation public.managed_activations;
  phone_setup public.phone_routing_setups;
  target_revision public.business_ai_profile_revisions;
  target_subscription public.subscriptions;
  target_plan public.billing_plans;
  target_package_resolution record;
  resolved_service_subscription record;
  entitlement_type public.activated_service_type;
  provisioned_service_count integer := 0;
  active_target_service_count integer := 0;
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
  select * into target_revision
  from public.business_ai_profile_revisions revision
  where revision.id = activation.profile_revision_id
    and revision.business_ai_profile_id = activation.business_ai_profile_id
    and revision.organization_id = activation.organization_id
    and revision.location_id = activation.location_id
    and revision.status = 'approved';

  if target_revision.id is null or target_revision.approved_at is null then
    raise exception 'Activation target must be the approved location revision';
  end if;

  if activation.target_subscription_id is null then
    raise exception 'Activation setup is not bound to a package subscription';
  end if;

  select * into target_subscription
  from public.subscriptions subscription
  where subscription.id = activation.target_subscription_id
  for update;

  if target_subscription.id is null
     or target_subscription.organization_id <> activation.organization_id
     or target_subscription.status not in ('trialing', 'active', 'past_due')
     or (
       target_subscription.status = 'past_due'
       and (
         target_subscription.grace_period_ends_at is null
         or target_subscription.grace_period_ends_at <= now()
       )
     ) then
    raise exception 'Bound activation package is not service-eligible';
  end if;

  select * into target_plan
  from public.billing_plans plan
  where plan.id = target_subscription.billing_plan_id;

  if target_plan.id is null
     or target_plan.plan_code <> target_subscription.plan_code
     or target_plan.scope <> target_subscription.scope
     or (
       target_subscription.scope = 'location'
       and target_subscription.location_id is distinct from activation.location_id
     )
     or (
       target_subscription.scope = 'organization'
       and target_subscription.location_id is not null
     )
     or (
       target_subscription.scope = 'organization'
       and target_plan.package = 'ai_business_operations'
     ) then
    raise exception 'Bound activation package no longer matches the location catalog';
  end if;

  if coalesce(
       target_subscription.entitlements -> target_plan.package::text,
       'false'::jsonb
     ) <> 'true'::jsonb
     or (
       coalesce(target_subscription.entitlements -> 'ai_front_desk', 'false'::jsonb) = 'true'::jsonb
       and coalesce(target_subscription.entitlements -> 'communication_hub', 'false'::jsonb) <> 'true'::jsonb
     )
     or (
       coalesce(target_subscription.entitlements -> 'ai_business_operations', 'false'::jsonb) = 'true'::jsonb
       and (
         coalesce(target_subscription.entitlements -> 'communication_hub', 'false'::jsonb) <> 'true'::jsonb
         or coalesce(target_subscription.entitlements -> 'ai_front_desk', 'false'::jsonb) <> 'true'::jsonb
       )
     ) then
    raise exception 'Bound activation package entitlements are not cumulative';
  end if;

  select * into target_package_resolution
  from public.resolve_location_subscription(
    activation.organization_id,
    activation.location_id,
    target_plan.package
  );

  if target_package_resolution.subscription_id is distinct from target_subscription.id then
    raise exception 'Bound activation package is not the canonical location package';
  end if;

  if not exists (
    select 1
    from unnest(enum_range(null::public.activated_service_type)) entitlement(service_type)
    where coalesce(
      target_subscription.entitlements -> entitlement.service_type::text,
      'false'::jsonb
    ) = 'true'::jsonb
  ) then
    raise exception 'Bound activation package has no supported service entitlements';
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
        and verification.verified_at >= greatest(
          target_subscription.updated_at,
          target_revision.approved_at
        )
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

  foreach entitlement_type in array enum_range(null::public.activated_service_type)
  loop
    continue when coalesce(
      target_subscription.entitlements -> entitlement_type::text,
      'false'::jsonb
    ) <> 'true'::jsonb;

    select * into resolved_service_subscription
    from public.resolve_location_subscription(
      activation.organization_id,
      activation.location_id,
      entitlement_type
    );

    if resolved_service_subscription.subscription_id is null then
      raise exception 'No canonical service-eligible subscription found for target entitlement %', entitlement_type;
    end if;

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
      activation.profile_revision_id,
      resolved_service_subscription.subscription_id,
      entitlement_type,
      'active',
      now(),
      '{}'::jsonb
    )
    on conflict (location_id, service_type) do update
      set business_ai_profile_id = case
            when public.activated_services.status in ('setup', 'active')
              then excluded.business_ai_profile_id
            else public.activated_services.business_ai_profile_id
          end,
          profile_revision_id = case
            when public.activated_services.status in ('setup', 'active')
              then excluded.profile_revision_id
            else public.activated_services.profile_revision_id
          end,
          subscription_id = case
            when public.activated_services.status in ('setup', 'active')
              then excluded.subscription_id
            else public.activated_services.subscription_id
          end,
          status = case
            when public.activated_services.status = 'setup' then 'active'
            else public.activated_services.status
          end,
          activated_at = case
            when public.activated_services.status = 'setup' then now()
            else public.activated_services.activated_at
          end,
          paused_at = case
            when public.activated_services.status in ('setup', 'active') then null
            else public.activated_services.paused_at
          end,
          settings = coalesce(public.activated_services.settings, '{}'::jsonb)
            - 'activation_target_subscription_id'
            - 'activation_target_profile_revision_id',
          updated_at = now();

    provisioned_service_count := provisioned_service_count + 1;
  end loop;

  update public.activated_services service
  set status = 'paused',
      paused_at = coalesce(service.paused_at, now()),
      updated_at = now()
  where service.organization_id = activation.organization_id
    and service.location_id = activation.location_id
    and service.status = 'active'
    and coalesce(
      target_subscription.entitlements -> service.service_type::text,
      'false'::jsonb
    ) <> 'true'::jsonb;

  if provisioned_service_count = 0 then
    raise exception 'Bound activation package has no supported service entitlements';
  end if;

  select count(*) into active_target_service_count
  from public.activated_services service
  where service.organization_id = activation.organization_id
    and service.location_id = activation.location_id
    and service.business_ai_profile_id = activation.business_ai_profile_id
    and service.profile_revision_id = activation.profile_revision_id
    and service.subscription_id = target_subscription.id
    and service.service_type = target_plan.package
    and service.status = 'active';

  if active_target_service_count = 0 then
    raise exception 'Target package service is not active';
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
      'target_subscription_id', target_subscription.id,
      'target_plan_code', target_subscription.plan_code,
      'phone_routing_setup_id', phone_setup.id,
      'phone_instruction_version', phone_setup.instruction_version,
      'phone_routing_verified_at', phone_setup.updated_at,
      'a2p_required_for_voice_activation', false
    )
  );

  return activation;
end;
$$;
