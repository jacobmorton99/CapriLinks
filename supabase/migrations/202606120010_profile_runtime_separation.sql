alter table public.business_ai_profiles
  add column working_revision_id uuid references public.business_ai_profile_revisions(id) on delete set null;

alter table public.managed_activations
  add column active_profile_revision_id uuid references public.business_ai_profile_revisions(id) on delete restrict;

update public.business_ai_profiles profile
set working_revision_id = profile.current_revision_id;

update public.managed_activations activation
set active_profile_revision_id = activation.profile_revision_id
where activation.status = 'live';

update public.business_ai_profiles profile
set current_revision_id = activation.active_profile_revision_id
from public.managed_activations activation
where activation.business_ai_profile_id = profile.id
  and activation.status = 'live';

update public.business_ai_profiles profile
set current_revision_id = null
where not exists (
  select 1 from public.managed_activations activation
  where activation.business_ai_profile_id = profile.id
    and activation.status = 'live'
);

alter table public.managed_activations
  add constraint managed_activations_active_revision_tenant_fk
    foreign key (active_profile_revision_id, business_ai_profile_id, organization_id, location_id)
    references public.business_ai_profile_revisions(id, business_ai_profile_id, organization_id, location_id);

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
      and revision.status = 'approved'
  ) then
    raise exception 'Runtime revision must be an approved revision for this Business AI Profile';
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

  if new.working_revision_id is not null and not exists (
    select 1 from public.business_ai_profile_revisions revision
    where revision.id = new.working_revision_id
      and revision.business_ai_profile_id = new.id
      and revision.organization_id = new.organization_id
      and revision.location_id = new.location_id
  ) then
    raise exception 'Working revision does not belong to this Business AI Profile';
  end if;
  return new;
end;
$$;

drop trigger if exists validate_profile_revision_pointers on public.business_ai_profiles;
create trigger validate_profile_revision_pointers
before insert or update of current_revision_id, approved_revision_id, working_revision_id
on public.business_ai_profiles
for each row execute function public.validate_profile_revision_pointers();

create or replace function public.validate_profile_json_shapes()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if jsonb_typeof(new.business_information) <> 'object' or nullif(trim(new.business_information->>'business_name'), '') is null then
    raise exception 'Business identity must contain a business name';
  end if;
  if jsonb_typeof(new.hours) <> 'array' or exists (
    select 1 from jsonb_array_elements(new.hours) item
    where jsonb_typeof(item) <> 'object' or nullif(trim(item->>'day'), '') is null or nullif(trim(item->>'value'), '') is null
  ) then raise exception 'Hours must contain day and value'; end if;
  if jsonb_typeof(new.services) <> 'array' or exists (
    select 1 from jsonb_array_elements(new.services) item where jsonb_typeof(item) <> 'object' or nullif(trim(item->>'name'), '') is null
  ) then raise exception 'Services must contain a name'; end if;
  if jsonb_typeof(new.service_areas) <> 'array' or exists (
    select 1 from jsonb_array_elements(new.service_areas) item where jsonb_typeof(item) <> 'object' or nullif(trim(item->>'name'), '') is null
  ) then raise exception 'Service areas must contain a name'; end if;
  if jsonb_typeof(new.faqs) <> 'array' or exists (
    select 1 from jsonb_array_elements(new.faqs) item
    where jsonb_typeof(item) <> 'object' or nullif(trim(item->>'question'), '') is null or nullif(trim(item->>'answer'), '') is null
  ) then raise exception 'FAQs must contain a question and answer'; end if;
  if jsonb_typeof(new.policies) <> 'array' or exists (
    select 1 from jsonb_array_elements(new.policies) item where jsonb_typeof(item) <> 'object' or nullif(trim(item->>'name'), '') is null
  ) then raise exception 'Policies must contain a name'; end if;
  if jsonb_typeof(new.staff_directory) <> 'array' or exists (
    select 1 from jsonb_array_elements(new.staff_directory) item where jsonb_typeof(item) <> 'object' or nullif(trim(item->>'name'), '') is null
  ) then raise exception 'Staff directory entries must contain a name'; end if;
  if jsonb_typeof(new.knowledge_sources) <> 'array' or exists (
    select 1 from jsonb_array_elements(new.knowledge_sources) item where jsonb_typeof(item) <> 'object' or nullif(trim(item->>'name'), '') is null
  ) then raise exception 'Knowledge sources must contain a name'; end if;
  return new;
