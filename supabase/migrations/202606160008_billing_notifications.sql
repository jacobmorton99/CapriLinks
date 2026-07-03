-- Adds a 'billing' value to the notification_type enum so that billing lifecycle
-- events (payment confirmed, activation approved, past due, suspended, reactivated)
-- can be stored in the shared notifications table without a separate table.
--
-- Additive-only: ALTER TYPE ... ADD VALUE IF NOT EXISTS never removes existing values.

alter type public.notification_type add value if not exists 'billing';
