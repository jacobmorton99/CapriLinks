-- Make p_payment_method_id optional (DEFAULT NULL) on confirm_subscription_payment.
--
-- The original billing_foundation migration omitted the default, which required
-- callers to always supply a provider payment method ID. For manual billing,
-- no provider method exists yet. Adding DEFAULT NULL lets the admin dashboard
-- confirm payment without a provider reference; Stripe (or any future provider)
-- can still pass a real ID once integrated.
--
-- The function body is unchanged — p_payment_method_id is recorded in
-- billing_events.metadata as {"payment_method_id": <value or null>}, which is
-- valid JSONB regardless of whether the ID is present.

create or replace function public.confirm_subscription_payment(
  p_subscription_id   uuid,
  p_payment_method_id uuid default null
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
    status               = 'pending_activation',
    payment_confirmed_at = now()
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

-- Re-grant after CREATE OR REPLACE (grants are preserved but best practice is
-- to be explicit so the migration is idempotent on fresh installs).
grant execute on function public.confirm_subscription_payment(uuid, uuid) to service_role;
grant execute on function public.confirm_subscription_payment(uuid, uuid) to authenticated;