end;
$$;

update public.business_ai_profile_revisions
set
  services = (select coalesce(jsonb_agg(case when jsonb_typeof(item) = 'string' then jsonb_build_object('name', trim(both '"' from item::text)) else item end), '[]'::jsonb) from jsonb_array_elements(services) item),
  service_areas = (select coalesce(jsonb_agg(case when jsonb_typeof(item) = 'string' then jsonb_build_object('name', trim(both '"' from item::text)) else item end), '[]'::jsonb) from jsonb_array_elements(service_areas) item),
  faqs = (select coalesce(jsonb_agg(case when jsonb_typeof(item) = 'string' then jsonb_build_object('question', split_part(trim(both '"' from item::text), ' | ', 1), 'answer', case when position(' | ' in trim(both '"' from item::text)) > 0 then split_part(trim(both '"' from item::text), ' | ', 2) else 'Answer pending' end) else item end), '[]'::jsonb) from jsonb_array_elements(faqs) item),
  policies = (select coalesce(jsonb_agg(case when jsonb_typeof(item) = 'string' then jsonb_build_object('name', trim(both '"' from item::text)) else item end), '[]'::jsonb) from jsonb_array_elements(policies) item),
  staff_directory = (select coalesce(jsonb_agg(case when jsonb_typeof(item) = 'string' then jsonb_build_object('name', split_part(trim(both '"' from item::text), ' | ', 1), 'role', split_part(trim(both '"' from item::text), ' | ', 2), 'email', split_part(trim(both '"' from item::text), ' | ', 3)) else item end), '[]'::jsonb) from jsonb_array_elements(staff_directory) item),
  knowledge_sources = (select coalesce(jsonb_agg(case when jsonb_typeof(item) = 'string' then jsonb_build_object('name', split_part(trim(both '"' from item::text), ' | ', 1), 'priority', coalesce(nullif(split_part(trim(both '"' from item::text), ' | ', 2), ''), 'standard')) else item end), '[]'::jsonb) from jsonb_array_elements(knowledge_sources) item);

drop trigger if exists validate_profile_json_shapes on public.business_ai_profile_revisions;
create trigger validate_profile_json_shapes
before insert or update of business_information, hours, services, service_areas, faqs, policies, staff_directory, knowledge_sources
on public.business_ai_profile_revisions
for each row execute function public.validate_profile_json_shapes();

create or replace function public.get_active_business_ai_profile_revision(target_location_id uuid)
returns public.business_ai_profile_revisions
language sql
stable
security definer
set search_path = public
as $$
  select revision.*
  from public.business_ai_profiles profile
  join public.managed_activations activation
    on activation.business_ai_profile_id = profile.id
   and activation.status = 'live'
  join public.business_ai_profile_revisions revision
    on revision.id = activation.active_profile_revision_id
   and revision.id = profile.current_revision_id
   and revision.status = 'approved'
  where profile.location_id = target_location_id
    and (auth.role() = 'service_role' or public.can_access_location(profile.location_id))
  limit 1;
$$;

grant execute on function public.get_active_business_ai_profile_revision(uuid) to authenticated, service_role;

create or replace function public.create_business_ai_profile_for_location(target_location_id uuid, business_name text)
returns public.business_ai_profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  target_location public.locations;
  created_profile public.business_ai_profiles;
  created_revision public.business_ai_profile_revisions;
