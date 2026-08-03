-- Controlled post-verification billing-write unlock.
--
-- This is deliberately not a Supabase migration and is not part of the
-- 68-migration deployment package. Invoke-BillingUnlock.ps1 applies it only
-- after a second approval gate and executes this file and its assertions in
-- one transaction.
--
-- Restore only the RPC and sequence privileges that existed immediately
-- before 202607280002_disable_subscription_and_billing_writes.sql. Direct
-- table DML remains denied. Checkout and Pro activation are not controlled by
-- these grants and must remain disabled under their independent gates.

revoke all on function public.create_pending_subscription(uuid, uuid)
  from public, anon, service_role;
grant execute on function public.create_pending_subscription(uuid, uuid)
  to authenticated;

revoke all on function public.confirm_subscription_payment(uuid, uuid)
  from public, anon;
grant execute on function public.confirm_subscription_payment(uuid, uuid)
  to authenticated, service_role;

revoke all on function public.approve_subscription_activation(uuid)
  from public, anon, service_role;
grant execute on function public.approve_subscription_activation(uuid)
  to authenticated;

revoke all on function public.fail_subscription_payment(uuid)
  from public, anon;
grant execute on function public.fail_subscription_payment(uuid)
  to authenticated, service_role;

revoke all on function public.suspend_subscription(uuid)
  from public, anon;
grant execute on function public.suspend_subscription(uuid)
  to authenticated, service_role;

revoke all on function public.reactivate_subscription(uuid, uuid)
  from public, anon;
grant execute on function public.reactivate_subscription(uuid, uuid)
  to authenticated, service_role;

revoke all on function public.cancel_subscription(uuid, text, boolean)
  from public, anon, service_role;
grant execute on function public.cancel_subscription(uuid, text, boolean)
  to authenticated;

-- The final historical state reserves this legacy recovery entry point for
-- controlled service-role tooling; browser clients remain denied.
revoke all on function public.create_customer_foundation(text, text, text)
  from public, anon, authenticated;
grant execute on function public.create_customer_foundation(text, text, text)
  to service_role;

revoke all on sequence public.invoice_number_seq
  from public, anon, authenticated;
grant usage, select on sequence public.invoice_number_seq
  to service_role;

-- Defense in depth: restoring RPC workflows must never restore direct billing
-- table writes to application roles.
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
