-- Phone routing is separate from provider endpoint provisioning. An active
-- endpoint is not evidence that a customer's public number is forwarding, and
-- an arbitrary conversation is not evidence that required call scenarios pass.

create table public.phone_routing_setups (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null,
  environment_type text not null,
  provider_slug text,
  provider_name text,
  instruction_version text,
  instruction_source_url text,
  instruction_snapshot jsonb not null default '{}'::jsonb,
  forwarding_method text not null default 'unknown',
  destination_endpoint_id uuid,
  status text not null default 'needs_discovery',
  customer_notes text,
  rollback_instructions text,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint phone_routing_setups_location_unique unique (location_id),
  constraint phone_routing_setups_tenant_unique unique (id, organization_id, location_id),
  constraint phone_routing_setups_location_tenant_fk
    foreign key (location_id, organization_id)
    references public.locations(id, organization_id) on delete cascade,
  constraint phone_routing_setups_endpoint_tenant_fk
    foreign key (destination_endpoint_id, organization_id, location_id)
    references public.communication_endpoints(id, organization_id, location_id) on delete restrict,
  constraint phone_routing_setups_environment_check check (
    environment_type in (
      'mobile', 'landline', 'cable_fiber', 'cloud_phone',
      'on_prem_pbx_call_center', 'other_unsure'
    )
  ),
  constraint phone_routing_setups_method_check check (
    forwarding_method in (
      'conditional_no_answer', 'conditional_busy', 'conditional_unreachable',
      'cloud_phone_rule', 'pbx_route', 'sip_route', 'provider_support', 'unknown'
    )
  ),
  constraint phone_routing_setups_status_check check (
    status in (
      'needs_discovery', 'instructions_ready', 'customer_configuring',
      'verification_required', 'verified', 'blocked', 'rolled_back'
    )
  ),
  constraint phone_routing_setups_instruction_object_check
    check (jsonb_typeof(instruction_snapshot) = 'object')
);

create table public.phone_routing_verifications (
  id uuid primary key default gen_random_uuid(),
  phone_routing_setup_id uuid not null,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  location_id uuid not null,
  scenario text not null,
  status text not null default 'pending',
  evidence jsonb not null default '{}'::jsonb,
  notes text,
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint phone_routing_verifications_setup_scenario_unique
    unique (phone_routing_setup_id, scenario),
  constraint phone_routing_verifications_setup_tenant_fk
    foreign key (phone_routing_setup_id, organization_id, location_id)
    references public.phone_routing_setups(id, organization_id, location_id) on delete cascade,
  constraint phone_routing_verifications_scenario_check check (
    scenario in (
      'no_answer', 'busy', 'unreachable', 'human_transfer', 'caller_id',
      'voicemail_conflict', 'team_notification', 'lead_creation',
      'recording_disclosure', 'rollback'
    )
  ),
  constraint phone_routing_verifications_status_check check (
    status in ('pending', 'passed', 'failed', 'not_applicable')
  ),
  constraint phone_routing_verifications_evidence_object_check
    check (jsonb_typeof(evidence) = 'object'),
  constraint phone_routing_verifications_outcome_evidence_check check (
    status not in ('passed', 'failed') or evidence <> '{}'::jsonb
  ),
  constraint phone_routing_verifications_not_applicable_reason_check check (
    status <> 'not_applicable' or nullif(trim(coalesce(notes, '')), '') is not null
  )
);

create index phone_routing_setups_org_location_idx
  on public.phone_routing_setups (organization_id, location_id);
create index phone_routing_verifications_setup_idx
  on public.phone_routing_verifications (phone_routing_setup_id, scenario);

create trigger set_phone_routing_setups_updated_at
before update on public.phone_routing_setups
for each row execute function public.set_updated_at();

create trigger set_phone_routing_verifications_updated_at
before update on public.phone_routing_verifications
for each row execute function public.set_updated_at();

alter table public.phone_routing_setups enable row level security;
alter table public.phone_routing_verifications enable row level security;

create policy phone_routing_setups_select_accessible_location
on public.phone_routing_setups
for select to authenticated
using (public.can_access_location(location_id));

create policy phone_routing_verifications_select_accessible_location
on public.phone_routing_verifications
for select to authenticated
using (public.can_access_location(location_id));