begin
  select * into target_location from public.locations where id = target_location_id for update;
  if target_location.id is null then raise exception 'Location not found'; end if;
  if not public.has_org_role(target_location.organization_id, array['owner','admin','manager']::public.organization_role[])
    or not public.can_access_location(target_location.id) then raise exception 'Profile creation access required'; end if;
  if exists (select 1 from public.business_ai_profiles where location_id = target_location.id) then raise exception 'A Business AI Profile already exists for this location'; end if;
  if nullif(trim(business_name), '') is null then raise exception 'Business name is required'; end if;

  insert into public.business_ai_profiles (organization_id, location_id, business_name)
  values (target_location.organization_id, target_location.id, trim(business_name))
  returning * into created_profile;

  insert into public.business_ai_profile_revisions (
    business_ai_profile_id, organization_id, location_id, version_number, status,
    business_information, created_by
  ) values (
    created_profile.id, created_profile.organization_id, created_profile.location_id, 1, 'draft',
    jsonb_build_object('business_name', trim(business_name)), auth.uid()
  ) returning * into created_revision;

  update public.business_ai_profiles set working_revision_id = created_revision.id where id = created_profile.id
  returning * into created_profile;
  return created_profile;
end;
$$;

grant execute on function public.create_business_ai_profile_for_location(uuid,text) to authenticated;

create or replace function public.save_business_ai_profile_draft(
  revision_id uuid, primary_goal text, greeting text, business_information jsonb, hours jsonb,
  services jsonb, service_areas jsonb, faqs jsonb, policies jsonb, staff_directory jsonb,
  communication_rules jsonb, escalation_rules jsonb, lead_qualification_rules jsonb,
  workflow_rules jsonb, scheduling_rules jsonb, crm_rules jsonb, knowledge_sources jsonb,
  change_summary text
)
returns public.business_ai_profile_revisions
language plpgsql security definer set search_path = public
as $$
declare saved_revision public.business_ai_profile_revisions;
begin
  select * into saved_revision from public.business_ai_profile_revisions where id = revision_id for update;
  if saved_revision.id is null then raise exception 'Profile revision not found'; end if;
  if saved_revision.status <> 'draft' then raise exception 'Only draft revisions can be edited'; end if;
  if not public.has_org_role(saved_revision.organization_id, array['owner','admin','manager']::public.organization_role[])
    or not public.can_access_location(saved_revision.location_id) then raise exception 'Profile edit access required'; end if;

  update public.business_ai_profile_revisions set
    primary_goal = nullif(trim(save_business_ai_profile_draft.primary_goal), ''),
    greeting = nullif(trim(save_business_ai_profile_draft.greeting), ''),
    business_information = coalesce(save_business_ai_profile_draft.business_information, '{}'::jsonb),
    hours = coalesce(save_business_ai_profile_draft.hours, '[]'::jsonb), services = coalesce(save_business_ai_profile_draft.services, '[]'::jsonb),
    service_areas = coalesce(save_business_ai_profile_draft.service_areas, '[]'::jsonb), faqs = coalesce(save_business_ai_profile_draft.faqs, '[]'::jsonb),
    policies = coalesce(save_business_ai_profile_draft.policies, '[]'::jsonb), staff_directory = coalesce(save_business_ai_profile_draft.staff_directory, '[]'::jsonb),
    communication_rules = coalesce(save_business_ai_profile_draft.communication_rules, '[]'::jsonb), escalation_rules = coalesce(save_business_ai_profile_draft.escalation_rules, '[]'::jsonb),
    lead_qualification_rules = coalesce(save_business_ai_profile_draft.lead_qualification_rules, '[]'::jsonb), workflow_rules = coalesce(save_business_ai_profile_draft.workflow_rules, '[]'::jsonb),
    scheduling_rules = coalesce(save_business_ai_profile_draft.scheduling_rules, '[]'::jsonb), crm_rules = coalesce(save_business_ai_profile_draft.crm_rules, '[]'::jsonb),
    knowledge_sources = coalesce(save_business_ai_profile_draft.knowledge_sources, '[]'::jsonb), change_summary = nullif(trim(save_business_ai_profile_draft.change_summary), '')
  where id = revision_id returning * into saved_revision;

  update public.business_ai_profiles set working_revision_id = saved_revision.id, status = 'draft'
  where id = saved_revision.business_ai_profile_id;
  return saved_revision;
