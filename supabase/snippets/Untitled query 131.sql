insert into public.activated_services (
  organization_id, location_id, business_ai_profile_id, profile_revision_id,
  subscription_id, service_type, status, activated_at, settings
)
select
  ma.organization_id,
  ma.location_id,
  ma.business_ai_profile_id,
  ma.active_profile_revision_id,
  (
    select id from public.subscriptions
    where organization_id = ma.organization_id
      and status in ('trialing', 'active')
    order by created_at desc
    limit 1
  ),
  'communication_hub',
  'active',
  coalesce(ma.go_live_at, now()),
  '{}'::jsonb
from public.managed_activations ma
where ma.status = 'live'
  and ma.active_profile_revision_id is not null
  and not exists (
    select 1 from public.activated_services
    where business_ai_profile_id = ma.business_ai_profile_id
      and service_type = 'communication_hub'
  )
on conflict (location_id, service_type) do nothing;