-- A verified route is tied to one exact active phone endpoint. Material route
-- changes invalidate that readiness immediately instead of leaving a stale
-- verified flag after a number, provider account, channel, or status change.
create or replace function public.invalidate_phone_routing_on_endpoint_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  material_identity_changed boolean;
begin
  material_identity_changed := (
    old.normalized_address is distinct from new.normalized_address
    or old.provider_key is distinct from new.provider_key
    or old.provider_account_reference is distinct from new.provider_account_reference
    or old.channel is distinct from new.channel
  );

  if old.channel = 'phone' and (
    old.status is distinct from new.status
    or old.normalized_address is distinct from new.normalized_address
    or old.provider_key is distinct from new.provider_key
    or old.provider_account_reference is distinct from new.provider_account_reference
    or old.channel is distinct from new.channel
  ) then
    update public.phone_routing_setups setup
    set status = case
          when setup.status in ('blocked', 'rolled_back') then setup.status
          else 'verification_required'
        end,
        instruction_version = case
          when material_identity_changed then null else setup.instruction_version end,
        instruction_source_url = case
          when material_identity_changed then null else setup.instruction_source_url end,
        instruction_snapshot = case
          when material_identity_changed then '{}'::jsonb else setup.instruction_snapshot end,
        forwarding_method = case
          when material_identity_changed then 'unknown' else setup.forwarding_method end,
        rollback_instructions = case
          when material_identity_changed then null else setup.rollback_instructions end,
        updated_at = now()
    where setup.destination_endpoint_id = old.id;

    -- Verification evidence proves one exact endpoint state. Even a status
    -- cycle requires a fresh route test; identity changes additionally clear
    -- the versioned instruction/configuration snapshot above.
    delete from public.phone_routing_verifications verification
    using public.phone_routing_setups setup
    where verification.phone_routing_setup_id = setup.id
      and setup.destination_endpoint_id = old.id;
  end if;
  return new;
end;
$$;

drop trigger if exists invalidate_phone_routing_on_endpoint_change
  on public.communication_endpoints;
create trigger invalidate_phone_routing_on_endpoint_change
after update of status, normalized_address, provider_key, provider_account_reference, channel
on public.communication_endpoints
for each row execute function public.invalidate_phone_routing_on_endpoint_change();

revoke all on function public.invalidate_phone_routing_on_endpoint_change()
  from public, anon, authenticated;

-- Customers own environment/provider selection. They cannot mark routing as
-- verified or supply an operator-approved instruction snapshot.
create or replace function public.save_phone_routing_setup_selection(
  target_location_id uuid,
  selected_environment_type text,
  selected_provider_slug text default null,
  selected_provider_name text default null,
  notes text default null
)
returns public.phone_routing_setups
language plpgsql
security definer
set search_path = public
as $$
declare
  target_organization_id uuid;
  target_activation_status public.activation_status;
  saved public.phone_routing_setups;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not public.can_access_location(target_location_id) then
    raise exception 'Location access required';
  end if;
  if selected_environment_type not in (
    'mobile', 'landline', 'cable_fiber', 'cloud_phone',
    'on_prem_pbx_call_center', 'other_unsure'
  ) then
    raise exception 'Unsupported phone environment';
  end if;
  if selected_provider_slug is not null
     and selected_provider_slug !~ '^[a-z0-9][a-z0-9_-]{0,79}$' then
    raise exception 'Provider identifier is invalid';
  end if;

  select organization_id into target_organization_id
  from public.locations
  where id = target_location_id and is_active = true;
  if target_organization_id is null then
    raise exception 'Active location not found';
  end if;
  if not public.has_org_role(
    target_organization_id,
    array['owner', 'admin', 'manager']::public.organization_role[]
  ) then
    raise exception 'Phone setup edit access required';
  end if;
  -- Activation locks this row before locking phone setup. Use the same order so
  -- a customer change cannot race a go-live transaction after its evidence
  -- check and invalidate the route that was just activated.
  select activation.status into target_activation_status
  from public.managed_activations activation
  where activation.location_id = target_location_id
  for update;
  if target_activation_status = 'live' then
    raise exception 'Phone routing changes for a live location require CapriLinks support';
  end if;

  insert into public.phone_routing_setups (
    organization_id, location_id, environment_type, provider_slug,
    provider_name, customer_notes, created_by, updated_by
  ) values (
    target_organization_id,
    target_location_id,
    selected_environment_type,
    nullif(trim(selected_provider_slug), ''),
    nullif(trim(selected_provider_name), ''),
    nullif(trim(notes), ''),
    auth.uid(),
    auth.uid()
  )
  on conflict (location_id) do update
    set environment_type = excluded.environment_type,
        provider_slug = excluded.provider_slug,
        provider_name = excluded.provider_name,
        customer_notes = excluded.customer_notes,
        updated_by = auth.uid(),
        status = case
          when phone_routing_setups.environment_type is distinct from excluded.environment_type
            or phone_routing_setups.provider_slug is distinct from excluded.provider_slug
            or phone_routing_setups.provider_name is distinct from excluded.provider_name
          then 'needs_discovery'
          else phone_routing_setups.status
        end,
        instruction_version = case
          when phone_routing_setups.environment_type is distinct from excluded.environment_type
            or phone_routing_setups.provider_slug is distinct from excluded.provider_slug
            or phone_routing_setups.provider_name is distinct from excluded.provider_name
          then null else phone_routing_setups.instruction_version end,
        instruction_source_url = case
          when phone_routing_setups.environment_type is distinct from excluded.environment_type
            or phone_routing_setups.provider_slug is distinct from excluded.provider_slug
            or phone_routing_setups.provider_name is distinct from excluded.provider_name
          then null else phone_routing_setups.instruction_source_url end,
        instruction_snapshot = case
          when phone_routing_setups.environment_type is distinct from excluded.environment_type
            or phone_routing_setups.provider_slug is distinct from excluded.provider_slug
            or phone_routing_setups.provider_name is distinct from excluded.provider_name
          then '{}'::jsonb else phone_routing_setups.instruction_snapshot end,
        forwarding_method = case
          when phone_routing_setups.environment_type is distinct from excluded.environment_type
            or phone_routing_setups.provider_slug is distinct from excluded.provider_slug
            or phone_routing_setups.provider_name is distinct from excluded.provider_name
          then 'unknown' else phone_routing_setups.forwarding_method end,
        rollback_instructions = case
          when phone_routing_setups.environment_type is distinct from excluded.environment_type
            or phone_routing_setups.provider_slug is distinct from excluded.provider_slug
            or phone_routing_setups.provider_name is distinct from excluded.provider_name
          then null else phone_routing_setups.rollback_instructions end
  returning * into saved;

  if saved.status = 'needs_discovery' then
    delete from public.phone_routing_verifications
    where phone_routing_setup_id = saved.id;
  end if;

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id, action, entity_type, entity_id
  ) values (
    saved.organization_id, saved.location_id, auth.uid(),
    'phone_routing.selection_saved', 'phone_routing_setup', saved.id
  );

  return saved;
