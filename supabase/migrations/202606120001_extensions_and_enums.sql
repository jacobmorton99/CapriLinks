create extension if not exists "pgcrypto";

create type public.platform_role as enum (
  'platform_admin',
  'operations',
  'support',
  'billing_admin',
  'analyst'
);

create type public.organization_role as enum ('owner', 'admin', 'manager', 'staff');
create type public.membership_status as enum ('invited', 'active', 'disabled');
create type public.profile_status as enum ('draft', 'in_review', 'active', 'paused');
create type public.profile_health_status as enum ('healthy', 'needs_review', 'action_required');
create type public.profile_revision_status as enum ('draft', 'in_review', 'approved', 'rejected', 'superseded');
create type public.activated_service_type as enum ('communication_hub', 'ai_front_desk', 'ai_business_operations');
create type public.activated_service_status as enum ('setup', 'active', 'paused', 'cancelled');
create type public.activation_status as enum (
  'new_signup',
  'website_scan_pending',
  'profile_generated',
  'needs_review',
  'approved',
  'activation_running',
  'live',
  'failed'
);
create type public.subscription_scope as enum ('organization', 'location');
create type public.subscription_status as enum ('trialing', 'active', 'past_due', 'paused', 'cancelled', 'expired');
create type public.lead_stage as enum ('new', 'qualified', 'pending', 'scheduled', 'won', 'lost');
create type public.task_priority as enum ('low', 'normal', 'high', 'critical');
create type public.task_status as enum ('open', 'in_progress', 'completed', 'cancelled');
create type public.conversation_channel as enum ('phone', 'sms', 'email', 'web');
create type public.conversation_status as enum ('needs_reply', 'handled', 'booked', 'follow_up');
create type public.notification_type as enum ('action_required', 'review_needed', 'profile_update', 'lead_follow_up', 'escalation');
create type public.integration_connection_status as enum ('connected', 'not_connected', 'warning', 'error');
create type public.health_status as enum ('healthy', 'degraded', 'warning', 'error', 'unknown');
create type public.support_ticket_status as enum ('open', 'in_progress', 'waiting_on_customer', 'resolved', 'closed');
create type public.reliability_event_status as enum ('open', 'investigating', 'mitigated', 'resolved');
create type public.reliability_severity as enum ('info', 'low', 'medium', 'high', 'critical');
create type public.feature_flag_environment as enum ('development', 'staging', 'production');
create type public.api_key_status as enum ('active', 'revoked', 'expired');
create type public.webhook_status as enum ('active', 'paused', 'failing', 'disabled');

