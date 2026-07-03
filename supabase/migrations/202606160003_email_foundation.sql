-- Transactional email foundation: domain model, outbox queue, provider-neutral dispatch,
-- suppression management, and audit integration. No live provider credentials required.

-- ─── ENUMS ───────────────────────────────────────────────────────────────────

create type public.email_type as enum (
  'organization_invitation',
  'account_assistance',
  'activation_approved',
  'activation_rejected',
  'profile_review_requested',
  'support_acknowledgement',
  'notification_digest',
  'reliability_alert',
  'administrative_notice'
);

create type public.email_outbox_status as enum (
  'pending',
  'leased',
  'sent',
  'failed',
  'dead_letter'
);

create type public.email_delivery_status as enum (
  'attempted',
  'accepted',
  'rejected',
  'bounced',
  'deferred'
);

create type public.email_event_type as enum (
  'delivered',
  'opened',
  'clicked',
  'bounced',
  'complained',
  'unsubscribed',
  'deferred',
  'dropped'
);

create type public.email_failure_classification as enum (
  'invalid_recipient',
  'provider_error',
  'rate_limited',
  'template_error',
  'configuration_error',
  'blacklisted',
  'quota_exceeded',
  'unknown'
);

create type public.email_suppression_reason as enum (
  'bounce_permanent',
  'bounce_transient',
  'complaint',
  'unsubscribed',
  'admin_blocked'
);

-- ─── TABLES ───────────────────────────────────────────────────────────────────

-- email_templates: versioned, server-managed message definitions.
-- Templates use {{variable}} substitution only — no code execution.
create table public.email_templates (
  id                   uuid          primary key default gen_random_uuid(),
  template_key         text          not null,
  version              integer       not null default 1,
  email_type           public.email_type not null,
  subject_template     text          not null,
  text_body_template   text          not null,
  html_body_template   text          not null,
  is_active            boolean       not null default true,
  created_at           timestamptz   not null default now(),
  updated_at           timestamptz   not null default now(),
  constraint email_templates_key_version_unique unique (template_key, version)
);

-- email_outbox: durable delivery queue with leasing and retry management.
create table public.email_outbox (
  id                       uuid                              primary key default gen_random_uuid(),
  idempotency_key          text                              not null unique,
  email_type               public.email_type                 not null,
  template_key             text                              not null,
  recipient_email          text                              not null,
  recipient_name           text,
  reply_to                 text,
  organization_id          uuid                              references public.organizations(id),
  location_id              uuid                              references public.locations(id),
  actor_user_id            uuid,
  template_variables       jsonb                             not null default '{}',
  status                   public.email_outbox_status        not null default 'pending',
  attempt_count            integer                           not null default 0,
  max_attempts             integer                           not null default 5,
  leased_until             timestamptz,
  lease_token              uuid,
  last_error               text,
  last_attempted_at        timestamptz,
  next_attempt_at          timestamptz                       not null default now(),
  sent_at                  timestamptz,
  dead_lettered_at         timestamptz,
  failure_classification   public.email_failure_classification,
  metadata                 jsonb                             not null default '{}',
  created_at               timestamptz                       not null default now(),
  updated_at               timestamptz                       not null default now()
);

-- email_deliveries: one record per send attempt, keyed to the outbox item.
create table public.email_deliveries (
  id                  uuid                          primary key default gen_random_uuid(),
  outbox_id           uuid                          not null references public.email_outbox(id),
  attempt_number      integer                       not null,
  provider_name       text,
  provider_message_id text,
  status              public.email_delivery_status  not null,
  error_message       text,
  error_code          text,
  response_metadata   jsonb,
  attempted_at        timestamptz                   not null default now()
);

-- email_events: provider webhook callbacks (opens, bounces, complaints).
create table public.email_events (
  id                  uuid                      primary key default gen_random_uuid(),
  outbox_id           uuid                      references public.email_outbox(id),
  delivery_id         uuid                      references public.email_deliveries(id),
  provider_name       text                      not null,
  provider_message_id text,
  event_type          public.email_event_type   not null,
  event_data          jsonb                     not null default '{}',
  occurred_at         timestamptz               not null,
  received_at         timestamptz               not null default now()
);