end;
$$;

-- Platform operations owns destination provisioning and the exact, versioned
-- instruction snapshot shown to a customer.
create or replace function public.configure_phone_routing_instructions(
  phone_routing_setup_id uuid,
  selected_forwarding_method text,
  selected_destination_endpoint_id uuid,
  selected_instruction_version text,
  selected_instruction_source_url text,
  selected_instruction_snapshot jsonb,
  selected_rollback_instructions text
)
returns public.phone_routing_setups
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.phone_routing_setups;
begin
  if not public.is_platform_operator() then
    raise exception 'Platform operations access required';
  end if;
  if nullif(trim(selected_instruction_version), '') is null then
    raise exception 'Instruction version is required';
  end if;
  if jsonb_typeof(coalesce(selected_instruction_snapshot, '{}'::jsonb)) <> 'object' then
    raise exception 'Instruction snapshot must be an object';
  end if;

  select * into target
  from public.phone_routing_setups setup
  where setup.id = configure_phone_routing_instructions.phone_routing_setup_id
  for update;
  if target.id is null then
    raise exception 'Phone routing setup not found';
  end if;

  if selected_destination_endpoint_id is not null and not exists (
    select 1 from public.communication_endpoints endpoint
    where endpoint.id = selected_destination_endpoint_id
      and endpoint.organization_id = target.organization_id
      and endpoint.location_id = target.location_id
      and endpoint.channel = 'phone'
  ) then
    raise exception 'A phone endpoint from the same location is required';
  end if;

  update public.phone_routing_setups
  set forwarding_method = selected_forwarding_method,
      destination_endpoint_id = selected_destination_endpoint_id,
      instruction_version = trim(selected_instruction_version),
      instruction_source_url = nullif(trim(selected_instruction_source_url), ''),
      instruction_snapshot = coalesce(selected_instruction_snapshot, '{}'::jsonb),
      rollback_instructions = nullif(trim(selected_rollback_instructions), ''),
      status = 'instructions_ready',
      updated_by = auth.uid()
  where id = target.id
  returning * into target;

  delete from public.phone_routing_verifications verification
  where verification.phone_routing_setup_id = target.id;

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id, action, entity_type, entity_id
  ) values (
    target.organization_id, target.location_id, auth.uid(),
    'phone_routing.instructions_configured', 'phone_routing_setup', target.id
  );

  return target;
end;
$$;

create or replace function public.record_phone_routing_verification(
  phone_routing_setup_id uuid,
  verification_scenario text,
  verification_status text,
  verification_evidence jsonb default '{}'::jsonb,
  verification_notes text default null
)
returns public.phone_routing_verifications
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.phone_routing_setups;
  saved public.phone_routing_verifications;
