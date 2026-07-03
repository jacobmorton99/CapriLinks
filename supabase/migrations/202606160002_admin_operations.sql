-- Admin operational RPCs: support ticket status, reliability event status.
-- Both require a platform role via has_platform_role. Both audit the mutation.

-- ─── SUPPORT TICKET ───────────────────────────────────────────────────────────

create or replace function public.admin_update_support_ticket(
  target_ticket_id  uuid,
  new_status        public.support_ticket_status,
  resolution_notes  text default null
)
returns public.support_tickets
language plpgsql
security definer
set search_path = public
as $$
declare
  ticket public.support_tickets;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  if not public.has_platform_role(
    array['platform_admin','operations','support']::public.platform_role[]
  ) then
    raise exception 'Platform role required: platform_admin, operations, or support';
  end if;

  select * into ticket from public.support_tickets
    where id = target_ticket_id for update;
  if ticket.id is null then raise exception 'Support ticket not found'; end if;

  update public.support_tickets set
    status      = new_status,
    resolved_at = case when new_status in ('resolved', 'closed') then now() else resolved_at end,
    updated_at  = now()
  where id = target_ticket_id
  returning * into ticket;

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id,
    action, entity_type, entity_id, metadata
  ) values (
    ticket.organization_id, ticket.location_id, auth.uid(),
    'support_ticket.status_updated', 'support_ticket', ticket.id,
    jsonb_build_object(
      'status',           new_status,
      'resolution_notes', resolution_notes
    )
  );

  return ticket;
end;
$$;

-- ─── RELIABILITY EVENT ────────────────────────────────────────────────────────

create or replace function public.admin_update_reliability_event(
  target_event_id uuid,
  new_status      public.reliability_event_status
)
returns public.reliability_events
language plpgsql
security definer
set search_path = public
as $$
declare
  ev public.reliability_events;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  if not public.has_platform_role(
    array['platform_admin','operations','support']::public.platform_role[]
  ) then
    raise exception 'Platform role required: platform_admin, operations, or support';
  end if;

  select * into ev from public.reliability_events
    where id = target_event_id for update;
  if ev.id is null then raise exception 'Reliability event not found'; end if;

  update public.reliability_events set
    status      = new_status,
    resolved_at = case when new_status = 'resolved' then now() else resolved_at end,
    updated_at  = now()
  where id = target_event_id
  returning * into ev;

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id,
    action, entity_type, entity_id, metadata
  ) values (
    ev.organization_id, ev.location_id, auth.uid(),
    'reliability_event.status_updated', 'reliability_event', ev.id,
    jsonb_build_object('status', new_status)
  );

  return ev;
end;
$$;