-- email_suppressions: permanent and transient suppression list.
-- Hard bounces, complaints, and opt-outs are recorded here.
-- The dispatch layer checks this table before attempting delivery.
create table public.email_suppressions (
  id               uuid                              primary key default gen_random_uuid(),
  email_address    text                              not null,
  reason           public.email_suppression_reason   not null,
  source_event_id  uuid                              references public.email_events(id),
  notes            text,
  created_at       timestamptz                       not null default now(),
  constraint email_suppressions_unique unique (email_address, reason)
);

-- ─── INDEXES ──────────────────────────────────────────────────────────────────

create index email_outbox_pending_idx
  on public.email_outbox (next_attempt_at, status)
  where status = 'pending';

create index email_outbox_organization_idx
  on public.email_outbox (organization_id)
  where organization_id is not null;

create index email_deliveries_outbox_idx
  on public.email_deliveries (outbox_id);

create index email_events_provider_message_idx
  on public.email_events (provider_name, provider_message_id)
  where provider_message_id is not null;

create index email_suppressions_email_idx
  on public.email_suppressions (email_address);

-- ─── ROW LEVEL SECURITY ───────────────────────────────────────────────────────
-- Email tables are internal operational infrastructure.
-- Customers have no access. Platform admin roles have read access.
-- All writes go through security-definer RPCs using service role.

alter table public.email_templates enable row level security;
alter table public.email_outbox enable row level security;
alter table public.email_deliveries enable row level security;
alter table public.email_events enable row level security;
alter table public.email_suppressions enable row level security;

create policy "Platform admins read email_templates"
  on public.email_templates for select
  using (public.has_platform_role(array['platform_admin','operations','support']::public.platform_role[]));

create policy "Platform admins read email_outbox"
  on public.email_outbox for select
  using (public.has_platform_role(array['platform_admin','operations','support']::public.platform_role[]));

create policy "Platform admins read email_deliveries"
  on public.email_deliveries for select
  using (public.has_platform_role(array['platform_admin','operations','support']::public.platform_role[]));

create policy "Platform admins read email_events"
  on public.email_events for select
  using (public.has_platform_role(array['platform_admin','operations','support']::public.platform_role[]));

create policy "Platform admins read email_suppressions"
  on public.email_suppressions for select
  using (public.has_platform_role(array['platform_admin','operations','support']::public.platform_role[]));

-- ─── RPCS ─────────────────────────────────────────────────────────────────────

-- enqueue_email: insert into outbox with full idempotency and audit.
create or replace function public.enqueue_email(
  p_idempotency_key     text,
  p_email_type          public.email_type,
  p_template_key        text,
  p_recipient_email     text,
  p_recipient_name      text       default null,
  p_reply_to            text       default null,
  p_organization_id     uuid       default null,
  p_location_id         uuid       default null,
  p_actor_user_id       uuid       default null,
  p_template_variables  jsonb      default '{}',
  p_metadata            jsonb      default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_outbox_id    uuid;
  v_masked_email text;
begin
  if p_idempotency_key is null or trim(p_idempotency_key) = '' then
    raise exception 'idempotency_key is required';
  end if;
  if p_recipient_email is null or p_recipient_email not like '%@%' then
    raise exception 'valid recipient_email is required';
  end if;
  if not exists (
    select 1 from public.email_templates
    where template_key = p_template_key and is_active = true
  ) then
    raise exception 'no active template found for key: %', p_template_key;
  end if;

  insert into public.email_outbox (
    idempotency_key, email_type, template_key,
    recipient_email, recipient_name, reply_to,
    organization_id, location_id, actor_user_id,
    template_variables, metadata
  )
  values (
    p_idempotency_key, p_email_type, p_template_key,
    lower(p_recipient_email), p_recipient_name, p_reply_to,
    p_organization_id, p_location_id, p_actor_user_id,
    coalesce(p_template_variables, '{}'), coalesce(p_metadata, '{}')
  )
  on conflict (idempotency_key) do nothing
  returning id into v_outbox_id;

  -- Return the existing ID if the key already existed (idempotent re-enqueue)
  if v_outbox_id is null then
    select id into v_outbox_id
    from public.email_outbox
    where idempotency_key = p_idempotency_key;
    return v_outbox_id;
  end if;

  -- Mask email for audit privacy: show first char + domain only
  v_masked_email := left(p_recipient_email, 1) || '***@' ||
    split_part(lower(p_recipient_email), '@', 2);

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id,
    action, entity_type, entity_id, metadata
  ) values (
    p_organization_id, p_location_id, p_actor_user_id,
    'email.enqueued', 'email_outbox', v_outbox_id,
    jsonb_build_object(
      'email_type',        p_email_type,
      'template_key',      p_template_key,
      'recipient_masked',  v_masked_email,
      'idempotency_key',   p_idempotency_key
    )
  );

  return v_outbox_id;
