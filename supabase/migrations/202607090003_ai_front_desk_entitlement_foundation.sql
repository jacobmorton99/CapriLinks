-- Prerequisite foundation for wiring Pro's AI Front Desk into live inbound
-- traffic. Two pre-existing bugs made check_entitlement(org, 'ai_front_desk',
-- location) impossible to ever return true for a real customer:
--
-- 1. ai_front_desk_monthly's entitlements_template only granted
--    "ai_front_desk" — missing "communication_hub", which
--    has_active_communication_entitlement() requires for ANY outbound SMS
--    (Pro is supposed to include everything in Standard; without this key a
--    real Pro customer today would get no SMS sending at all, AI or human).
-- 2. activate_business_ai_profile() hardcoded service_type = 'communication_hub'
--    for every activation regardless of the actual purchased plan, so no
--    ai_front_desk activated_services row has ever been created for anyone.
--
-- Fix: Pro's entitlements_template grants both keys, and activation now
-- provisions one activated_services row per true entitlement key present on
-- the subscription (Standard -> communication_hub only, Pro -> both). This is
-- a data-driven generalization, not new Pro+ logic — ai_business_operations
-- stays exactly as inactive/unbuilt as before; no plan grants that key today.

update public.billing_plans
set entitlements_template = jsonb_build_object('communication_hub', true, 'ai_front_desk', true)
where plan_code = 'ai_front_desk_monthly';

create or replace function public.activate_business_ai_profile(profile_id uuid)
returns managed_activations
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  activation public.managed_activations;
  target_subscription public.subscriptions;
  entitlement_key text;
  entitlement_value jsonb;
begin
  if not public.is_platform_operator() then raise exception 'Platform operations access required'; end if;
  select * into activation from public.managed_activations where business_ai_profile_id = profile_id for update;
  if activation.id is null then raise exception 'Activation record not found'; end if;
  if activation.status <> 'activation_pending' then raise exception 'Profile is not pending activation'; end if;
  if not exists (
    select 1 from public.business_ai_profile_revisions
    where id = activation.profile_revision_id and status = 'approved'
  ) then raise exception 'Activation target must be approved'; end if;

  update public.business_ai_profile_revisions set status = 'superseded'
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

  select * into target_subscription
  from public.subscriptions
  where organization_id = activation.organization_id
    and status in ('trialing', 'active')
  order by created_at desc
  limit 1;

  if target_subscription.id is null then
    raise exception 'No active or trialing subscription found for organization';
  end if;

  -- Provision one activated_services row per true entitlement key present on
  -- the subscription, instead of hardcoding communication_hub. Standard's
  -- entitlements_template is {"communication_hub": true}; Pro's is
  -- {"communication_hub": true, "ai_front_desk": true} — so Standard gets one
  -- row, Pro gets two. Only keys that are also valid activated_service_type
  -- values are used; anything else present in entitlements is ignored here.
  for entitlement_key, entitlement_value in
    select * from jsonb_each(coalesce(target_subscription.entitlements, '{}'::jsonb))
  loop
    continue when entitlement_value is distinct from 'true'::jsonb;
    continue when not (entitlement_key = any(enum_range(null::activated_service_type)::text[]));

    insert into public.activated_services (
      organization_id, location_id, business_ai_profile_id, profile_revision_id,
      subscription_id, service_type, status, activated_at, settings
    )
    values (
      activation.organization_id,
      activation.location_id,
      activation.business_ai_profile_id,
      activation.active_profile_revision_id,
      target_subscription.id,
      entitlement_key::activated_service_type,
      'active',
      now(),
      '{}'::jsonb
    )
    on conflict (location_id, service_type) do update
      set profile_revision_id = excluded.profile_revision_id,
          status              = 'active',
          activated_at        = coalesce(activated_services.activated_at, now()),
          updated_at          = now();
  end loop;

  update public.business_ai_profiles
  set current_revision_id = activation.active_profile_revision_id,
      status = 'active'
  where id = activation.business_ai_profile_id;

  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id)
  values (activation.organization_id, activation.location_id, auth.uid(),
          'profile.activated', 'business_ai_profile', activation.business_ai_profile_id);

  return activation;
end;
$$;
