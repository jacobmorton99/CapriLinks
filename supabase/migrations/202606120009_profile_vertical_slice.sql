alter table public.business_ai_profile_revisions
  add column if not exists submitted_by uuid references auth.users(id) on delete set null,
  add column if not exists submitted_at timestamptz,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists rejection_reason text;

create unique index if not exists profile_revisions_one_draft_idx
on public.business_ai_profile_revisions(business_ai_profile_id)
where status = 'draft';

alter table public.locations
  add constraint locations_id_organization_unique unique (id, organization_id);

alter table public.business_ai_profiles
  add constraint profiles_id_tenant_unique unique (id, organization_id, location_id),
  add constraint profiles_location_tenant_fk
    foreign key (location_id, organization_id)
    references public.locations(id, organization_id);

alter table public.business_ai_profile_revisions
  add constraint profile_revisions_id_tenant_unique unique (id, business_ai_profile_id, organization_id, location_id),
  add constraint profile_revisions_profile_tenant_fk
    foreign key (business_ai_profile_id, organization_id, location_id)
    references public.business_ai_profiles(id, organization_id, location_id);

alter table public.location_memberships
  add constraint location_memberships_location_tenant_fk
    foreign key (location_id, organization_id)
    references public.locations(id, organization_id);

alter table public.subscriptions
  add constraint subscriptions_id_organization_unique unique (id, organization_id),
  add constraint subscriptions_location_tenant_fk
    foreign key (location_id, organization_id)
    references public.locations(id, organization_id);

alter table public.managed_activations
  add constraint managed_activations_profile_tenant_fk
    foreign key (business_ai_profile_id, organization_id, location_id)
    references public.business_ai_profiles(id, organization_id, location_id),
  add constraint managed_activations_revision_tenant_fk
    foreign key (profile_revision_id, business_ai_profile_id, organization_id, location_id)
    references public.business_ai_profile_revisions(id, business_ai_profile_id, organization_id, location_id);

alter table public.activated_services
  add constraint activated_services_profile_tenant_fk
    foreign key (business_ai_profile_id, organization_id, location_id)
    references public.business_ai_profiles(id, organization_id, location_id),
  add constraint activated_services_revision_tenant_fk
    foreign key (profile_revision_id, business_ai_profile_id, organization_id, location_id)
    references public.business_ai_profile_revisions(id, business_ai_profile_id, organization_id, location_id),
  add constraint activated_services_subscription_tenant_fk
    foreign key (subscription_id, organization_id)
    references public.subscriptions(id, organization_id);

