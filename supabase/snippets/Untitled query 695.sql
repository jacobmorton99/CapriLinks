create or replace function public.activate_business_ai_profile(profile_id uuid)
returns public.managed_activations
language plpgsql security definer set search_path = public
as $$
declare activation public.managed_activations;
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

  insert into public.activated_services (
    organization_id, location_id, business_ai_profile_id, profile_revision_id,
    subscription_id, service_type, status, activated_at, settings
  )
  values (
    activation.organization_id,
    activation.location_id,
    activation.business_ai_profile_id,
    activation.active_profile_revision_id,
    (
      select id from public.subscriptions
      where organization_id = activation.organization_id
        and status in ('trialing', 'active')
      order by created_at desc
      limit 1
    ),
    'communication_hub',
    'active',
    now(),
    '{}'::jsonb
  )
  on conflict (location_id, service_type) do update
    set profile_revision_id = excluded.profile_revision_id,
        status              = 'active',
        activated_at        = coalesce(activated_services.activated_at, now()),
        updated_at          = now();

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