end;
$$;

-- claim_email_batch: atomically lease pending items for the worker.
-- Uses FOR UPDATE SKIP LOCKED to support concurrent workers safely.
create or replace function public.claim_email_batch(
  p_batch_size     integer default 10,
  p_lease_seconds  integer default 300
)
returns setof public.email_outbox
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lease_token  uuid        := gen_random_uuid();
  v_leased_until timestamptz := now() + (p_lease_seconds || ' seconds')::interval;
begin
  return query
  update public.email_outbox
  set
    status        = 'leased',
    leased_until  = v_leased_until,
    lease_token   = v_lease_token,
    updated_at    = now()
  where id in (
    select id from public.email_outbox
    where status = 'pending'
      and next_attempt_at <= now()
    order by next_attempt_at
    limit p_batch_size
    for update skip locked
  )
  returning *;
end;
$$;

-- release_expired_email_leases: reclaim stale leases back to pending.
-- Called at the start of each worker run.
create or replace function public.release_expired_email_leases()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.email_outbox
  set
    status        = 'pending',
    leased_until  = null,
    lease_token   = null,
    updated_at    = now()
  where status = 'leased'
    and leased_until < now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- mark_email_sent: record successful delivery and write audit.
create or replace function public.mark_email_sent(
  p_outbox_id           uuid,
  p_lease_token         uuid,
  p_provider_name       text,
  p_provider_message_id text  default null,
  p_response_metadata   jsonb default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.email_outbox;
begin
  select * into v_item
  from public.email_outbox
  where id = p_outbox_id
  for update;

  if v_item.id is null then
    raise exception 'email outbox item not found: %', p_outbox_id;
  end if;
  if v_item.lease_token is distinct from p_lease_token then
    raise exception 'lease token mismatch for item: %', p_outbox_id;
  end if;
  if v_item.status <> 'leased' then
    raise exception 'item is not in leased state: %', v_item.status;
  end if;

  update public.email_outbox set
    status                 = 'sent',
    sent_at                = now(),
    leased_until           = null,
    lease_token            = null,
    last_attempted_at      = now(),
    failure_classification = null,
    last_error             = null,
    updated_at             = now()
  where id = p_outbox_id;

  insert into public.email_deliveries (
    outbox_id, attempt_number, provider_name,
    provider_message_id, status, response_metadata
  ) values (
    p_outbox_id, v_item.attempt_count + 1,
    p_provider_name, p_provider_message_id,
    'accepted', p_response_metadata
  );

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id,
    action, entity_type, entity_id, metadata
  ) values (
    v_item.organization_id, v_item.location_id, v_item.actor_user_id,
    'email.sent', 'email_outbox', p_outbox_id,
    jsonb_build_object(
      'email_type',          v_item.email_type,
      'provider_name',       p_provider_name,
      'provider_message_id', p_provider_message_id,
      'attempt_count',       v_item.attempt_count + 1
    )
  );
end;
$$;