create or replace function public.can_access_location(loc_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_platform_operator() or exists (
    select 1
    from public.locations locations
    join public.organization_memberships org_membership
      on org_membership.organization_id = locations.organization_id
     and org_membership.user_id = auth.uid()
     and org_membership.status = 'active'
    where locations.id = loc_id
      and (
        org_membership.role in ('owner', 'admin')
        or exists (
          select 1
          from public.location_memberships location_membership
          where location_membership.location_id = loc_id
            and location_membership.user_id = auth.uid()
        )
      )
  );
$$;

drop policy if exists locations_member_read on public.locations;
create policy locations_member_read on public.locations for select
using (public.can_access_location(id));

drop policy if exists profile_revisions_manager_update on public.business_ai_profile_revisions;
create policy profile_revisions_manager_update on public.business_ai_profile_revisions for update
using (
  public.has_org_role(organization_id, array['owner', 'admin', 'manager']::public.organization_role[])
  and public.can_access_location(location_id)
  and status = 'draft'
) with check (status = 'draft');

create or replace function public.calculate_profile_completeness(revision public.business_ai_profile_revisions)
returns integer
language sql
immutable
as $$
  select round((
    (case when nullif(trim(revision.primary_goal), '') is not null then 1 else 0 end) +
    (case when nullif(trim(revision.greeting), '') is not null then 1 else 0 end) +
    (case when revision.business_information <> '{}'::jsonb then 1 else 0 end) +
    (case when jsonb_array_length(revision.hours) > 0 then 1 else 0 end) +
    (case when jsonb_array_length(revision.services) > 0 then 1 else 0 end) +
    (case when jsonb_array_length(revision.service_areas) > 0 then 1 else 0 end) +
    (case when jsonb_array_length(revision.faqs) > 0 then 1 else 0 end) +
    (case when jsonb_array_length(revision.policies) > 0 then 1 else 0 end) +
    (case when jsonb_array_length(revision.staff_directory) > 0 then 1 else 0 end) +
    (case when jsonb_array_length(revision.communication_rules) > 0 then 1 else 0 end) +
    (case when jsonb_array_length(revision.escalation_rules) > 0 then 1 else 0 end) +
    (case when jsonb_array_length(revision.lead_qualification_rules) > 0 then 1 else 0 end) +
    (case when jsonb_array_length(revision.workflow_rules) > 0 then 1 else 0 end) +
    (case when jsonb_array_length(revision.scheduling_rules) > 0 then 1 else 0 end) +
    (case when jsonb_array_length(revision.crm_rules) > 0 then 1 else 0 end) +
    (case when jsonb_array_length(revision.knowledge_sources) > 0 then 1 else 0 end)
  ) * 100.0 / 16.0)::integer;
$$;

create or replace function public.profile_health_for_score(score integer)
returns public.profile_health_status
language sql
immutable
as $$
  select case
    when score >= 85 then 'healthy'::public.profile_health_status
    when score >= 55 then 'needs_review'::public.profile_health_status
    else 'action_required'::public.profile_health_status
  end;
$$;

create or replace function public.protect_profile_revision_immutability()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.status in ('approved', 'rejected', 'superseded') then
    if old.status = 'approved'
      and new.status = 'superseded'
      and row(old.primary_goal, old.greeting, old.business_information, old.hours, old.services,
              old.service_areas, old.faqs, old.policies, old.staff_directory,
              old.communication_rules, old.escalation_rules, old.lead_qualification_rules,
              old.workflow_rules, old.scheduling_rules, old.crm_rules, old.knowledge_sources)
          is not distinct from
          row(new.primary_goal, new.greeting, new.business_information, new.hours, new.services,
              new.service_areas, new.faqs, new.policies, new.staff_directory,
              new.communication_rules, new.escalation_rules, new.lead_qualification_rules,
              new.workflow_rules, new.scheduling_rules, new.crm_rules, new.knowledge_sources) then
      return new;
    end if;
    raise exception 'Reviewed Business AI Profile revisions are immutable';
  end if;

  if old.status = 'in_review' and new.status not in ('approved', 'rejected', 'superseded') then
    raise exception 'Submitted Business AI Profile revisions are locked';
  end if;

  if old.status = 'in_review'
    and row(old.primary_goal, old.greeting, old.business_information, old.hours, old.services,
            old.service_areas, old.faqs, old.policies, old.staff_directory,
            old.communication_rules, old.escalation_rules, old.lead_qualification_rules,
            old.workflow_rules, old.scheduling_rules, old.crm_rules, old.knowledge_sources)
        is distinct from
        row(new.primary_goal, new.greeting, new.business_information, new.hours, new.services,
            new.service_areas, new.faqs, new.policies, new.staff_directory,
            new.communication_rules, new.escalation_rules, new.lead_qualification_rules,
            new.workflow_rules, new.scheduling_rules, new.crm_rules, new.knowledge_sources) then
    raise exception 'Submitted Business AI Profile revisions are locked';
  end if;

  return new;
end;
$$;

create trigger protect_profile_revision_immutability
before update on public.business_ai_profile_revisions
for each row execute function public.protect_profile_revision_immutability();

create or replace function public.validate_profile_revision_pointers()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.current_revision_id is not null and not exists (
    select 1 from public.business_ai_profile_revisions revision
    where revision.id = new.current_revision_id
      and revision.business_ai_profile_id = new.id
      and revision.organization_id = new.organization_id
      and revision.location_id = new.location_id
  ) then
    raise exception 'Current revision does not belong to this Business AI Profile';
  end if;

  if new.approved_revision_id is not null and not exists (
    select 1 from public.business_ai_profile_revisions revision
    where revision.id = new.approved_revision_id
      and revision.business_ai_profile_id = new.id
      and revision.organization_id = new.organization_id
      and revision.location_id = new.location_id
      and revision.status = 'approved'
  ) then
    raise exception 'Approved revision is invalid for this Business AI Profile';
  end if;
  return new;
end;
$$;

create trigger validate_profile_revision_pointers
before insert or update of current_revision_id, approved_revision_id
on public.business_ai_profiles
for each row execute function public.validate_profile_revision_pointers();

create or replace function public.save_business_ai_profile_draft(
  revision_id uuid,
  primary_goal text,
  greeting text,
  business_information jsonb,
  hours jsonb,
  services jsonb,
  service_areas jsonb,
  faqs jsonb,
  policies jsonb,
  staff_directory jsonb,
  communication_rules jsonb,
  escalation_rules jsonb,
  lead_qualification_rules jsonb,
  workflow_rules jsonb,
  scheduling_rules jsonb,
  crm_rules jsonb,
  knowledge_sources jsonb,
  change_summary text
)
returns public.business_ai_profile_revisions
language plpgsql
security definer
set search_path = public
as $$
declare
  saved_revision public.business_ai_profile_revisions;
  score integer;
begin
  select * into saved_revision from public.business_ai_profile_revisions where id = revision_id for update;
  if saved_revision.id is null then raise exception 'Profile revision not found'; end if;
  if saved_revision.status <> 'draft' then raise exception 'Only draft revisions can be edited'; end if;
  if not public.has_org_role(saved_revision.organization_id, array['owner','admin','manager']::public.organization_role[])
    or not public.can_access_location(saved_revision.location_id) then
    raise exception 'Profile edit access required';
  end if;

  update public.business_ai_profile_revisions set
    primary_goal = nullif(trim(save_business_ai_profile_draft.primary_goal), ''),
    greeting = nullif(trim(save_business_ai_profile_draft.greeting), ''),
    business_information = coalesce(save_business_ai_profile_draft.business_information, '{}'::jsonb),
    hours = coalesce(save_business_ai_profile_draft.hours, '[]'::jsonb),
    services = coalesce(save_business_ai_profile_draft.services, '[]'::jsonb),
    service_areas = coalesce(save_business_ai_profile_draft.service_areas, '[]'::jsonb),
    faqs = coalesce(save_business_ai_profile_draft.faqs, '[]'::jsonb),
    policies = coalesce(save_business_ai_profile_draft.policies, '[]'::jsonb),
    staff_directory = coalesce(save_business_ai_profile_draft.staff_directory, '[]'::jsonb),
    communication_rules = coalesce(save_business_ai_profile_draft.communication_rules, '[]'::jsonb),
    escalation_rules = coalesce(save_business_ai_profile_draft.escalation_rules, '[]'::jsonb),
    lead_qualification_rules = coalesce(save_business_ai_profile_draft.lead_qualification_rules, '[]'::jsonb),
    workflow_rules = coalesce(save_business_ai_profile_draft.workflow_rules, '[]'::jsonb),
    scheduling_rules = coalesce(save_business_ai_profile_draft.scheduling_rules, '[]'::jsonb),
    crm_rules = coalesce(save_business_ai_profile_draft.crm_rules, '[]'::jsonb),
    knowledge_sources = coalesce(save_business_ai_profile_draft.knowledge_sources, '[]'::jsonb),
    change_summary = nullif(trim(save_business_ai_profile_draft.change_summary), '')
  where id = revision_id returning * into saved_revision;

  score := public.calculate_profile_completeness(saved_revision);
  update public.business_ai_profiles
  set profile_strength = score,
      profile_health = public.profile_health_for_score(score),
      current_revision_id = saved_revision.id,
      status = 'draft'
  where id = saved_revision.business_ai_profile_id;
  return saved_revision;
end;
$$;

create or replace function public.submit_business_ai_profile_revision(revision_id uuid)
returns public.business_ai_profile_revisions
language plpgsql
security definer
set search_path = public
as $$
declare
  submitted_revision public.business_ai_profile_revisions;
  score integer;
begin
  select * into submitted_revision from public.business_ai_profile_revisions where id = revision_id for update;
  if submitted_revision.id is null then raise exception 'Profile revision not found'; end if;
  if submitted_revision.status <> 'draft' then raise exception 'Only draft revisions can be submitted'; end if;
  if not public.has_org_role(submitted_revision.organization_id, array['owner','admin','manager']::public.organization_role[])
    or not public.can_access_location(submitted_revision.location_id) then
    raise exception 'Profile submission access required';
  end if;

  score := public.calculate_profile_completeness(submitted_revision);
  if score < 55 then raise exception 'Profile must be at least 55%% complete before review'; end if;

  update public.business_ai_profile_revisions
  set status = 'in_review', submitted_by = auth.uid(), submitted_at = now(), rejection_reason = null
  where id = revision_id returning * into submitted_revision;

  update public.business_ai_profiles
  set current_revision_id = submitted_revision.id, status = 'in_review',
      profile_strength = score, profile_health = public.profile_health_for_score(score)
  where id = submitted_revision.business_ai_profile_id;

  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id)
  values (submitted_revision.organization_id, submitted_revision.location_id, auth.uid(),
          'profile_revision.submitted', 'business_ai_profile_revision', submitted_revision.id);
  return submitted_revision;