begin
  if not public.is_platform_operator() then
    raise exception 'Platform operations access required';
  end if;
  if verification_scenario not in (
    'no_answer', 'busy', 'unreachable', 'human_transfer', 'caller_id',
    'voicemail_conflict', 'team_notification', 'lead_creation',
    'recording_disclosure', 'rollback'
  ) then
    raise exception 'Unsupported verification scenario';
  end if;
  if verification_status not in ('pending', 'passed', 'failed', 'not_applicable') then
    raise exception 'Unsupported verification status';
  end if;
  if jsonb_typeof(coalesce(verification_evidence, '{}'::jsonb)) <> 'object' then
    raise exception 'Verification evidence must be an object';
  end if;
  if verification_status in ('passed', 'failed')
    and coalesce(verification_evidence, '{}'::jsonb) = '{}'::jsonb then
    raise exception 'Passed or failed verification requires nonempty evidence';
  end if;
  if verification_status = 'not_applicable'
    and nullif(trim(coalesce(verification_notes, '')), '') is null then
    raise exception 'Not-applicable verification requires a reason';
  end if;

  select * into target
  from public.phone_routing_setups setup
  where setup.id = record_phone_routing_verification.phone_routing_setup_id
  for update;
  if target.id is null then
    raise exception 'Phone routing setup not found';
  end if;

  insert into public.phone_routing_verifications (
    phone_routing_setup_id, organization_id, location_id, scenario, status,
    evidence, notes, verified_by, verified_at
  ) values (
    target.id, target.organization_id, target.location_id,
    verification_scenario, verification_status,
    coalesce(verification_evidence, '{}'::jsonb),
    nullif(trim(verification_notes), ''), auth.uid(),
    case when verification_status in ('passed', 'failed', 'not_applicable') then now() else null end
  )
  on conflict on constraint phone_routing_verifications_setup_scenario_unique do update
    set status = excluded.status,
        evidence = excluded.evidence,
        notes = excluded.notes,
        verified_by = excluded.verified_by,
        verified_at = excluded.verified_at
  returning * into saved;

  update public.phone_routing_setups
  set status = case
        when exists (
          select 1 from public.phone_routing_verifications verification
          where verification.phone_routing_setup_id = target.id
            and verification.status = 'failed'
        ) then 'blocked'
        when target.forwarding_method <> 'unknown'
          and target.destination_endpoint_id is not null
          and nullif(trim(coalesce(target.instruction_version, '')), '') is not null
          and target.instruction_snapshot <> '{}'::jsonb
          and nullif(trim(coalesce(target.rollback_instructions, '')), '') is not null
          and exists (
            select 1 from public.communication_endpoints endpoint
            where endpoint.id = target.destination_endpoint_id
              and endpoint.organization_id = target.organization_id
              and endpoint.location_id = target.location_id
              and endpoint.channel = 'phone'
              and endpoint.status = 'active'
          )
          and not exists (
          select required.scenario
          from unnest(array[
            'no_answer', 'caller_id', 'voicemail_conflict',
            'team_notification', 'lead_creation', 'rollback'
          ]) as required(scenario)
          where not exists (
            select 1 from public.phone_routing_verifications verification
            where verification.phone_routing_setup_id = target.id
              and verification.scenario = required.scenario
              and (
                (
                  required.scenario in (
                    'no_answer', 'caller_id', 'team_notification',
                    'lead_creation', 'rollback'
                  )
                  and verification.status = 'passed'
                )
                or (
                  required.scenario not in (
                    'no_answer', 'caller_id', 'team_notification',
                    'lead_creation', 'rollback'
                  )
                  and verification.status in ('passed', 'not_applicable')
                )
              )
          )
        ) then 'verified'
        else 'verification_required'
      end,
      updated_by = auth.uid()
  where id = target.id;

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id, action, entity_type, entity_id,
    metadata
  ) values (
    target.organization_id, target.location_id, auth.uid(),
    'phone_routing.verification_recorded', 'phone_routing_verification', saved.id,
    jsonb_build_object('scenario', saved.scenario, 'status', saved.status)
  );

  return saved;
end;
$$;

revoke all privileges on public.phone_routing_setups from public, anon, authenticated;
revoke all privileges on public.phone_routing_verifications from public, anon, authenticated;
grant select on public.phone_routing_setups to authenticated;
grant select on public.phone_routing_verifications to authenticated;
grant all on public.phone_routing_setups to service_role;
grant all on public.phone_routing_verifications to service_role;

revoke all on function public.save_phone_routing_setup_selection(uuid, text, text, text, text)
  from public, anon, authenticated, service_role;
revoke all on function public.configure_phone_routing_instructions(uuid, text, uuid, text, text, jsonb, text)
  from public, anon, authenticated, service_role;
revoke all on function public.record_phone_routing_verification(uuid, text, text, jsonb, text)
  from public, anon, authenticated, service_role;

grant execute on function public.save_phone_routing_setup_selection(uuid, text, text, text, text)
  to authenticated;
grant execute on function public.configure_phone_routing_instructions(uuid, text, uuid, text, text, jsonb, text)
  to authenticated, service_role;
grant execute on function public.record_phone_routing_verification(uuid, text, text, jsonb, text)
  to authenticated, service_role;