-- mark_email_failed: record failure, apply exponential backoff, dead-letter if exhausted.
-- Non-retryable classifications (invalid_recipient, template_error, etc.) go to dead_letter immediately.
create or replace function public.mark_email_failed(
  p_outbox_id               uuid,
  p_lease_token             uuid,
  p_error_message           text,
  p_error_code              text                               default null,
  p_failure_classification  public.email_failure_classification default 'unknown',
  p_provider_name           text                               default null,
  p_response_metadata       jsonb                              default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item            public.email_outbox;
  v_new_count       integer;
  v_next_attempt_at timestamptz;
  v_new_status      public.email_outbox_status;
begin
  select * into v_item
  from public.email_outbox
  where id = p_outbox_id
  for update;

  if v_item.id is null then
    raise exception 'email outbox item not found: %', p_outbox_id;
  end if;
  if v_item.lease_token is distinct from p_lease_token then
    raise exception 'lease token mismatch for item: %', p_outbox_id;
  end if;
  if v_item.status <> 'leased' then
    raise exception 'item is not in leased state: %', v_item.status;
  end if;

  v_new_count := v_item.attempt_count + 1;

  -- Dead-letter immediately on non-retryable classifications or attempt exhaustion
  if v_new_count >= v_item.max_attempts
    or p_failure_classification in (
      'invalid_recipient', 'blacklisted', 'template_error', 'configuration_error'
    )
  then
    v_new_status      := 'dead_letter';
    v_next_attempt_at := null;
  else
    v_new_status      := 'pending';
    -- Exponential backoff: 2m → 10m → 30m → 2h → 6h
    v_next_attempt_at := case v_new_count
      when 1 then now() + interval '2 minutes'
      when 2 then now() + interval '10 minutes'
      when 3 then now() + interval '30 minutes'
      when 4 then now() + interval '2 hours'
      else        now() + interval '6 hours'
    end;
  end if;

  update public.email_outbox set
    status                 = v_new_status,
    attempt_count          = v_new_count,
    last_error             = p_error_message,
    last_attempted_at      = now(),
    next_attempt_at        = coalesce(v_next_attempt_at, next_attempt_at),
    leased_until           = null,
    lease_token            = null,
    failure_classification = p_failure_classification,
    dead_lettered_at       = case when v_new_status = 'dead_letter' then now() else null end,
    updated_at             = now()
  where id = p_outbox_id;

  insert into public.email_deliveries (
    outbox_id, attempt_number, provider_name,
    status, error_message, error_code, response_metadata
  ) values (
    p_outbox_id, v_new_count, p_provider_name,
    'rejected', p_error_message, p_error_code, p_response_metadata
  );

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id,
    action, entity_type, entity_id, metadata
  ) values (
    v_item.organization_id, v_item.location_id, v_item.actor_user_id,
    case when v_new_status = 'dead_letter'
      then 'email.dead_lettered'
      else 'email.failed'
    end,
    'email_outbox', p_outbox_id,
    jsonb_build_object(
      'email_type',             v_item.email_type,
      'attempt_count',          v_new_count,
      'failure_classification', p_failure_classification,
      'error_message',          p_error_message,
      'provider_name',          p_provider_name,
      'new_status',             v_new_status
    )
  );
end;
$$;