end;
$$;

create or replace function public.create_business_ai_profile_draft(source_revision_id uuid)
returns public.business_ai_profile_revisions
language plpgsql
security definer
set search_path = public
as $$
declare
  source_revision public.business_ai_profile_revisions;
  draft_revision public.business_ai_profile_revisions;
  next_version integer;
begin
  select * into source_revision from public.business_ai_profile_revisions where id = source_revision_id for update;
  if source_revision.id is null then raise exception 'Source revision not found'; end if;
  if source_revision.status = 'draft' then return source_revision; end if;
  if not public.has_org_role(source_revision.organization_id, array['owner','admin','manager']::public.organization_role[])
    or not public.can_access_location(source_revision.location_id) then
    raise exception 'Profile edit access required';
  end if;
  if exists (select 1 from public.business_ai_profile_revisions where business_ai_profile_id = source_revision.business_ai_profile_id and status = 'draft') then
    raise exception 'A draft already exists for this profile';
  end if;

  if source_revision.status = 'in_review' then
    update public.business_ai_profile_revisions set status = 'superseded' where id = source_revision.id;
  end if;

  select coalesce(max(version_number), 0) + 1 into next_version
  from public.business_ai_profile_revisions where business_ai_profile_id = source_revision.business_ai_profile_id;

  insert into public.business_ai_profile_revisions (
    business_ai_profile_id, organization_id, location_id, version_number, status,
    primary_goal, greeting, business_information, hours, services, service_areas, faqs,
    policies, staff_directory, communication_rules, escalation_rules,
    lead_qualification_rules, workflow_rules, scheduling_rules, crm_rules,
    knowledge_sources, change_summary, created_by
  ) values (
    source_revision.business_ai_profile_id, source_revision.organization_id, source_revision.location_id,
    next_version, 'draft', source_revision.primary_goal, source_revision.greeting,
    source_revision.business_information, source_revision.hours, source_revision.services,
    source_revision.service_areas, source_revision.faqs, source_revision.policies,
    source_revision.staff_directory, source_revision.communication_rules,
    source_revision.escalation_rules, source_revision.lead_qualification_rules,
    source_revision.workflow_rules, source_revision.scheduling_rules, source_revision.crm_rules,
    source_revision.knowledge_sources, 'Created from revision ' || source_revision.version_number, auth.uid()
  ) returning * into draft_revision;

  update public.business_ai_profiles set current_revision_id = draft_revision.id, status = 'draft'
  where id = draft_revision.business_ai_profile_id;
  return draft_revision;
