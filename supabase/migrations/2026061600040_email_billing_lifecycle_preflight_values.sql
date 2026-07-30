-- Production migration preflight for email billing lifecycle templates.
--
-- The historical lifecycle migration both adds and consumes these labels.
-- Commit them first so PostgreSQL can safely use them in template rows.
alter type public.email_type
  add value if not exists 'payment_confirmed';

alter type public.email_type
  add value if not exists 'past_due';

alter type public.email_type
  add value if not exists 'suspended';

alter type public.email_type
  add value if not exists 'reactivated';
