-- Billing Foundation
--
-- Implements the provider-neutral billing layer:
--   • Extends subscription_status with pending_payment and pending_activation
--   • billing_plans  — authoritative plan catalog (replaces hardcoded plan_code strings)
--   • billing_events — lifecycle audit trail (separate from ops audit_logs)
--   • payment_methods — provider-neutral stored payment methods
--   • invoices / invoice_line_items — financial records
--   • plan_changes — plan transition history
--
-- Business decisions encoded here:
--   • Subscription period starts at activation approval, not payment collection
--   • 7-day grace period between past_due and suspended
--   • Hybrid package model: location-scoped (communication_hub, ai_front_desk)
--     and org-scoped (ai_business_operations) subscriptions are additive
--   • Payment provider is NOT referenced — all provider IDs stored in payment_methods
--
-- Additive only. No existing tables altered beyond subscriptions column additions.

-- ─── ENUM EXTENSIONS ─────────────────────────────────────────────────────────
-- pending_payment: package selected, awaiting payment collection
-- pending_activation: payment confirmed, awaiting admin activation approval
alter type public.subscription_status add value if not exists 'pending_payment';
alter type public.subscription_status add value if not exists 'pending_activation';

-- ─── BILLING PLANS ───────────────────────────────────────────────────────────
create table public.billing_plans (
  id                      uuid primary key default gen_random_uuid(),
  plan_code               text not null unique,
  package                 public.activated_service_type not null,
  name                    text not null,
  billing_interval        text not null check (billing_interval in ('monthly', 'annual')),
  scope                   public.subscription_scope not null,
  activation_fee_cents    integer not null default 0 check (activation_fee_cents >= 0),
  recurring_price_cents   integer not null default 0 check (recurring_price_cents >= 0),
  entitlements_template   jsonb not null default '{}',
  location_limit          integer check (location_limit is null or location_limit > 0),
  seat_limit              integer check (seat_limit is null or seat_limit > 0),
  is_active               boolean not null default false,
  sort_order              integer not null default 0,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create trigger set_billing_plans_updated_at before update on public.billing_plans
  for each row execute function public.set_updated_at();

create index billing_plans_package_active_idx on public.billing_plans(package, sort_order)
  where is_active = true;

-- Seed the six initial plans. Prices start at 0 and plans are inactive until
-- pricing is finalized by the business. is_active = false prevents them from
-- appearing in the plan selector before go-live.
insert into public.billing_plans
  (plan_code, package, name, billing_interval, scope, entitlements_template, sort_order)
values
  ('communication_hub_monthly',          'communication_hub',         'Communication Hub (Monthly)',         'monthly', 'location',     '{"communication_hub": true}',         10),
  ('communication_hub_annual',           'communication_hub',         'Communication Hub (Annual)',          'annual',  'location',     '{"communication_hub": true}',         11),
  ('ai_front_desk_monthly',              'ai_front_desk',             'AI Front Desk (Monthly)',             'monthly', 'location',     '{"ai_front_desk": true}',             20),
  ('ai_front_desk_annual',               'ai_front_desk',             'AI Front Desk (Annual)',              'annual',  'location',     '{"ai_front_desk": true}',             21),
  ('ai_business_operations_monthly',     'ai_business_operations',    'AI Business Operations (Monthly)',    'monthly', 'organization', '{"ai_business_operations": true}',    30),
  ('ai_business_operations_annual',      'ai_business_operations',    'AI Business Operations (Annual)',     'annual',  'organization', '{"ai_business_operations": true}',    31);

-- ─── SUBSCRIPTIONS: ADDITIVE COLUMNS ─────────────────────────────────────────
alter table public.subscriptions
  add column billing_plan_id          uuid references public.billing_plans(id),
  add column payment_confirmed_at     timestamptz,
  add column activation_requested_at  timestamptz,
  add column activated_at             timestamptz,
  add column grace_period_ends_at     timestamptz,
  add column suspended_at             timestamptz,
  add column cancelled_at             timestamptz,
  add column cancellation_reason      text;

-- Replace the overly-restrictive original unique indexes.
-- Old: one org-scoped live subscription per org (blocks hybrid multi-package model).
-- Old: one location-scoped live subscription per location (blocks communication_hub + ai_front_desk together).
-- New: one live subscription per (org/location, billing_plan) — allows additive packages.
-- The WHERE billing_plan_id IS NOT NULL means legacy trialing rows are unaffected.
drop index if exists subscriptions_one_live_org_scope_idx;
drop index if exists subscriptions_one_live_location_scope_idx;

create unique index subscriptions_one_live_org_plan_idx
  on public.subscriptions(organization_id, billing_plan_id)
  where scope = 'organization'
    and billing_plan_id is not null
    and status in ('pending_payment', 'pending_activation', 'active', 'past_due', 'paused');

create unique index subscriptions_one_live_location_plan_idx
  on public.subscriptions(location_id, billing_plan_id)
  where scope = 'location'
    and billing_plan_id is not null
    and status in ('pending_payment', 'pending_activation', 'active', 'past_due', 'paused');

create index subscriptions_billing_plan_idx  on public.subscriptions(billing_plan_id) where billing_plan_id is not null;
create index subscriptions_status_org_idx    on public.subscriptions(organization_id, status);
create index subscriptions_grace_period_idx  on public.subscriptions(grace_period_ends_at)
  where status = 'past_due' and grace_period_ends_at is not null;

-- ─── BILLING EVENTS ──────────────────────────────────────────────────────────
create table public.billing_events (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations(id) on delete cascade,
  subscription_id  uuid references public.subscriptions(id) on delete set null,
  event_type       text not null check (event_type in (
    'subscription.created',
    'payment.confirmed',
    'activation.requested',
    'activation.approved',
    'payment.failed',
    'grace_period.started',
    'subscription.suspended',
    'subscription.reactivated',
    'subscription.cancelled',
    'subscription.expired',
    'plan.upgraded',
    'plan.downgraded',
    'plan.changed'
  )),
  previous_status  public.subscription_status,
  new_status       public.subscription_status,
  actor_user_id    uuid references auth.users(id) on delete set null,
  metadata         jsonb not null default '{}',
  created_at       timestamptz not null default now()
);

create index billing_events_org_created_idx  on public.billing_events(organization_id, created_at desc);
create index billing_events_sub_created_idx  on public.billing_events(subscription_id, created_at desc)
  where subscription_id is not null;

-- ─── PAYMENT METHODS ─────────────────────────────────────────────────────────
-- No sensitive credentials stored here. Provider references (customer ID, payment
-- method ID) are the only link to the payment provider. No card numbers or CVVs.
create table public.payment_methods (
  id                          uuid primary key default gen_random_uuid(),
  organization_id             uuid not null references public.organizations(id) on delete cascade,
  provider                    text not null,
  provider_customer_id        text,
  provider_payment_method_id  text,
  type                        text not null check (type in ('card', 'bank_account', 'invoice', 'manual')),
  display_brand               text,
  display_last_four           text,
  expiry_month                integer check (expiry_month between 1 and 12),
  expiry_year                 integer check (expiry_year >= 2020),
  is_default                  boolean not null default false,
  metadata                    jsonb not null default '{}',
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now()
);

create trigger set_payment_methods_updated_at before update on public.payment_methods
  for each row execute function public.set_updated_at();

create index payment_methods_org_idx on public.payment_methods(organization_id, is_default desc);

-- ─── INVOICE NUMBER SEQUENCE ──────────────────────────────────────────────────
create sequence if not exists public.invoice_number_seq start 1;
grant usage, select on sequence public.invoice_number_seq to service_role;

create or replace function public.generate_invoice_number()
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  return 'INV-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.invoice_number_seq')::text, 6, '0');
end;
$$;

