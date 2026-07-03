-- Extends the existing email_type enum and template seed with the 4 billing
-- lifecycle events that already exist as in-app notifications
-- (see createBillingNotifications in lib/billing/notifications.ts), so they
-- can also be dispatched through the same email outbox/dispatch architecture.
-- No new email system is introduced — this is additive to 202606160003_email_foundation.sql.

alter type public.email_type add value if not exists 'payment_confirmed';
alter type public.email_type add value if not exists 'past_due';
alter type public.email_type add value if not exists 'suspended';
alter type public.email_type add value if not exists 'reactivated';

-- ─── TEMPLATE SEED DATA ───────────────────────────────────────────────────────

insert into public.email_templates
  (template_key, version, email_type, subject_template, text_body_template, html_body_template)
values

(
  'payment_confirmed', 1, 'payment_confirmed',
  'Payment confirmed for {{organization_name}}',
  E'We have confirmed your payment for {{location_name}} at {{organization_name}}.\n\nYour account is now under review for activation.\n\nView your billing status here:\n{{dashboard_url}}\n\nBusiness AI Platform',
  '<p>We have confirmed your payment for <strong>{{location_name}}</strong> at <strong>{{organization_name}}</strong>.</p><p>Your account is now under review for activation.</p><p><a href="{{dashboard_url}}">View Billing Status</a></p><p>Business AI Platform</p>'
),

(
  'past_due', 1, 'past_due',
  'Payment past due for {{organization_name}}',
  E'We were unable to collect payment for {{location_name}} at {{organization_name}}.\n\nYour service will continue during a grace period while you update your payment details.\n\nReview your billing status here:\n{{dashboard_url}}\n\nBusiness AI Platform',
  '<p>We were unable to collect payment for <strong>{{location_name}}</strong> at <strong>{{organization_name}}</strong>.</p><p>Your service will continue during a grace period while you update your payment details.</p><p><a href="{{dashboard_url}}">Review Billing Status</a></p><p>Business AI Platform</p>'
),

(
  'suspended', 1, 'suspended',
  'Service suspended for {{organization_name}}',
  E'Your service for {{location_name}} at {{organization_name}} has been suspended due to an unresolved payment issue.\n\nUpdate your payment details to restore access:\n{{dashboard_url}}\n\nBusiness AI Platform',
  '<p>Your service for <strong>{{location_name}}</strong> at <strong>{{organization_name}}</strong> has been suspended due to an unresolved payment issue.</p><p><a href="{{dashboard_url}}">Restore Access</a></p><p>Business AI Platform</p>'
),

(
  'reactivated', 1, 'reactivated',
  'Service reactivated for {{organization_name}}',
  E'Good news. Your service for {{location_name}} at {{organization_name}} has been reactivated and access has been restored.\n\nView your billing status here:\n{{dashboard_url}}\n\nBusiness AI Platform',
  '<p>Good news. Your service for <strong>{{location_name}}</strong> at <strong>{{organization_name}}</strong> has been reactivated and access has been restored.</p><p><a href="{{dashboard_url}}">View Billing Status</a></p><p>Business AI Platform</p>'
);
