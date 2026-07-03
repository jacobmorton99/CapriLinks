-- Observability Foundation: provider-neutral event recording, health check snapshots,
-- alert events, queue metrics, and incident investigation support.
-- No external provider credentials required. Additive only.

-- ─── TABLES ───────────────────────────────────────────────────────────────────

-- Operational events worth persisting (warnings and above; not every log line).
-- High-frequency debug/info output goes to structured console logs only.
create table public.observability_events (
  id          uuid        primary key default gen_random_uuid(),
  event_type  text        not null,
  severity    text        not null,
  source      text        not null,
  message     text        not null,
  context     jsonb       not null default '{}',
  organization_id uuid    references public.organizations(id) on delete set null,
  location_id uuid        references public.locations(id) on delete set null,
  trace_id    text,
  created_at  timestamptz not null default now(),
  constraint observability_events_severity_check check (
    severity in ('debug','info','warning','error','critical')
  ),
  constraint observability_events_source_check check (nullif(trim(source), '') is not null),
  constraint observability_events_message_check check (nullif(trim(message), '') is not null)
);

-- Periodic health check snapshots for trend analysis and admin visibility.
create table public.health_check_snapshots (
  id          uuid        primary key default gen_random_uuid(),
  check_name  text        not null,
  status      public.health_status not null,
  message     text,
  details     jsonb       not null default '{}',
  checked_at  timestamptz not null default now(),
  constraint health_check_snapshots_name_check check (nullif(trim(check_name), '') is not null)
);

-- Alert events fired when queue or operational thresholds are breached.
create table public.alert_events (
  id          uuid        primary key default gen_random_uuid(),
  alert_key   text        not null,
  severity    text        not null,
  title       text        not null,
  description text        not null,
  context     jsonb       not null default '{}',
  resolved_at timestamptz,
  resolved_by uuid        references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  constraint alert_events_severity_check check (severity in ('warning','error','critical')),
  constraint alert_events_key_check check (nullif(trim(alert_key), '') is not null),
  constraint alert_events_resolved_check check (
    (resolved_at is null and resolved_by is null)
    or (resolved_at is not null and resolved_by is not null)
  )
);

-- ─── INDEXES ──────────────────────────────────────────────────────────────────

create index observability_events_severity_created_idx
  on public.observability_events(severity, created_at desc);
create index observability_events_source_created_idx
  on public.observability_events(source, created_at desc);
create index observability_events_org_created_idx
  on public.observability_events(organization_id, created_at desc)
  where organization_id is not null;
create index observability_events_trace_idx
  on public.observability_events(trace_id)
  where trace_id is not null;

create index health_check_snapshots_name_checked_idx
  on public.health_check_snapshots(check_name, checked_at desc);

create index alert_events_key_created_idx
  on public.alert_events(alert_key, created_at desc);
create index alert_events_open_idx
  on public.alert_events(created_at desc)
  where resolved_at is null;

-- ─── RLS ──────────────────────────────────────────────────────────────────────

alter table public.observability_events enable row level security;
alter table public.health_check_snapshots enable row level security;
alter table public.alert_events enable row level security;

revoke all privileges on public.observability_events from authenticated;
revoke all privileges on public.health_check_snapshots from authenticated;
revoke all privileges on public.alert_events from authenticated;
grant all privileges on public.observability_events to service_role;
grant all privileges on public.health_check_snapshots to service_role;
grant all privileges on public.alert_events to service_role;

create policy observability_events_platform_read on public.observability_events
  for select using (public.has_platform_role(
    array['platform_admin','operations','support','analyst']::public.platform_role[]
  ));

create policy health_check_snapshots_platform_read on public.health_check_snapshots
  for select using (public.has_platform_role(
    array['platform_admin','operations','support','analyst']::public.platform_role[]
  ));

create policy alert_events_platform_read on public.alert_events
  for select using (public.has_platform_role(
    array['platform_admin','operations','support','analyst']::public.platform_role[]
  ));

-- ─── RPCs ─────────────────────────────────────────────────────────────────────