end;
$$;

create or replace function public.submit_business_ai_profile_revision(revision_id uuid)
returns public.business_ai_profile_revisions
language plpgsql security definer set search_path = public
as $$
declare submitted_revision public.business_ai_profile_revisions; score integer;
begin
  select * into submitted_revision from public.business_ai_profile_revisions where id = revision_id for update;
  if submitted_revision.id is null then raise exception 'Profile revision not found'; end if;
  if submitted_revision.status <> 'draft' then raise exception 'Only draft revisions can be submitted'; end if;
  if not public.has_org_role(submitted_revision.organization_id, array['owner','admin','manager']::public.organization_role[])
    or not public.can_access_location(submitted_revision.location_id) then raise exception 'Profile submission access required'; end if;
  score := public.calculate_profile_completeness(submitted_revision);
  if score < 55 then raise exception 'Profile must be at least 55%% complete before review'; end if;
  update public.business_ai_profile_revisions set status = 'in_review', submitted_by = auth.uid(), submitted_at = now(), rejection_reason = null
  where id = revision_id returning * into submitted_revision;
  update public.business_ai_profiles set working_revision_id = submitted_revision.id, status = 'in_review'
  where id = submitted_revision.business_ai_profile_id;
  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id)
  values (submitted_revision.organization_id, submitted_revision.location_id, auth.uid(), 'profile_revision.submitted', 'business_ai_profile_revision', submitted_revision.id);
  return submitted_revision;
end;
$$;

create or replace function public.create_business_ai_profile_draft(source_revision_id uuid)
returns public.business_ai_profile_revisions
language plpgsql security definer set search_path = public
as $$
declare source_revision public.business_ai_profile_revisions; draft_revision public.business_ai_profile_revisions; next_version integer;
begin
  select * into source_revision from public.business_ai_profile_revisions where id = source_revision_id for update;
  if source_revision.id is null then raise exception 'Source revision not found'; end if;
  if source_revision.status = 'draft' then return source_revision; end if;
  if not public.has_org_role(source_revision.organization_id, array['owner','admin','manager']::public.organization_role[])
    or not public.can_access_location(source_revision.location_id) then raise exception 'Profile edit access required'; end if;
  if exists (select 1 from public.business_ai_profile_revisions where business_ai_profile_id = source_revision.business_ai_profile_id and status = 'draft') then raise exception 'A draft already exists for this profile'; end if;
  if source_revision.status = 'in_review' then update public.business_ai_profile_revisions set status = 'superseded' where id = source_revision.id; end if;
  select coalesce(max(version_number), 0) + 1 into next_version from public.business_ai_profile_revisions where business_ai_profile_id = source_revision.business_ai_profile_id;
  insert into public.business_ai_profile_revisions (
    business_ai_profile_id, organization_id, location_id, version_number, status, primary_goal, greeting,
    business_information, hours, services, service_areas, faqs, policies, staff_directory,
    communication_rules, escalation_rules, lead_qualification_rules, workflow_rules,
    scheduling_rules, crm_rules, knowledge_sources, change_summary, created_by
  ) values (
    source_revision.business_ai_profile_id, source_revision.organization_id, source_revision.location_id,
    next_version, 'draft', source_revision.primary_goal, source_revision.greeting,
    source_revision.business_information, source_revision.hours, source_revision.services, source_revision.service_areas,
    source_revision.faqs, source_revision.policies, source_revision.staff_directory, source_revision.communication_rules,
    source_revision.escalation_rules, source_revision.lead_qualification_rules, source_revision.workflow_rules,
    source_revision.scheduling_rules, source_revision.crm_rules, source_revision.knowledge_sources,
    'Created from revision ' || source_revision.version_number, auth.uid()
  ) returning * into draft_revision;
  update public.business_ai_profiles set working_revision_id = draft_revision.id, status = 'draft'
  where id = draft_revision.business_ai_profile_id;
  return draft_revision;
