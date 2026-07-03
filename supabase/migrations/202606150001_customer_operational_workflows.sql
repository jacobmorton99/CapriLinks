-- Customer operational workflow RPCs: leads, tasks, bulk notification review.
-- Each RPC validates capability via has_organization_capability, writes audit_logs.
-- Follows the same security-definer + search_path pattern as existing RPCs.

-- ─── LEADS ───────────────────────────────────────────────────────────────────

create or replace function public.create_lead(
  target_location_id uuid,
  lead_name          text,
  lead_source        text,
  lead_stage         public.lead_stage      default 'new',
  lead_estimated_value numeric              default null,
  lead_next_step     text                   default null
)
returns public.leads
language plpgsql
security definer
set search_path = public
as $$
declare
  loc      public.locations;
  new_lead public.leads;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into loc from public.locations where id = target_location_id;
  if loc.id is null then raise exception 'Location not found'; end if;

  if not public.has_organization_capability(
    loc.organization_id, target_location_id, 'manage_leads'
  ) then
    raise exception 'Manage leads capability required';
  end if;

  if trim(lead_name) = '' then raise exception 'Lead name is required'; end if;
  if trim(lead_source) = '' then raise exception 'Lead source is required'; end if;

  insert into public.leads (
    organization_id, location_id, name, source, stage, estimated_value, next_step
  ) values (
    loc.organization_id,
    target_location_id,
    trim(lead_name),
    trim(lead_source),
    lead_stage,
    lead_estimated_value,
    nullif(trim(coalesce(lead_next_step, '')), '')
  )
  returning * into new_lead;

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id,
    action, entity_type, entity_id, metadata
  ) values (
    loc.organization_id, target_location_id, auth.uid(),
    'lead.created', 'lead', new_lead.id,
    jsonb_build_object(
      'name',   new_lead.name,
      'source', new_lead.source,
      'stage',  new_lead.stage
    )
  );

  return new_lead;
end;
$$;

create or replace function public.update_lead(
  target_lead_id       uuid,
  lead_name            text    default null,
  lead_source          text    default null,
  lead_stage           public.lead_stage  default null,
  lead_estimated_value numeric default null,
  lead_next_step       text    default null,
  lead_assigned_to     uuid    default null,
  clear_assigned_to    boolean default false,
  clear_estimated_value boolean default false,
  clear_next_step      boolean default false
)
returns public.leads
language plpgsql
security definer
set search_path = public
as $$
declare
  existing public.leads;
  updated  public.leads;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into existing from public.leads where id = target_lead_id for update;
  if existing.id is null then raise exception 'Lead not found'; end if;

  if not public.has_organization_capability(
    existing.organization_id, existing.location_id, 'manage_leads'
  ) then
    raise exception 'Manage leads capability required';
  end if;

  if lead_assigned_to is not null and not clear_assigned_to then
    if not exists (
      select 1 from public.organization_memberships
      where organization_id = existing.organization_id
        and user_id = lead_assigned_to
        and status = 'active'
    ) then
      raise exception 'Assigned user is not an active member of this organization';
    end if;
  end if;

  update public.leads set
    name            = coalesce(nullif(trim(lead_name), ''), name),
    source          = coalesce(nullif(trim(lead_source), ''), source),
    stage           = coalesce(lead_stage, stage),
    estimated_value = case
      when clear_estimated_value  then null
      when lead_estimated_value is not null then lead_estimated_value
      else estimated_value
    end,
    next_step       = case
      when clear_next_step        then null
      when lead_next_step is not null then nullif(trim(lead_next_step), '')
      else next_step
    end,
    assigned_to     = case
      when clear_assigned_to      then null
      when lead_assigned_to is not null then lead_assigned_to
      else assigned_to
    end,
    updated_at      = now()
  where id = target_lead_id
  returning * into updated;

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id,
    action, entity_type, entity_id, metadata
  ) values (
    existing.organization_id, existing.location_id, auth.uid(),
    'lead.updated', 'lead', target_lead_id,
    jsonb_build_object(
      'name',           updated.name,
      'stage',          updated.stage,
      'previous_stage', existing.stage
    )
  );

  return updated;
end;
$$;

-- ─── TASKS ───────────────────────────────────────────────────────────────────