-- record_observability_event: persist a platform operational event.
-- Called by service_role (workers, cron) or platform operators.
create or replace function public.record_observability_event(
  p_event_type   text,
  p_severity     text,
  p_source       text,
  p_message      text,
  p_context      jsonb    default '{}',
  p_organization_id uuid  default null,
  p_location_id  uuid     default null,
  p_trace_id     text     default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if auth.role() not in ('service_role') and not public.has_platform_role(
    array['platform_admin','operations','support']::public.platform_role[]
  ) then
    raise exception 'Service role or platform role required';
  end if;
  if p_severity not in ('debug','info','warning','error','critical') then
    raise exception 'Invalid severity: %', p_severity;
  end if;

  insert into public.observability_events
    (event_type, severity, source, message, context, organization_id, location_id, trace_id)
  values
    (p_event_type, p_severity, p_source, p_message,
     coalesce(p_context, '{}'), p_organization_id, p_location_id, p_trace_id)
  returning id into v_id;

  return v_id;
end;
$$;

-- get_communication_queue_metrics: communication outbox queue health snapshot.
-- Matches the shape of get_email_queue_metrics for uniform admin dashboards.
create or replace function public.get_communication_queue_metrics()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if auth.uid() is null and auth.role() <> 'service_role' then
    raise exception 'Authentication required';
  end if;
  if auth.role() <> 'service_role' and not public.has_platform_role(
    array['platform_admin','operations','support']::public.platform_role[]
  ) then
    raise exception 'Platform role required';
  end if;

  select jsonb_build_object(
    'pending',     count(*) filter (where status = 'pending'),
    'processing',  count(*) filter (where status = 'processing'),
    'processed',   count(*) filter (where status = 'processed'),
    'failed',      count(*) filter (where status = 'failed'),
    'dead_letter', count(*) filter (where status = 'dead_letter'),
    'total',       count(*)
  ) into v_result
  from public.communication_outbox;

  return v_result;
end;
$$;

-- get_platform_health_summary: combined queue health for admin health dashboard.
-- Returns email queue, communication queue, and top-level alert counts.
create or replace function public.get_platform_health_summary()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email_metrics     jsonb;
  v_comm_metrics      jsonb;
  v_open_alerts       integer;
  v_critical_alerts   integer;
  v_recent_errors     integer;
begin
  if auth.role() <> 'service_role' and not public.has_platform_role(
    array['platform_admin','operations','support','analyst']::public.platform_role[]
  ) then
    raise exception 'Platform role required';
  end if;

  select jsonb_build_object(
    'pending',      count(*) filter (where status = 'pending'),
    'leased',       count(*) filter (where status = 'leased'),
    'dead_letter',  count(*) filter (where status = 'dead_letter'),
    'suppressions', (select count(*) from public.email_suppressions)
  ) into v_email_metrics
  from public.email_outbox;

  select jsonb_build_object(
    'pending',     count(*) filter (where status = 'pending'),
    'processing',  count(*) filter (where status = 'processing'),
    'dead_letter', count(*) filter (where status = 'dead_letter')
  ) into v_comm_metrics
  from public.communication_outbox;

  select count(*) into v_open_alerts
  from public.alert_events where resolved_at is null;

  select count(*) into v_critical_alerts
  from public.alert_events where resolved_at is null and severity = 'critical';

  select count(*) into v_recent_errors
  from public.observability_events
  where severity in ('error','critical')
    and created_at > now() - interval '1 hour';

  return jsonb_build_object(
    'email_queue',           v_email_metrics,
    'communication_queue',   v_comm_metrics,
    'open_alerts',           v_open_alerts,
    'critical_alerts',       v_critical_alerts,
    'errors_last_hour',      v_recent_errors,
    'snapshot_at',           now()
  );
end;
$$;

-- record_health_check_snapshot: persist a health check result for trend analysis.
create or replace function public.record_health_check_snapshot(
  p_check_name text,
  p_status     public.health_status,
  p_message    text    default null,
  p_details    jsonb   default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if auth.role() <> 'service_role' and not public.has_platform_role(
    array['platform_admin','operations']::public.platform_role[]
  ) then
    raise exception 'Service role or platform operations required';
  end if;

  insert into public.health_check_snapshots (check_name, status, message, details)
  values (p_check_name, p_status, p_message, coalesce(p_details, '{}'))
  returning id into v_id;

  return v_id;
end;
$$;

-- record_alert_event: persist a fired alert threshold breach.
create or replace function public.record_alert_event(
  p_alert_key   text,
  p_severity    text,
  p_title       text,
  p_description text,
  p_context     jsonb default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if auth.role() <> 'service_role' and not public.has_platform_role(
    array['platform_admin','operations']::public.platform_role[]
  ) then
    raise exception 'Service role or platform operations required';
  end if;
  if p_severity not in ('warning','error','critical') then
    raise exception 'Invalid alert severity: %', p_severity;
  end if;

  insert into public.alert_events (alert_key, severity, title, description, context)
  values (p_alert_key, p_severity, p_title, p_description, coalesce(p_context, '{}'))
  returning id into v_id;

  insert into public.audit_logs (action, entity_type, entity_id, metadata)
  values ('alert.fired', 'alert_event', v_id,
    jsonb_build_object('alert_key', p_alert_key, 'severity', p_severity));

  return v_id;
end;
$$;

-- resolve_alert_event: mark an alert as resolved with an audit trail.
create or replace function public.resolve_alert_event(p_alert_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_alert public.alert_events;
begin
  if not public.has_platform_role(
    array['platform_admin','operations']::public.platform_role[]
  ) then
    raise exception 'Platform operations access required';
  end if;

  select * into v_alert from public.alert_events where id = p_alert_id for update;
  if v_alert.id is null then raise exception 'Alert event not found'; end if;
  if v_alert.resolved_at is not null then raise exception 'Alert is already resolved'; end if;

  update public.alert_events
  set resolved_at = now(), resolved_by = auth.uid()
  where id = p_alert_id;

  insert into public.audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'alert.resolved', 'alert_event', p_alert_id,
    jsonb_build_object('alert_key', v_alert.alert_key));
end;
$$;

-- get_recent_observability_events: paginated admin read of recorded events.
create or replace function public.get_recent_observability_events(
  p_limit          integer default 50,
  p_severity_filter text    default null
)
returns table (
  id              uuid,
  event_type      text,
  severity        text,
  source          text,
  message         text,
  context         jsonb,
  organization_id uuid,
  location_id     uuid,
  trace_id        text,
  created_at      timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_platform_role(
    array['platform_admin','operations','support','analyst']::public.platform_role[]
  ) then
    raise exception 'Platform role required';
  end if;

  return query
  select e.id, e.event_type, e.severity, e.source, e.message,
         e.context, e.organization_id, e.location_id, e.trace_id, e.created_at
  from public.observability_events e
  where (p_severity_filter is null or e.severity = p_severity_filter)
  order by e.created_at desc
  limit least(p_limit, 500);
end;
$$;

-- ─── GRANT / REVOKE ───────────────────────────────────────────────────────────

revoke all on function public.record_observability_event(text,text,text,text,jsonb,uuid,uuid,text) from public, anon;
revoke all on function public.get_communication_queue_metrics() from public, anon;
revoke all on function public.get_platform_health_summary() from public, anon;
revoke all on function public.record_health_check_snapshot(text,public.health_status,text,jsonb) from public, anon;
revoke all on function public.record_alert_event(text,text,text,text,jsonb) from public, anon;
revoke all on function public.resolve_alert_event(uuid) from public, anon;
revoke all on function public.get_recent_observability_events(integer,text) from public, anon;

grant execute on function public.record_observability_event(text,text,text,text,jsonb,uuid,uuid,text) to authenticated, service_role;
grant execute on function public.get_communication_queue_metrics() to authenticated, service_role;
grant execute on function public.get_platform_health_summary() to authenticated, service_role;
grant execute on function public.record_health_check_snapshot(text,public.health_status,text,jsonb) to authenticated, service_role;
grant execute on function public.record_alert_event(text,text,text,text,jsonb) to authenticated, service_role;
grant execute on function public.resolve_alert_event(uuid) to authenticated;
grant execute on function public.get_recent_observability_events(integer,text) to authenticated, service_role;
