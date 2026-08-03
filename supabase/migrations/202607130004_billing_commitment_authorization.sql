-- Creating a paid subscription is a commitment-producing action. Keep this
-- decision with active organization owners/admins and resolve location plans
-- from the exact location instead of an arbitrary membership.
create or replace function public.create_pending_subscription(
  p_plan_id uuid,
  p_location_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan public.billing_plans;
  v_org_id uuid;
  v_new_sub_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_plan
  from public.billing_plans
  where id = p_plan_id and is_active = true;
  if v_plan.id is null then
    raise exception 'Plan not found or not available';
  end if;

  if v_plan.scope = 'location' and p_location_id is null then
    raise exception 'A location_id is required for location-scoped plans';
  end if;
  if v_plan.scope = 'organization' and p_location_id is not null then
    raise exception 'Organization-scoped plans must not specify a location_id';
  end if;

  if p_location_id is not null then
    select location.organization_id into v_org_id
    from public.locations location
    join public.organization_memberships membership
      on membership.organization_id = location.organization_id
     and membership.user_id = auth.uid()
     and membership.status = 'active'
     and membership.role in ('owner', 'admin')
    where location.id = p_location_id
      and location.is_active = true;

    if v_org_id is null then
      raise exception 'Organization owner or admin access is required for this location';
    end if;
  else
    select membership.organization_id into v_org_id
    from public.organization_memberships membership
    where membership.user_id = auth.uid()
      and membership.status = 'active'
      and membership.role in ('owner', 'admin')
    order by membership.created_at
    limit 1;

    if v_org_id is null then
      raise exception 'Organization owner or admin access is required';
    end if;
    if exists (
      select 1
      from public.organization_memberships membership
      where membership.user_id = auth.uid()
        and membership.status = 'active'
        and membership.role in ('owner', 'admin')
        and membership.organization_id <> v_org_id
    ) then
      raise exception 'Select an organization before creating an organization-scoped subscription';
    end if;
  end if;

  insert into public.subscriptions (
    organization_id, location_id, scope, plan_code,
    billing_plan_id, status, entitlements
  ) values (
    v_org_id, p_location_id, v_plan.scope, v_plan.plan_code,
    v_plan.id, 'pending_payment', v_plan.entitlements_template
  )
  returning id into v_new_sub_id;

  insert into public.billing_events (
    organization_id, subscription_id, event_type, new_status, actor_user_id
  ) values (
    v_org_id, v_new_sub_id, 'subscription.created', 'pending_payment', auth.uid()
  );

  return jsonb_build_object(
    'subscription_id', v_new_sub_id,
    'plan_code', v_plan.plan_code,
    'status', 'pending_payment'
  );
end;
$$;

revoke all on function public.create_pending_subscription(uuid, uuid)
  from public, anon, service_role;
grant execute on function public.create_pending_subscription(uuid, uuid)
  to authenticated;
