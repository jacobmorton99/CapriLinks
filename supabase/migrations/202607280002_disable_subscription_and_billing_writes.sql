-- Keep subscription creation and billing mutation paths disabled after the
-- production migration package. A later, separately approved go-live migration
-- must restore only the privileges required by the selected payment workflow.

revoke all on function public.create_pending_subscription(uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.confirm_subscription_payment(uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.approve_subscription_activation(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.fail_subscription_payment(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.suspend_subscription(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.reactivate_subscription(uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.cancel_subscription(uuid, text, boolean)
  from public, anon, authenticated, service_role;

-- This older controlled-recovery entry point creates a trial subscription and
-- must be fenced along with the dedicated billing RPCs.
revoke all on function public.create_customer_foundation(text, text, text)
  from public, anon, authenticated, service_role;

revoke insert, update, delete on table public.subscriptions
  from anon, authenticated, service_role;
revoke insert, update, delete on table public.billing_plans
  from anon, authenticated, service_role;
revoke insert, update, delete on table public.billing_events
  from anon, authenticated, service_role;
revoke insert, update, delete on table public.payment_methods
  from anon, authenticated, service_role;
revoke insert, update, delete on table public.invoices
  from anon, authenticated, service_role;
revoke insert, update, delete on table public.invoice_line_items
  from anon, authenticated, service_role;
revoke insert, update, delete on table public.plan_changes
  from anon, authenticated, service_role;

revoke usage, select on sequence public.invoice_number_seq
  from anon, authenticated, service_role;
