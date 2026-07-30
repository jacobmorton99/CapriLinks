-- Production migration preflight for the billing foundation.
--
-- Keep these enum additions in their own committed migration. PostgreSQL
-- rejects use of a newly added enum label in indexes and other schema objects
-- until the transaction that added the label has committed.
--
-- `suspended` is intentionally introduced here, before the billing lifecycle
-- functions in 202606160006_billing_foundation.sql rely on it.
alter type public.subscription_status
  add value if not exists 'pending_payment' before 'trialing';

alter type public.subscription_status
  add value if not exists 'pending_activation' after 'pending_payment';

alter type public.subscription_status
  add value if not exists 'suspended' after 'past_due';
