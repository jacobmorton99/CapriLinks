-- Final additive correction for the location-scoped CapriLinks Pro model.
--
-- This migration intentionally runs after the historical billing, pricing,
-- cumulative-entitlement, location-resolution, and legacy-tier retirement
-- migrations.
--
-- Preserve the original organization-scoped catalog rows unchanged for
-- compatibility. Production is expected to have no subscriptions using those
-- legacy Pro rows; fail closed if that assumption is no longer true instead of
-- manufacturing compatibility-assignment data.
do $$
begin
  if exists (
    select 1
    from public.subscriptions subscription
    join public.billing_plans plan on plan.id = subscription.billing_plan_id
    where subscription.scope = 'organization'
      and plan.package = 'ai_business_operations'
  ) then
    raise exception
      'Legacy organization-scoped AI Business Operations subscriptions require reviewed reconciliation';
  end if;

  if exists (
    select 1
    from public.subscriptions
    where scope = 'location'
      and status in (
        'pending_payment', 'pending_activation', 'trialing', 'active',
        'past_due', 'paused', 'suspended'
      )
    group by location_id
    having count(*) > 1
  ) then
    raise exception
      'Multiple open location subscriptions require reconciliation before installing final cardinality';
  end if;
end;
$$;

-- The old ai_business_operations_monthly row remains inactive and
-- organization-scoped. The new row is the location-scoped Pro catalog target.
-- It also remains inactive: this migration does not activate a Checkout path.
insert into public.billing_plans (
  plan_code,
  package,
  name,
  billing_interval,
  scope,
  activation_fee_cents,
  recurring_price_cents,
  entitlements_template,
  location_limit,
  is_active,
  sort_order
)
values (
  'ai_business_operations_location_monthly',
  'ai_business_operations',
  'Pro (Monthly, Per Location)',
  'monthly',
  'location',
  79900,
  149900,
  '{"communication_hub":true,"ai_front_desk":true,"ai_business_operations":true}'::jsonb,
  1,
  false,
  32
);

-- Install the stronger invariant before considering the temporary per-plan
-- index obsolete. Keeping the older index is harmless and avoids a destructive
-- transition; this index is the effective one-open-subscription-per-location
-- production guard across Standard, Pro, and suspended/retryable states.
create unique index subscriptions_one_open_location_idx
on public.subscriptions(location_id)
where scope = 'location'
  and status in (
    'pending_payment', 'pending_activation', 'trialing', 'active',
    'past_due', 'paused', 'suspended'
  );