end;
$$;

create or replace function public.approve_business_ai_profile_revision(revision_id uuid)
returns public.business_ai_profile_revisions
language plpgsql security definer set search_path = public
as $$
declare approved_revision public.business_ai_profile_revisions; score integer;
begin
  if not public.is_platform_operator() then raise exception 'Platform operations access required'; end if;
  select * into approved_revision from public.business_ai_profile_revisions where id = revision_id for update;
  if approved_revision.id is null then raise exception 'Profile revision not found'; end if;
  if approved_revision.status <> 'in_review' then raise exception 'Only submitted revisions can be approved'; end if;
  update public.business_ai_profile_revisions set status = 'superseded'
  where business_ai_profile_id = approved_revision.business_ai_profile_id and status = 'approved'
    and id <> (select current_revision_id from public.business_ai_profiles where id = approved_revision.business_ai_profile_id);
  update public.business_ai_profile_revisions
  set status = 'approved', approved_by = auth.uid(), approved_at = now(), reviewed_by = auth.uid(), reviewed_at = now(), rejection_reason = null
  where id = revision_id returning * into approved_revision;
  score := public.calculate_profile_completeness(approved_revision);
  update public.business_ai_profiles
  set approved_revision_id = approved_revision.id, working_revision_id = approved_revision.id,
      status = 'activation_pending', profile_strength = score, profile_health = public.profile_health_for_score(score)
  where id = approved_revision.business_ai_profile_id;
  insert into public.managed_activations (organization_id, location_id, business_ai_profile_id, profile_revision_id, status, owner_user_id, profile_health_score)
  values (approved_revision.organization_id, approved_revision.location_id, approved_revision.business_ai_profile_id, approved_revision.id, 'activation_pending', auth.uid(), score)
  on conflict (business_ai_profile_id) do update set profile_revision_id = excluded.profile_revision_id, status = 'activation_pending', owner_user_id = excluded.owner_user_id, profile_health_score = excluded.profile_health_score, updated_at = now();
  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id)
  values (approved_revision.organization_id, approved_revision.location_id, auth.uid(), 'profile_revision.approved', 'business_ai_profile_revision', approved_revision.id);
  return approved_revision;
end;
$$;

create or replace function public.reject_business_ai_profile_revision(revision_id uuid, reason text)
returns public.business_ai_profile_revisions
language plpgsql security definer set search_path = public
as $$
declare rejected_revision public.business_ai_profile_revisions;
begin
  if not public.is_platform_operator() then raise exception 'Platform operations access required'; end if;
  if nullif(trim(reason), '') is null then raise exception 'Rejection reason is required'; end if;
  select * into rejected_revision from public.business_ai_profile_revisions where id = revision_id for update;
  if rejected_revision.id is null then raise exception 'Profile revision not found'; end if;
  if rejected_revision.status <> 'in_review' then raise exception 'Only submitted revisions can be rejected'; end if;
  update public.business_ai_profile_revisions set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(), rejection_reason = trim(reason)
  where id = revision_id returning * into rejected_revision;
  update public.business_ai_profiles set working_revision_id = rejected_revision.id, status = 'draft'
  where id = rejected_revision.business_ai_profile_id;
  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (rejected_revision.organization_id, rejected_revision.location_id, auth.uid(), 'profile_revision.rejected', 'business_ai_profile_revision', rejected_revision.id, jsonb_build_object('reason', trim(reason)));
  return rejected_revision;
end;
$$;