end;
$$;

create or replace function public.approve_business_ai_profile_revision(revision_id uuid)
returns public.business_ai_profile_revisions
language plpgsql
security definer
set search_path = public
as $$
declare approved_revision public.business_ai_profile_revisions;
begin
  if not public.is_platform_operator() then raise exception 'Platform operations access required'; end if;
  select * into approved_revision from public.business_ai_profile_revisions where id = revision_id for update;
  if approved_revision.id is null then raise exception 'Profile revision not found'; end if;
  if approved_revision.status <> 'in_review' then raise exception 'Only submitted revisions can be approved'; end if;

  update public.business_ai_profile_revisions set status = 'superseded'
  where business_ai_profile_id = approved_revision.business_ai_profile_id and status = 'approved';
  update public.business_ai_profile_revisions
  set status = 'approved', approved_by = auth.uid(), approved_at = now(), reviewed_by = auth.uid(), reviewed_at = now(), rejection_reason = null
  where id = revision_id returning * into approved_revision;
  update public.business_ai_profiles
  set approved_revision_id = approved_revision.id,
      current_revision_id = approved_revision.id,
      business_name = coalesce(approved_revision.business_information->>'business_name', business_name),
      status = 'activation_pending'
  where id = approved_revision.business_ai_profile_id;

  insert into public.managed_activations (organization_id, location_id, business_ai_profile_id, profile_revision_id, status, owner_user_id)
  values (approved_revision.organization_id, approved_revision.location_id, approved_revision.business_ai_profile_id,
          approved_revision.id, 'activation_pending', auth.uid())
  on conflict (business_ai_profile_id) do update
    set profile_revision_id = excluded.profile_revision_id, status = 'activation_pending', owner_user_id = auth.uid(), go_live_at = null;

  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id)
  values (approved_revision.organization_id, approved_revision.location_id, auth.uid(),
          'profile_revision.approved', 'business_ai_profile_revision', approved_revision.id);
  return approved_revision;