create or replace function public.create_task(
  target_location_id uuid,
  task_title         text,
  task_priority      public.task_priority  default 'normal',
  task_due_at        timestamptz           default null,
  task_owner_label   text                  default null,
  task_lead_id       uuid                  default null
)
returns public.tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  loc      public.locations;
  new_task public.tasks;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into loc from public.locations where id = target_location_id;
  if loc.id is null then raise exception 'Location not found'; end if;

  if not public.has_organization_capability(
    loc.organization_id, target_location_id, 'manage_tasks'
  ) then
    raise exception 'Manage tasks capability required';
  end if;

  if trim(task_title) = '' then raise exception 'Task title is required'; end if;

  if task_lead_id is not null then
    if not exists (
      select 1 from public.leads
      where id = task_lead_id
        and organization_id = loc.organization_id
        and location_id = target_location_id
    ) then
      raise exception 'Lead not found in this location';
    end if;
  end if;

  insert into public.tasks (
    organization_id, location_id, title, priority,
    due_at, owner_label, lead_id, assigned_to
  ) values (
    loc.organization_id,
    target_location_id,
    trim(task_title),
    task_priority,
    task_due_at,
    nullif(trim(coalesce(task_owner_label, '')), ''),
    task_lead_id,
    auth.uid()
  )
  returning * into new_task;

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id,
    action, entity_type, entity_id, metadata
  ) values (
    loc.organization_id, target_location_id, auth.uid(),
    'task.created', 'task', new_task.id,
    jsonb_build_object(
      'title',    new_task.title,
      'priority', new_task.priority
    )
  );

  return new_task;
end;
$$;

create or replace function public.update_task(
  target_task_id    uuid,
  task_title        text                  default null,
  task_status       public.task_status    default null,
  task_priority     public.task_priority  default null,
  task_due_at       timestamptz           default null,
  task_owner_label  text                  default null,
  task_assigned_to  uuid                  default null,
  clear_assigned_to boolean               default false,
  clear_due_at      boolean               default false,
  clear_owner_label boolean               default false
)
returns public.tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  existing public.tasks;
  updated  public.tasks;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into existing from public.tasks where id = target_task_id for update;
  if existing.id is null then raise exception 'Task not found'; end if;

  if not public.has_organization_capability(
    existing.organization_id, existing.location_id, 'manage_tasks'
  ) then
    raise exception 'Manage tasks capability required';
  end if;

  if task_assigned_to is not null and not clear_assigned_to then
    if not exists (
      select 1 from public.organization_memberships
      where organization_id = existing.organization_id
        and user_id = task_assigned_to
        and status = 'active'
    ) then
      raise exception 'Assigned user is not an active member of this organization';
    end if;
  end if;

  update public.tasks set
    title       = coalesce(nullif(trim(task_title), ''), title),
    status      = coalesce(task_status, status),
    priority    = coalesce(task_priority, priority),
    due_at      = case
      when clear_due_at           then null
      when task_due_at is not null then task_due_at
      else due_at
    end,
    owner_label = case
      when clear_owner_label      then null
      when task_owner_label is not null then nullif(trim(task_owner_label), '')
      else owner_label
    end,
    assigned_to = case
      when clear_assigned_to      then null
      when task_assigned_to is not null then task_assigned_to
      else assigned_to
    end,
    updated_at  = now()
  where id = target_task_id
  returning * into updated;

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id,
    action, entity_type, entity_id, metadata
  ) values (
    existing.organization_id, existing.location_id, auth.uid(),
    'task.updated', 'task', target_task_id,
    jsonb_build_object(
      'title',           updated.title,
      'status',          updated.status,
      'previous_status', existing.status,
      'priority',        updated.priority
    )
  );

  return updated;
end;
$$;

-- ─── NOTIFICATIONS ────────────────────────────────────────────────────────────

create or replace function public.mark_all_notifications_reviewed(
  target_location_id uuid
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  loc          public.locations;
  rows_updated integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into loc from public.locations where id = target_location_id;
  if loc.id is null then raise exception 'Location not found'; end if;

  if not public.can_access_location(target_location_id) then
    raise exception 'Location access required';
  end if;

  update public.notifications
  set reviewed_at = now()
  where location_id   = target_location_id
    and reviewed_at   is null
    and (recipient_user_id is null or recipient_user_id = auth.uid());

  get diagnostics rows_updated = row_count;

  if rows_updated > 0 then
    insert into public.audit_logs (
      organization_id, location_id, actor_user_id,
      action, entity_type, entity_id, metadata
    ) values (
      loc.organization_id, target_location_id, auth.uid(),
      'notification.bulk_reviewed', 'location', target_location_id,
      jsonb_build_object('count', rows_updated)
    );
  end if;

  return rows_updated;
end;
$$;