create or replace function public.activate_business_ai_profile(profile_id uuid)
returns public.managed_activations
language plpgsql security definer set search_path = public
as $$
declare activation public.managed_activations;
begin
  if not public.is_platform_operator() then raise exception 'Platform operations access required'; end if;
  select * into activation from public.managed_activations where business_ai_profile_id = profile_id for update;
  if activation.id is null then raise exception 'Activation record not found'; end if;
  if activation.status <> 'activation_pending' then raise exception 'Profile is not pending activation'; end if;
  if not exists (select 1 from public.business_ai_profile_revisions where id = activation.profile_revision_id and status = 'approved') then raise exception 'Activation target must be approved'; end if;
  update public.business_ai_profile_revisions set status = 'superseded'
  where business_ai_profile_id = profile_id and status = 'approved' and id <> activation.profile_revision_id;
  update public.managed_activations set active_profile_revision_id = profile_revision_id, status = 'live', go_live_at = now(), updated_at = now()
  where id = activation.id returning * into activation;
  update public.activated_services set profile_revision_id = activation.active_profile_revision_id, updated_at = now()
  where business_ai_profile_id = activation.business_ai_profile_id;
  update public.business_ai_profiles set current_revision_id = activation.active_profile_revision_id, status = 'active'
  where id = activation.business_ai_profile_id;
  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id)
  values (activation.organization_id, activation.location_id, auth.uid(), 'profile.activated', 'business_ai_profile', activation.business_ai_profile_id);
  return activation;
end;
$$;

drop function if exists public.create_customer_foundation(text,text,text);
create function public.create_customer_foundation(
  org_name text,
  location_name text,
  business_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  new_organization public.organizations;
  new_location public.locations;
  new_profile public.business_ai_profiles;
  new_revision public.business_ai_profile_revisions;
  new_subscription public.subscriptions;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if nullif(trim(org_name), '') is null or nullif(trim(location_name), '') is null or nullif(trim(business_name), '') is null then
    raise exception 'Organization, location, and business names are required';
  end if;
  if exists (select 1 from public.organization_memberships where user_id = auth.uid() and status = 'active') then
    raise exception 'Account already belongs to an organization';
  end if;

  insert into public.organizations (name, created_by) values (trim(org_name), auth.uid()) returning * into new_organization;
  insert into public.organization_memberships (organization_id, user_id, role, status)
  values (new_organization.id, auth.uid(), 'owner', 'active');
  insert into public.locations (organization_id, name) values (new_organization.id, trim(location_name)) returning * into new_location;
  insert into public.location_memberships (organization_id, location_id, user_id, role)
  values (new_organization.id, new_location.id, auth.uid(), 'owner');
  insert into public.business_ai_profiles (organization_id, location_id, business_name)
  values (new_organization.id, new_location.id, trim(business_name)) returning * into new_profile;
  insert into public.business_ai_profile_revisions (
    business_ai_profile_id, organization_id, location_id, version_number, status, business_information, created_by
  ) values (
    new_profile.id, new_organization.id, new_location.id, 1, 'draft', jsonb_build_object('business_name', trim(business_name)), auth.uid()
  ) returning * into new_revision;
  update public.business_ai_profiles set working_revision_id = new_revision.id where id = new_profile.id returning * into new_profile;
  insert into public.subscriptions (organization_id, scope, plan_code, status, current_period_start, current_period_end, entitlements)
  values (new_organization.id, 'organization', 'communication_hub', 'trialing', now(), now() + interval '14 days',
          '{"communication_hub":true,"ai_front_desk":false,"ai_business_operations":false,"location_limit":1}'::jsonb)
  returning * into new_subscription;
  return jsonb_build_object('organization_id', new_organization.id, 'location_id', new_location.id,
                            'business_ai_profile_id', new_profile.id, 'subscription_id', new_subscription.id);
end;
$$;

grant execute on function public.create_customer_foundation(text,text,text) to authenticated;