end;
$$;

create unique index if not exists managed_activations_profile_unique_idx
on public.managed_activations(business_ai_profile_id);

create or replace function public.reject_business_ai_profile_revision(revision_id uuid, reason text)
returns public.business_ai_profile_revisions
language plpgsql
security definer
set search_path = public
as $$
declare rejected_revision public.business_ai_profile_revisions;
begin
  if not public.is_platform_operator() then raise exception 'Platform operations access required'; end if;
  if nullif(trim(reason), '') is null then raise exception 'Rejection reason is required'; end if;
  update public.business_ai_profile_revisions
  set status = 'rejected', rejection_reason = trim(reason), reviewed_by = auth.uid(), reviewed_at = now()
  where id = revision_id and status = 'in_review'
  returning * into rejected_revision;
  if rejected_revision.id is null then raise exception 'Submitted revision not found'; end if;
  update public.business_ai_profiles set current_revision_id = rejected_revision.id, status = 'draft', profile_health = 'needs_review'
  where id = rejected_revision.business_ai_profile_id;
  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (rejected_revision.organization_id, rejected_revision.location_id, auth.uid(),
          'profile_revision.rejected', 'business_ai_profile_revision', rejected_revision.id,
          jsonb_build_object('reason', trim(reason)));
  return rejected_revision;
end;
$$;