-- record_email_event: store provider webhook callbacks; auto-suppress on bounce/complaint.
create or replace function public.record_email_event(
  p_provider_name        text,
  p_provider_message_id  text,
  p_event_type           public.email_event_type,
  p_event_data           jsonb       default '{}',
  p_occurred_at          timestamptz default now()
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_outbox_id    uuid;
  v_delivery_id  uuid;
  v_event_id     uuid;
  v_recipient    text;
  v_reason       public.email_suppression_reason;
begin
  -- Attempt to correlate with an outbox item via provider_message_id
  select ed.outbox_id, ed.id
  into v_outbox_id, v_delivery_id
  from public.email_deliveries ed
  where ed.provider_name        = p_provider_name
    and ed.provider_message_id  = p_provider_message_id
  order by ed.attempted_at desc
  limit 1;

  insert into public.email_events (
    outbox_id, delivery_id, provider_name,
    provider_message_id, event_type, event_data, occurred_at
  ) values (
    v_outbox_id, v_delivery_id, p_provider_name,
    p_provider_message_id, p_event_type, coalesce(p_event_data, '{}'), p_occurred_at
  )
  returning id into v_event_id;

  -- Auto-suppress on permanent bounce or spam complaint
  if p_event_type in ('bounced', 'complained') and v_outbox_id is not null then
    select recipient_email into v_recipient
    from public.email_outbox where id = v_outbox_id;

    v_reason := case p_event_type
      when 'bounced'    then 'bounce_permanent'
      when 'complained' then 'complaint'
    end;

    insert into public.email_suppressions (email_address, reason, source_event_id)
    values (v_recipient, v_reason, v_event_id)
    on conflict (email_address, reason) do nothing;

    insert into public.audit_logs (
      organization_id, location_id, actor_user_id,
      action, entity_type, entity_id, metadata
    )
    select
      eo.organization_id, eo.location_id, null,
      'email.suppressed', 'email_outbox', eo.id,
      jsonb_build_object(
        'reason',        v_reason,
        'event_type',    p_event_type,
        'provider_name', p_provider_name
      )
    from public.email_outbox eo
    where eo.id = v_outbox_id;
  end if;

  return v_event_id;
end;
$$;

-- replay_dead_letter_email: admin capability to re-queue a dead-lettered item
-- with a new idempotency key, preserving the original template variables.
create or replace function public.replay_dead_letter_email(
  p_outbox_id  uuid,
  p_reason     text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item    public.email_outbox;
  v_new_key text;
  v_new_id  uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.has_platform_role(
    array['platform_admin','operations']::public.platform_role[]
  ) then
    raise exception 'Platform role required: platform_admin or operations';
  end if;

  select * into v_item from public.email_outbox
  where id = p_outbox_id for update;

  if v_item.id is null then raise exception 'Email outbox item not found'; end if;
  if v_item.status <> 'dead_letter' then
    raise exception 'Only dead_letter items can be replayed; current status: %', v_item.status;
  end if;

  v_new_key := v_item.idempotency_key || ':replay:' || extract(epoch from now())::bigint;

  insert into public.email_outbox (
    idempotency_key, email_type, template_key,
    recipient_email, recipient_name, reply_to,
    organization_id, location_id, actor_user_id,
    template_variables, metadata, next_attempt_at, status
  ) values (
    v_new_key, v_item.email_type, v_item.template_key,
    v_item.recipient_email, v_item.recipient_name, v_item.reply_to,
    v_item.organization_id, v_item.location_id, v_item.actor_user_id,
    v_item.template_variables,
    v_item.metadata || jsonb_build_object('replayed_from', p_outbox_id),
    now(), 'pending'
  )
  returning id into v_new_id;

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id,
    action, entity_type, entity_id, metadata
  ) values (
    v_item.organization_id, v_item.location_id, auth.uid(),
    'email.replayed', 'email_outbox', p_outbox_id,
    jsonb_build_object(
      'new_outbox_id', v_new_id,
      'reason',        p_reason
    )
  );

  return v_new_id;
end;
$$;

-- get_email_queue_metrics: admin queue health snapshot.
create or replace function public.get_email_queue_metrics()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.has_platform_role(
    array['platform_admin','operations','support']::public.platform_role[]
  ) then
    raise exception 'Platform role required';
  end if;

  select jsonb_build_object(
    'pending',       count(*) filter (where status = 'pending'),
    'leased',        count(*) filter (where status = 'leased'),
    'sent',          count(*) filter (where status = 'sent'),
    'dead_letter',   count(*) filter (where status = 'dead_letter'),
    'total',         count(*),
    'suppressions',  (select count(*) from public.email_suppressions)
  ) into v_result
  from public.email_outbox;

  return v_result;
end;
$$;

-- ─── TEMPLATE SEED DATA ───────────────────────────────────────────────────────
-- All templates use {{variable}} substitution only.
-- Platform engineers manage template content; no customer-controlled input is rendered.

insert into public.email_templates
  (template_key, version, email_type, subject_template, text_body_template, html_body_template)
values

(
  'organization_invitation', 1, 'organization_invitation',
  'You''ve been invited to join {{organization_name}}',
  E'You have been invited to join {{organization_name}} on the Business AI platform.\n\nTo accept this invitation:\n{{invitation_url}}\n\nThis invitation expires on {{expires_at}}.\n\nIf you did not expect this invitation, you can safely ignore this email.\n\nBusiness AI Platform',
  '<p>You have been invited to join <strong>{{organization_name}}</strong> on the Business AI platform.</p><p><a href="{{invitation_url}}">Accept Invitation</a></p><p>This invitation expires on {{expires_at}}.</p><p>If you did not expect this invitation, you can safely ignore this email.</p><p>Business AI Platform</p>'
),

(
  'account_assistance', 1, 'account_assistance',
  'Your Business AI account access link',
  E'You requested access to your Business AI account.\n\nClick the link below to continue:\n{{action_url}}\n\nThis link expires on {{expires_at}}.\n\nIf you did not request this, please ignore this email. Your account remains secure.\n\nBusiness AI Platform',
  '<p>You requested access to your Business AI account.</p><p><a href="{{action_url}}">Access My Account</a></p><p>This link expires on <strong>{{expires_at}}</strong>.</p><p>If you did not request this, please ignore this email. Your account remains secure.</p><p>Business AI Platform</p>'
),

(
  'activation_approved', 1, 'activation_approved',
  '{{location_name}} is approved for activation',
  E'Great news. {{location_name}} for {{organization_name}} has been approved and is ready for activation.\n\nLog in to your dashboard to review the details:\n{{dashboard_url}}\n\nBusiness AI Platform',
  '<p>Great news. <strong>{{location_name}}</strong> for <strong>{{organization_name}}</strong> has been approved and is ready for activation.</p><p><a href="{{dashboard_url}}">Open Dashboard</a></p><p>Business AI Platform</p>'
),

(
  'activation_rejected', 1, 'activation_rejected',
  'Activation review update for {{location_name}}',
  E'We have completed the activation review for {{location_name}} and have items that need your attention before we can proceed.\n\nReason: {{reason}}\n\nPlease visit your activation page to review and address the feedback:\n{{support_url}}\n\nIf you have questions, please contact our support team.\n\nBusiness AI Platform',
  '<p>We have completed the activation review for <strong>{{location_name}}</strong> and have items that need your attention before we can proceed.</p><p><strong>Reason:</strong> {{reason}}</p><p><a href="{{support_url}}">View Activation Details</a></p><p>If you have questions, please contact our support team.</p><p>Business AI Platform</p>'
),

(
  'profile_review_requested', 1, 'profile_review_requested',
  'Profile review requested for {{location_name}}',
  E'A profile review has been requested for {{location_name}} at {{organization_name}}.\n\nReviewer: {{reviewer_name}}\n\nPlease log in to review the profile:\n{{review_url}}\n\nBusiness AI Platform',
  '<p>A profile review has been requested for <strong>{{location_name}}</strong> at <strong>{{organization_name}}</strong>.</p><p>Reviewer: {{reviewer_name}}</p><p><a href="{{review_url}}">Review Profile</a></p><p>Business AI Platform</p>'
),

(
  'support_acknowledgement', 1, 'support_acknowledgement',
  'Support request received: {{ticket_subject}}',
  E'We have received your support request.\n\nSubject: {{ticket_subject}}\nReference: {{ticket_id}}\n\nOur team will review your request and respond as soon as possible.\n\nTrack the status of your request here:\n{{status_url}}\n\nBusiness AI Platform',
  '<p>We have received your support request.</p><p><strong>Subject:</strong> {{ticket_subject}}<br><strong>Reference:</strong> {{ticket_id}}</p><p>Our team will review your request and respond as soon as possible.</p><p><a href="{{status_url}}">Track Request Status</a></p><p>Business AI Platform</p>'
),

(
  'notification_digest', 1, 'notification_digest',
  '{{notification_count}} notifications for {{location_name}}',
  E'You have {{notification_count}} unreviewed notification(s) for {{location_name}} during {{period}}.\n\nLog in to review them:\n{{dashboard_url}}\n\nBusiness AI Platform',
  '<p>You have <strong>{{notification_count}}</strong> unreviewed notification(s) for <strong>{{location_name}}</strong> during <strong>{{period}}</strong>.</p><p><a href="{{dashboard_url}}">Review Notifications</a></p><p>Business AI Platform</p>'
),

(
  'reliability_alert', 1, 'reliability_alert',
  '[{{severity}}] Reliability event: {{event_summary}}',
  E'RELIABILITY ALERT\n\nSeverity: {{severity}}\nSummary: {{event_summary}}\nDetected: {{detected_at}}\n\nReview this event in the admin portal:\n{{admin_url}}\n\nBusiness AI Platform - Operations',
  '<p><strong>RELIABILITY ALERT</strong></p><p><strong>Severity:</strong> {{severity}}<br><strong>Summary:</strong> {{event_summary}}<br><strong>Detected:</strong> {{detected_at}}</p><p><a href="{{admin_url}}">Review in Admin Portal</a></p><p>Business AI Platform - Operations</p>'
),

(
  'administrative_notice', 1, 'administrative_notice',
  '{{subject_line}}',
  E'{{body_text}}\n\n{{action_url}}\n\nBusiness AI Platform',
  '<p>{{body_text}}</p><p><a href="{{action_url}}">{{action_label}}</a></p><p>Business AI Platform</p>'
);