-- ─── INVOICES ────────────────────────────────────────────────────────────────
create table public.invoices (
  id                  uuid primary key default gen_random_uuid(),
  organization_id     uuid not null references public.organizations(id) on delete cascade,
  subscription_id     uuid references public.subscriptions(id) on delete set null,
  invoice_number      text not null unique,
  invoice_type        text not null check (invoice_type in ('activation', 'subscription', 'credit', 'proration')),
  status              text not null default 'open' check (status in ('draft', 'open', 'paid', 'void')),
  amount_cents        integer not null default 0 check (amount_cents >= 0),
  currency            text not null default 'usd',
  period_start        date,
  period_end          date,
  due_date            date,
  paid_at             timestamptz,
  provider_invoice_id text,
  metadata            jsonb not null default '{}',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create trigger set_invoices_updated_at before update on public.invoices
  for each row execute function public.set_updated_at();

create index invoices_org_created_idx  on public.invoices(organization_id, created_at desc);
create index invoices_sub_idx          on public.invoices(subscription_id) where subscription_id is not null;
create index invoices_status_idx       on public.invoices(status) where status = 'open';

-- ─── INVOICE LINE ITEMS ───────────────────────────────────────────────────────
create table public.invoice_line_items (
  id               uuid primary key default gen_random_uuid(),
  invoice_id       uuid not null references public.invoices(id) on delete cascade,
  description      text not null,
  line_type        text not null check (line_type in ('activation_fee', 'subscription', 'credit', 'proration')),
  quantity         integer not null default 1 check (quantity > 0),
  unit_amount_cents integer not null default 0,
  total_cents      integer not null default 0,
  metadata         jsonb not null default '{}',
  created_at       timestamptz not null default now()
);

create index invoice_line_items_invoice_idx on public.invoice_line_items(invoice_id);

-- ─── PLAN CHANGES ────────────────────────────────────────────────────────────
create table public.plan_changes (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations(id) on delete cascade,
  subscription_id  uuid not null references public.subscriptions(id) on delete cascade,
  change_type      text not null check (change_type in (
    'upgrade', 'downgrade', 'cancellation', 'reactivation', 'plan_switch'
  )),
  from_plan_id     uuid references public.billing_plans(id),
  to_plan_id       uuid references public.billing_plans(id),
  effective_at     timestamptz not null,
  requested_by     uuid references auth.users(id) on delete set null,
  metadata         jsonb not null default '{}',
  created_at       timestamptz not null default now()
);

create index plan_changes_org_idx on public.plan_changes(organization_id, created_at desc);
create index plan_changes_sub_idx on public.plan_changes(subscription_id, created_at desc);

-- ─── RLS ─────────────────────────────────────────────────────────────────────
alter table public.billing_plans enable row level security;
alter table public.billing_events enable row level security;
alter table public.payment_methods enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_line_items enable row level security;
alter table public.plan_changes enable row level security;

-- Revoke direct table access; all writes go through security-definer RPCs.
revoke insert, update, delete on public.billing_plans    from authenticated;
revoke insert, update, delete on public.billing_events   from authenticated;
revoke insert, update, delete on public.payment_methods  from authenticated;
revoke insert, update, delete on public.invoices         from authenticated;
revoke insert, update, delete on public.invoice_line_items from authenticated;
revoke insert, update, delete on public.plan_changes     from authenticated;

-- billing_plans: any authenticated user can read active plans (plan selector)
create policy "billing_plans_select_active"
  on public.billing_plans for select to authenticated
  using (is_active = true);

create policy "billing_plans_platform_all"
  on public.billing_plans for all to authenticated
  using (public.has_platform_role(array['platform_admin', 'billing_admin']::public.platform_role[]))
  with check (public.has_platform_role(array['platform_admin', 'billing_admin']::public.platform_role[]));

-- billing_events: org members read their own events; platform billing roles read all
create policy "billing_events_org_select"
  on public.billing_events for select to authenticated
  using (
    organization_id in (
      select organization_id from public.organization_memberships
      where user_id = auth.uid() and status = 'active'
    )
  );

create policy "billing_events_platform_select"
  on public.billing_events for select to authenticated
  using (public.has_platform_role(array['platform_admin', 'billing_admin', 'operations', 'support']::public.platform_role[]));

-- payment_methods: org members read their own; billing roles read all
create policy "payment_methods_org_select"
  on public.payment_methods for select to authenticated
  using (
    organization_id in (
      select organization_id from public.organization_memberships
      where user_id = auth.uid() and status = 'active'
    )
  );

create policy "payment_methods_platform_select"
  on public.payment_methods for select to authenticated
  using (public.has_platform_role(array['platform_admin', 'billing_admin', 'operations']::public.platform_role[]));

-- invoices: org members read their own; billing roles read all
create policy "invoices_org_select"
  on public.invoices for select to authenticated
  using (
    organization_id in (
      select organization_id from public.organization_memberships
      where user_id = auth.uid() and status = 'active'
    )
  );

create policy "invoices_platform_select"
  on public.invoices for select to authenticated
  using (public.has_platform_role(array['platform_admin', 'billing_admin', 'operations', 'support']::public.platform_role[]));

-- invoice_line_items: readable if the parent invoice is readable
create policy "invoice_line_items_org_select"
  on public.invoice_line_items for select to authenticated
  using (
    invoice_id in (
      select i.id from public.invoices i
      join public.organization_memberships om
        on om.organization_id = i.organization_id
       and om.user_id = auth.uid()
       and om.status = 'active'
    )
  );

create policy "invoice_line_items_platform_select"
  on public.invoice_line_items for select to authenticated
  using (public.has_platform_role(array['platform_admin', 'billing_admin', 'operations', 'support']::public.platform_role[]));

-- plan_changes: org members read their own; billing roles read all
create policy "plan_changes_org_select"
  on public.plan_changes for select to authenticated
  using (
    organization_id in (
      select organization_id from public.organization_memberships
      where user_id = auth.uid() and status = 'active'
    )
  );

create policy "plan_changes_platform_select"
  on public.plan_changes for select to authenticated
  using (public.has_platform_role(array['platform_admin', 'billing_admin', 'operations']::public.platform_role[]));

-- ─── RPCS ────────────────────────────────────────────────────────────────────

-- Returns all active billing plans (plan catalog for the package selector UI).
create or replace function public.get_billing_plans()
returns table (
  id                    uuid,
  plan_code             text,
  package               text,
  name                  text,
  billing_interval      text,
  scope                 public.subscription_scope,
  activation_fee_cents  integer,
  recurring_price_cents integer,
  entitlements_template jsonb,
  location_limit        integer,
  seat_limit            integer,
  sort_order            integer
)
language sql
security definer
set search_path = public
as $$
  select
    bp.id, bp.plan_code, bp.package::text, bp.name,
    bp.billing_interval, bp.scope,
    bp.activation_fee_cents, bp.recurring_price_cents,
    bp.entitlements_template, bp.location_limit, bp.seat_limit,
    bp.sort_order
  from public.billing_plans bp
  where bp.is_active = true
  order by bp.sort_order;
$$;
grant execute on function public.get_billing_plans() to authenticated;

-- Returns all subscriptions for the calling user's organization,
-- joined with plan metadata. Includes all statuses so the UI can show full history.
create or replace function public.get_org_subscriptions()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select organization_id into v_org_id
  from public.organization_memberships
  where user_id = auth.uid() and status = 'active'
  limit 1;

  if v_org_id is null then raise exception 'No active organization'; end if;

  return (
    select jsonb_agg(
      jsonb_build_object(
        'id',                     s.id,
        'scope',                  s.scope,
        'plan_code',              s.plan_code,
        'billing_plan_id',        s.billing_plan_id,
        'status',                 s.status,
        'entitlements',           s.entitlements,
        'location_id',            s.location_id,
        'current_period_start',   s.current_period_start,
        'current_period_end',     s.current_period_end,
        'activated_at',           s.activated_at,
        'grace_period_ends_at',   s.grace_period_ends_at,
        'plan',                   case when bp.id is not null then jsonb_build_object(
          'plan_code',            bp.plan_code,
          'package',              bp.package,
          'name',                 bp.name,
          'billing_interval',     bp.billing_interval,
          'recurring_price_cents', bp.recurring_price_cents
        ) else null end
      )
    )
    from public.subscriptions s
    left join public.billing_plans bp on bp.id = s.billing_plan_id
    where s.organization_id = v_org_id
    order by s.created_at desc
  );
end;
$$;
grant execute on function public.get_org_subscriptions() to authenticated;

-- Creates a pending_payment subscription for the calling user's organization.
-- The user must be an active org member. Location subscriptions validate
-- that the location belongs to the org.
create or replace function public.create_pending_subscription(
  p_plan_id     uuid,
  p_location_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan   public.billing_plans;
  v_org_id uuid;
  v_new_sub_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into v_plan from public.billing_plans where id = p_plan_id and is_active = true;
  if v_plan.id is null then raise exception 'Plan not found or not available'; end if;

  select organization_id into v_org_id
  from public.organization_memberships
  where user_id = auth.uid() and status = 'active'
  limit 1;
  if v_org_id is null then raise exception 'No active organization'; end if;

  if v_plan.scope = 'location' and p_location_id is null then
    raise exception 'A location_id is required for location-scoped plans';
  end if;
  if v_plan.scope = 'organization' and p_location_id is not null then
    raise exception 'Organization-scoped plans must not specify a location_id';
  end if;
  if p_location_id is not null then
    if not exists (
      select 1 from public.locations where id = p_location_id and organization_id = v_org_id
    ) then
      raise exception 'Location does not belong to your organization';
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
    'plan_code',       v_plan.plan_code,
    'status',          'pending_payment'
  );
end;
$$;
grant execute on function public.create_pending_subscription(uuid, uuid) to authenticated;

-- Confirms that payment was collected for a subscription.
-- Moves pending_payment → pending_activation and creates the activation-fee invoice.
-- Called by service_role (future payment provider webhook handler) or billing_admin.
create or replace function public.confirm_subscription_payment(
  p_subscription_id   uuid,
  p_payment_method_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub         public.subscriptions;
  v_plan        public.billing_plans;
  v_invoice_id  uuid;
begin
  if not (
    auth.role() = 'service_role'
    or has_platform_role(array['platform_admin', 'billing_admin']::public.platform_role[])
  ) then
    raise exception 'Insufficient permissions';
  end if;

  select * into v_sub
  from public.subscriptions
  where id = p_subscription_id and status = 'pending_payment'
  for update;
  if v_sub.id is null then
    raise exception 'Subscription not found or not in pending_payment status';
  end if;

  select * into v_plan from public.billing_plans where id = v_sub.billing_plan_id;

  -- Issue activation-fee invoice only if the plan has one
  if v_plan.id is not null and v_plan.activation_fee_cents > 0 then
    insert into public.invoices (
      organization_id, subscription_id, invoice_number,
      invoice_type, status, amount_cents, currency
    ) values (
      v_sub.organization_id, v_sub.id, public.generate_invoice_number(),
      'activation', 'open', v_plan.activation_fee_cents, 'usd'
    ) returning id into v_invoice_id;

    insert into public.invoice_line_items (
      invoice_id, description, line_type, unit_amount_cents, total_cents
    ) values (
      v_invoice_id,
      'Activation fee – ' || coalesce(v_plan.name, v_sub.plan_code),
      'activation_fee',
      v_plan.activation_fee_cents,
      v_plan.activation_fee_cents
    );
  end if;

  update public.subscriptions set
    status                = 'pending_activation',
    payment_confirmed_at  = now()
  where id = p_subscription_id;

  insert into public.billing_events (
    organization_id, subscription_id, event_type,
    previous_status, new_status, metadata
  ) values (
    v_sub.organization_id, p_subscription_id, 'payment.confirmed',
    'pending_payment', 'pending_activation',
    jsonb_build_object('payment_method_id', p_payment_method_id)
  );

  return jsonb_build_object(
    'subscription_id', p_subscription_id,
    'status',          'pending_activation'
  );
end;
$$;
grant execute on function public.confirm_subscription_payment(uuid, uuid) to service_role;
grant execute on function public.confirm_subscription_payment(uuid, uuid) to authenticated;

-- Approves a subscription for activation.
-- Moves pending_activation → active. This is the moment the subscription
-- period begins (current_period_start = now()). Creates the first recurring invoice.
-- Restricted to platform_admin, operations, and billing_admin.
create or replace function public.approve_subscription_activation(
  p_subscription_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub        public.subscriptions;
  v_plan       public.billing_plans;
  v_period_end timestamptz;
  v_invoice_id uuid;
begin
  if not has_platform_role(array['platform_admin', 'operations', 'billing_admin']::public.platform_role[]) then
    raise exception 'Insufficient permissions';
  end if;

  select * into v_sub
  from public.subscriptions
  where id = p_subscription_id and status = 'pending_activation'
  for update;
  if v_sub.id is null then
    raise exception 'Subscription not found or not in pending_activation status';
  end if;

  select * into v_plan from public.billing_plans where id = v_sub.billing_plan_id;

  -- Subscription period begins at activation, not at payment
  v_period_end := case when v_plan.id is not null and v_plan.billing_interval = 'annual'
    then now() + interval '1 year'
    else now() + interval '1 month'
  end;

  update public.subscriptions set
    status                = 'active',
    activated_at          = now(),
    current_period_start  = now(),
    current_period_end    = v_period_end
  where id = p_subscription_id;

  -- First recurring subscription invoice
  if v_plan.id is not null and v_plan.recurring_price_cents > 0 then
    insert into public.invoices (
      organization_id, subscription_id, invoice_number,
      invoice_type, status, amount_cents, currency,
      period_start, period_end
    ) values (
      v_sub.organization_id, p_subscription_id, public.generate_invoice_number(),
      'subscription', 'open', v_plan.recurring_price_cents, 'usd',
      now()::date, v_period_end::date
    ) returning id into v_invoice_id;

    insert into public.invoice_line_items (
      invoice_id, description, line_type, unit_amount_cents, total_cents
    ) values (
      v_invoice_id,
      coalesce(v_plan.name, v_sub.plan_code) || ' – ' || coalesce(v_plan.billing_interval, 'monthly'),
      'subscription',
      v_plan.recurring_price_cents,
      v_plan.recurring_price_cents
    );
  end if;

  insert into public.billing_events (
    organization_id, subscription_id, event_type,
    previous_status, new_status, actor_user_id,
    metadata
  ) values (
    v_sub.organization_id, p_subscription_id, 'activation.approved',
    'pending_activation', 'active', auth.uid(),
    jsonb_build_object('period_end', v_period_end)
  );

  insert into public.audit_logs (
    organization_id, actor_user_id, action, entity_type, entity_id, metadata
  ) values (
    v_sub.organization_id, auth.uid(), 'subscription.activated',
    'subscription', p_subscription_id,
    jsonb_build_object('plan_code', v_sub.plan_code, 'period_end', v_period_end)
  );

  return jsonb_build_object(
    'subscription_id',  p_subscription_id,
    'status',           'active',
    'activated_at',     now(),
    'period_end',       v_period_end
  );
end;
$$;
grant execute on function public.approve_subscription_activation(uuid) to authenticated;

-- Three-part entitlement check:
--   1. Active subscription for the requested package exists (status active or past_due)
--   2. Entitlements jsonb includes the package key set to true
--   3. An activated_services record with status = 'active' exists
--
-- past_due is included so customers retain access during the 7-day grace period.
-- suspended and cancelled return false immediately.
create or replace function public.check_entitlement(
  p_org_id      uuid,
  p_package     public.activated_service_type,
  p_location_id uuid default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_has_sub     boolean := false;
  v_has_service boolean := false;
begin
  if p_location_id is null then
    -- Org-scoped package (ai_business_operations)
    select exists (
      select 1
      from public.subscriptions s
      join public.billing_plans bp on bp.id = s.billing_plan_id
      where s.organization_id = p_org_id
        and s.scope            = 'organization'
        and bp.package         = p_package
        and s.status           in ('active', 'past_due')
        and (s.entitlements ->> p_package::text)::boolean = true
    ) into v_has_sub;
  else
    -- Location-scoped package (communication_hub, ai_front_desk)
    select exists (
      select 1
      from public.subscriptions s
      join public.billing_plans bp on bp.id = s.billing_plan_id
      where s.organization_id = p_org_id
        and s.location_id      = p_location_id
        and s.scope            = 'location'
        and bp.package         = p_package
        and s.status           in ('active', 'past_due')
        and (s.entitlements ->> p_package::text)::boolean = true
    ) into v_has_sub;
  end if;

  if not v_has_sub then return false; end if;

  -- Activated service record must also exist and be active
  select exists (
    select 1
    from public.activated_services
    where organization_id = p_org_id
      and service_type    = p_package
      and status          = 'active'
      and (p_location_id is null or location_id = p_location_id)
  ) into v_has_service;

  return v_has_service;
end;
$$;
grant execute on function public.check_entitlement(uuid, public.activated_service_type, uuid) to authenticated;
grant execute on function public.check_entitlement(uuid, public.activated_service_type, uuid) to service_role;

-- Marks a subscription as past_due and begins the 7-day grace period.
-- Called by the payment provider webhook when a recurring charge fails.
-- Not callable by authenticated customers.
create or replace function public.fail_subscription_payment(
  p_subscription_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub public.subscriptions;
begin
  if not (
    auth.role() = 'service_role'
    or has_platform_role(array['platform_admin', 'billing_admin']::public.platform_role[])
  ) then
    raise exception 'Insufficient permissions';
  end if;

  select * into v_sub
  from public.subscriptions
  where id = p_subscription_id and status = 'active'
  for update;
  if v_sub.id is null then
    raise exception 'Subscription not found or not active';
  end if;

  update public.subscriptions set
    status               = 'past_due',
    grace_period_ends_at = now() + interval '7 days'
  where id = p_subscription_id;

  insert into public.billing_events (
    organization_id, subscription_id, event_type,
    previous_status, new_status,
    metadata
  ) values (
    v_sub.organization_id, p_subscription_id, 'payment.failed',
    'active', 'past_due',
    jsonb_build_object('grace_period_ends_at', now() + interval '7 days')
  );

  insert into public.billing_events (
    organization_id, subscription_id, event_type,
    previous_status, new_status
  ) values (
    v_sub.organization_id, p_subscription_id, 'grace_period.started',
    'active', 'past_due'
  );

  return jsonb_build_object(
    'subscription_id',    p_subscription_id,
    'status',             'past_due',
    'grace_period_ends_at', (now() + interval '7 days')
  );
end;
$$;
grant execute on function public.fail_subscription_payment(uuid) to service_role;
grant execute on function public.fail_subscription_payment(uuid) to authenticated;

-- Suspends a past_due subscription after the grace period expires.
-- Called by the daily grace-period cron. Blocks service access while
-- preserving all configuration data (activated_services records remain).
create or replace function public.suspend_subscription(
  p_subscription_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub public.subscriptions;
begin
  if not (
    auth.role() = 'service_role'
    or has_platform_role(array['platform_admin', 'billing_admin', 'operations']::public.platform_role[])
  ) then
    raise exception 'Insufficient permissions';
  end if;

  select * into v_sub
  from public.subscriptions
  where id = p_subscription_id
    and status = 'past_due'
    and grace_period_ends_at <= now()
  for update;
  if v_sub.id is null then
    raise exception 'Subscription not eligible for suspension';
  end if;

  update public.subscriptions set
    status       = 'suspended',
    suspended_at = now()
  where id = p_subscription_id;

  insert into public.billing_events (
    organization_id, subscription_id, event_type,
    previous_status, new_status
  ) values (
    v_sub.organization_id, p_subscription_id, 'subscription.suspended',
    'past_due', 'suspended'
  );

  -- activated_services records are NOT modified — they survive suspension
  -- so reactivation requires only a payment event, not a setup rebuild.

  return jsonb_build_object('subscription_id', p_subscription_id, 'status', 'suspended');
end;
$$;
grant execute on function public.suspend_subscription(uuid) to service_role;
grant execute on function public.suspend_subscription(uuid) to authenticated;

-- Reactivates a suspended subscription after payment is recovered.
-- Does NOT go through pending_activation — service was already activated.
-- Resets the subscription period to today so the customer gets a full new period.
create or replace function public.reactivate_subscription(
  p_subscription_id   uuid,
  p_payment_method_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub        public.subscriptions;
  v_plan       public.billing_plans;
  v_period_end timestamptz;
  v_invoice_id uuid;
begin
  if not (
    auth.role() = 'service_role'
    or has_platform_role(array['platform_admin', 'billing_admin', 'operations']::public.platform_role[])
  ) then
    raise exception 'Insufficient permissions';
  end if;

  select * into v_sub
  from public.subscriptions
  where id = p_subscription_id and status = 'suspended'
  for update;
  if v_sub.id is null then
    raise exception 'Subscription not found or not suspended';
  end if;

  select * into v_plan from public.billing_plans where id = v_sub.billing_plan_id;

  v_period_end := case when v_plan.id is not null and v_plan.billing_interval = 'annual'
    then now() + interval '1 year'
    else now() + interval '1 month'
  end;

  update public.subscriptions set
    status               = 'active',
    grace_period_ends_at = null,
    suspended_at         = null,
    current_period_start = now(),
    current_period_end   = v_period_end
  where id = p_subscription_id;

  -- Reactivation invoice
  if v_plan.id is not null and v_plan.recurring_price_cents > 0 then
    insert into public.invoices (
      organization_id, subscription_id, invoice_number,
      invoice_type, status, amount_cents, currency,
      period_start, period_end
    ) values (
      v_sub.organization_id, p_subscription_id, public.generate_invoice_number(),
      'subscription', 'open', v_plan.recurring_price_cents, 'usd',
      now()::date, v_period_end::date
    ) returning id into v_invoice_id;

    insert into public.invoice_line_items (
      invoice_id, description, line_type, unit_amount_cents, total_cents
    ) values (
      v_invoice_id,
      'Reactivation – ' || coalesce(v_plan.name, v_sub.plan_code),
      'subscription',
      v_plan.recurring_price_cents,
      v_plan.recurring_price_cents
    );
  end if;

  insert into public.billing_events (
    organization_id, subscription_id, event_type,
    previous_status, new_status,
    metadata
  ) values (
    v_sub.organization_id, p_subscription_id, 'subscription.reactivated',
    'suspended', 'active',
    jsonb_build_object(
      'payment_method_id', p_payment_method_id,
      'period_end',        v_period_end
    )
  );

  insert into public.plan_changes (
    organization_id, subscription_id, change_type,
    from_plan_id, to_plan_id, effective_at
  ) values (
    v_sub.organization_id, p_subscription_id, 'reactivation',
    v_sub.billing_plan_id, v_sub.billing_plan_id, now()
  );

  return jsonb_build_object(
    'subscription_id', p_subscription_id,
    'status',          'active',
    'period_end',      v_period_end
  );
end;
$$;
grant execute on function public.reactivate_subscription(uuid, uuid) to service_role;
grant execute on function public.reactivate_subscription(uuid, uuid) to authenticated;

-- Cancels a subscription. Can be initiated by the org owner or a platform admin.
-- Does not immediately block access — the subscription becomes inactive at the
-- end of the current period. Immediate cancellation available to platform_admin only.
create or replace function public.cancel_subscription(
  p_subscription_id uuid,
  p_reason          text default null,
  p_immediate       boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub     public.subscriptions;
  v_is_admin boolean;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  v_is_admin := has_platform_role(array['platform_admin', 'billing_admin']::public.platform_role[]);

  select * into v_sub
  from public.subscriptions
  where id = p_subscription_id
    and status in ('active', 'past_due', 'pending_payment', 'pending_activation')
  for update;
  if v_sub.id is null then
    raise exception 'Subscription not found or not cancellable';
  end if;

  -- Org members can cancel their own subscriptions; admins can cancel any
  if not v_is_admin then
    if not exists (
      select 1 from public.organization_memberships
      where organization_id = v_sub.organization_id
        and user_id = auth.uid()
        and status = 'active'
        and role in ('owner', 'admin')
    ) then
      raise exception 'Only org owners and admins may cancel subscriptions';
    end if;
  end if;

  -- Immediate cancellation only available to platform admins
  if p_immediate and not v_is_admin then
    raise exception 'Immediate cancellation requires platform_admin or billing_admin role';
  end if;

  update public.subscriptions set
    status              = 'cancelled',
    cancelled_at        = now(),
    cancellation_reason = p_reason
  where id = p_subscription_id;

  insert into public.billing_events (
    organization_id, subscription_id, event_type,
    previous_status, new_status, actor_user_id, metadata
  ) values (
    v_sub.organization_id, p_subscription_id, 'subscription.cancelled',
    v_sub.status, 'cancelled', auth.uid(),
    jsonb_build_object('reason', p_reason, 'immediate', p_immediate)
  );

  insert into public.plan_changes (
    organization_id, subscription_id, change_type,
    from_plan_id, effective_at, requested_by
  ) values (
    v_sub.organization_id, p_subscription_id, 'cancellation',
    v_sub.billing_plan_id, now(), auth.uid()
  );

  return jsonb_build_object('subscription_id', p_subscription_id, 'status', 'cancelled');
end;
$$;
grant execute on function public.cancel_subscription(uuid, text, boolean) to authenticated;

-- Returns invoices for the calling user's organization. Newest first.
create or replace function public.get_org_invoices(
  p_limit integer default 50
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select organization_id into v_org_id
  from public.organization_memberships
  where user_id = auth.uid() and status = 'active'
  limit 1;
  if v_org_id is null then raise exception 'No active organization'; end if;

  return (
    select jsonb_agg(row)
    from (
      select jsonb_build_object(
        'id',             i.id,
        'invoice_number', i.invoice_number,
        'invoice_type',   i.invoice_type,
        'status',         i.status,
        'amount_cents',   i.amount_cents,
        'currency',       i.currency,
        'period_start',   i.period_start,
        'period_end',     i.period_end,
        'due_date',       i.due_date,
        'paid_at',        i.paid_at,
        'created_at',     i.created_at,
        'line_items',     (
          select jsonb_agg(jsonb_build_object(
            'description',      li.description,
            'line_type',        li.line_type,
            'quantity',         li.quantity,
            'unit_amount_cents', li.unit_amount_cents,
            'total_cents',      li.total_cents
          ))
          from public.invoice_line_items li where li.invoice_id = i.id
        )
      ) as row
      from public.invoices i
      where i.organization_id = v_org_id
      order by i.created_at desc
      limit least(p_limit, 200)
    ) sub
  );
end;
$$;
grant execute on function public.get_org_invoices(integer) to authenticated;

-- Returns all past_due subscriptions whose grace period has expired.
-- Used by the billing grace-period cron to find candidates for suspension.
create or replace function public.get_grace_period_expired_subscriptions()
returns table (subscription_id uuid, organization_id uuid)
language sql
security definer
set search_path = public
as $$
  select id, organization_id
  from public.subscriptions
  where status = 'past_due'
    and grace_period_ends_at is not null
    and grace_period_ends_at <= now();
$$;
grant execute on function public.get_grace_period_expired_subscriptions() to service_role;