create or replace function public.activate_business_ai_profile(profile_id uuid)
returns public.managed_activations
language plpgsql
security definer
set search_path = public
as $$
declare activation public.managed_activations;
begin
  if not public.is_platform_operator() then raise exception 'Platform operations access required'; end if;
  update public.managed_activations
  set status = 'live', go_live_at = now(), owner_user_id = auth.uid()
  where business_ai_profile_id = profile_id and status = 'activation_pending'
  returning * into activation;
  if activation.id is null then raise exception 'Activation pending record not found'; end if;
  update public.business_ai_profiles set status = 'active' where id = profile_id;
  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id)
  values (activation.organization_id, activation.location_id, auth.uid(),
          'business_ai_profile.activated', 'business_ai_profile', profile_id);
  return activation;
end;
$$;

revoke all on function public.save_business_ai_profile_draft(uuid,text,text,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,text) from public;
revoke all on function public.submit_business_ai_profile_revision(uuid) from public;
revoke all on function public.create_business_ai_profile_draft(uuid) from public;
revoke all on function public.approve_business_ai_profile_revision(uuid) from public;
revoke all on function public.reject_business_ai_profile_revision(uuid,text) from public;
revoke all on function public.activate_business_ai_profile(uuid) from public;

grant execute on function public.save_business_ai_profile_draft(uuid,text,text,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,text) to authenticated;
grant execute on function public.submit_business_ai_profile_revision(uuid) to authenticated;
grant execute on function public.create_business_ai_profile_draft(uuid) to authenticated;
grant execute on function public.approve_business_ai_profile_revision(uuid) to authenticated;
grant execute on function public.reject_business_ai_profile_revision(uuid,text) to authenticated;
grant execute on function public.activate_business_ai_profile(uuid) to authenticated;

update public.subscriptions set plan_code = case plan_code
  when 'foundation' then 'communication_hub'
  when 'growth' then 'ai_front_desk'
  when 'scale' then 'ai_business_operations'
  else plan_code
end;

create or replace function public.create_customer_foundation(
  org_name text,
  location_name text,
  business_name text
)
returns table (organization_id uuid, location_id uuid, business_ai_profile_id uuid)
language plpgsql
security definer
set search_path = public
as $$
declare
  new_org_id uuid;
  new_location_id uuid;
  new_profile_id uuid;
  new_revision_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if nullif(trim(org_name), '') is null
    or nullif(trim(location_name), '') is null
    or nullif(trim(business_name), '') is null then
    raise exception 'Organization, location, and business names are required';
  end if;

  insert into public.organizations (name, created_by)
  values (trim(org_name), auth.uid()) returning id into new_org_id;
  insert into public.organization_memberships (organization_id, user_id, role, status)
  values (new_org_id, auth.uid(), 'owner', 'active');
  insert into public.locations (organization_id, name)
  values (new_org_id, trim(location_name)) returning id into new_location_id;
  insert into public.location_memberships (organization_id, location_id, user_id, role)
  values (new_org_id, new_location_id, auth.uid(), 'owner');
  insert into public.business_ai_profiles (organization_id, location_id, business_name, status, profile_health, profile_strength)
  values (new_org_id, new_location_id, trim(business_name), 'draft', 'action_required', 0)
  returning id into new_profile_id;
  insert into public.business_ai_profile_revisions (
    business_ai_profile_id, organization_id, location_id, version_number, status, business_information, created_by
  ) values (
    new_profile_id, new_org_id, new_location_id, 1, 'draft',
    jsonb_build_object('business_name', trim(business_name)), auth.uid()
  ) returning id into new_revision_id;
  update public.business_ai_profiles set current_revision_id = new_revision_id where id = new_profile_id;
  insert into public.subscriptions (organization_id, scope, plan_code, status, entitlements)
  values (
    new_org_id, 'organization', 'communication_hub', 'trialing',
    '{"communication_hub":true,"ai_front_desk":false,"ai_business_operations":false}'::jsonb
  );

  organization_id := new_org_id;
  location_id := new_location_id;
  business_ai_profile_id := new_profile_id;
  return next;
end;
$$;
