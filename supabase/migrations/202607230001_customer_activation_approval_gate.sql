-- Customer approval is a distinct, durable launch gate. An operator-approved
-- profile and passing phone evidence are necessary, but they do not authorize
-- CapriLinks to activate a customer's exact configuration.
--
-- Approvals are immutable history. A canonical snapshot binds each approval
-- to the activation target revision, package subscription, phone route,
-- destination, and verification evidence. Any material change produces a new
-- hash and therefore requires a new customer approval.

create table public.customer_activation_approvals (
  id uuid primary key default gen_random_uuid(),
  managed_activation_id uuid not null
    references public.managed_activations(id) on delete restrict,
  organization_id uuid not null,
  location_id uuid not null,
  business_ai_profile_id uuid not null,
  profile_revision_id uuid not null,
  target_subscription_id uuid not null,
  phone_routing_setup_id uuid not null,
  configuration_hash text not null,
  configuration_snapshot jsonb not null,
  statement_version text not null,
  approved_by uuid not null references auth.users(id) on delete restrict,
  approved_at timestamptz not null default now(),
  constraint customer_activation_approvals_revision_tenant_fk
    foreign key (
      profile_revision_id,
      business_ai_profile_id,
      organization_id,
      location_id
    )
    references public.business_ai_profile_revisions(
      id,
      business_ai_profile_id,
      organization_id,
      location_id
    )
    on delete restrict,
  constraint customer_activation_approvals_subscription_tenant_fk
    foreign key (target_subscription_id, organization_id)
    references public.subscriptions(id, organization_id)
    on delete restrict,
  constraint customer_activation_approvals_phone_setup_tenant_fk
    foreign key (phone_routing_setup_id, organization_id, location_id)
    references public.phone_routing_setups(id, organization_id, location_id)
    on delete restrict,
  constraint customer_activation_approvals_hash_check
    check (configuration_hash ~ '^[0-9a-f]{64}$'),
  constraint customer_activation_approvals_snapshot_object_check
    check (jsonb_typeof(configuration_snapshot) = 'object'),
  constraint customer_activation_approvals_statement_version_check
    check (statement_version = 'customer-activation-v1'),
  constraint customer_activation_approvals_actor_configuration_unique
    unique (managed_activation_id, configuration_hash, approved_by)
);

create index customer_activation_approvals_match_idx
on public.customer_activation_approvals (
  managed_activation_id,
  profile_revision_id,
  target_subscription_id,
  phone_routing_setup_id,
  configuration_hash,
  approved_at desc
);

alter table public.customer_activation_approvals enable row level security;

create policy customer_activation_approvals_location_read
on public.customer_activation_approvals
for select to authenticated
using (public.can_access_location(location_id));

-- The repository grants broad default table privileges and relies on RLS.
-- This authorization artifact is stricter: authenticated and service roles
-- may read it, but only the SECURITY DEFINER approval RPC may insert it.
revoke all privileges on public.customer_activation_approvals
  from public, anon, authenticated, service_role;
grant select on public.customer_activation_approvals
  to authenticated, service_role;

create or replace function public.reject_customer_activation_approval_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'Customer activation approvals are append-only';
end;
$$;

create trigger customer_activation_approvals_append_only
before update or delete on public.customer_activation_approvals
for each row execute function public.reject_customer_activation_approval_mutation();

revoke all on function public.reject_customer_activation_approval_mutation()
  from public, anon, authenticated, service_role;

-- Build one canonical, customer-reviewable representation of the material
-- activation configuration. Operational lifecycle fields (for example the
-- subscription payment status or activated_services setup/active status) are
-- deliberately excluded: the existing final activation RPC remains the
-- authority for those live readiness checks.
create or replace function public.customer_activation_configuration_snapshot(
  target_activation_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  target_activation public.managed_activations;
  target_revision public.business_ai_profile_revisions;
  target_subscription public.subscriptions;
  target_plan public.billing_plans;
  target_phone_setup public.phone_routing_setups;
  target_endpoint public.communication_endpoints;
  verification_snapshot jsonb;
begin
  select * into target_activation
  from public.managed_activations activation
  where activation.id = target_activation_id;

  if target_activation.id is null then
    raise exception 'Activation record not found';
  end if;
  if target_activation.target_subscription_id is null then
    raise exception 'Activation setup is not bound to a package subscription';
  end if;

  select * into target_revision
  from public.business_ai_profile_revisions revision
  where revision.id = target_activation.profile_revision_id
    and revision.business_ai_profile_id = target_activation.business_ai_profile_id
    and revision.organization_id = target_activation.organization_id
    and revision.location_id = target_activation.location_id;

  if target_revision.id is null then
    raise exception 'Activation target revision was not found';
  end if;

  select * into target_subscription
  from public.subscriptions subscription
  where subscription.id = target_activation.target_subscription_id
    and subscription.organization_id = target_activation.organization_id;

  if target_subscription.id is null then
    raise exception 'Activation target subscription was not found';
  end if;

  select * into target_plan
  from public.billing_plans plan
  where plan.id = target_subscription.billing_plan_id;

  if target_plan.id is null then
    raise exception 'Activation target billing plan was not found';
  end if;

  select * into target_phone_setup
  from public.phone_routing_setups setup
  where setup.organization_id = target_activation.organization_id
    and setup.location_id = target_activation.location_id;

  if target_phone_setup.id is null then
    raise exception 'Phone routing setup was not found';
  end if;
  if target_phone_setup.destination_endpoint_id is null then
    raise exception 'Phone routing destination was not found';
  end if;

  select * into target_endpoint
  from public.communication_endpoints endpoint
  where endpoint.id = target_phone_setup.destination_endpoint_id
    and endpoint.organization_id = target_activation.organization_id
    and endpoint.location_id = target_activation.location_id;

  if target_endpoint.id is null then
    raise exception 'Phone routing destination was not found';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', verification.id,
        'scenario', verification.scenario,
        'status', verification.status,
        'evidence', verification.evidence,
        'notes', verification.notes,
        'verified_at', verification.verified_at
      )
      order by verification.scenario, verification.id
    ),
    '[]'::jsonb
  )
  into verification_snapshot
  from public.phone_routing_verifications verification
  where verification.phone_routing_setup_id = target_phone_setup.id
    and verification.organization_id = target_activation.organization_id
    and verification.location_id = target_activation.location_id;

  return jsonb_build_object(
    'schema_version', '1',
    'activation', jsonb_build_object(
      'id', target_activation.id,
      'organization_id', target_activation.organization_id,
      'location_id', target_activation.location_id,
      'business_ai_profile_id', target_activation.business_ai_profile_id
    ),
    'profile_revision', jsonb_build_object(
      'id', target_revision.id,
      'version_number', target_revision.version_number,
      'approved_at', target_revision.approved_at,
      'primary_goal', target_revision.primary_goal,
      'greeting', target_revision.greeting,
      'business_information', target_revision.business_information,
      'hours', target_revision.hours,
      'services', target_revision.services,
      'service_areas', target_revision.service_areas,
      'faqs', target_revision.faqs,
      'policies', target_revision.policies,
      'staff_directory', target_revision.staff_directory,
      'communication_rules', target_revision.communication_rules,
      'escalation_rules', target_revision.escalation_rules,
      'lead_qualification_rules', target_revision.lead_qualification_rules,
      'workflow_rules', target_revision.workflow_rules,
      'scheduling_rules', target_revision.scheduling_rules,
      'crm_rules', target_revision.crm_rules,
      'knowledge_sources', target_revision.knowledge_sources
    ),
    'target_subscription', jsonb_build_object(
      'id', target_subscription.id,
      'billing_plan_id', target_subscription.billing_plan_id,
      'plan_code', target_subscription.plan_code,
      'scope', target_subscription.scope,
      'location_id', target_subscription.location_id,
      'entitlements', target_subscription.entitlements
    ),
    'billing_plan', jsonb_build_object(
      'id', target_plan.id,
      'plan_code', target_plan.plan_code,
      'package', target_plan.package,
      'name', target_plan.name,
      'billing_interval', target_plan.billing_interval,
      'scope', target_plan.scope
    ),
    'phone_routing_setup', jsonb_build_object(
      'id', target_phone_setup.id,
      'environment_type', target_phone_setup.environment_type,
      'provider_slug', target_phone_setup.provider_slug,
      'provider_name', target_phone_setup.provider_name,
      'forwarding_method', target_phone_setup.forwarding_method,
      'destination_endpoint_id', target_phone_setup.destination_endpoint_id,
      'instruction_version', target_phone_setup.instruction_version,
      'instruction_source_url', target_phone_setup.instruction_source_url,
      'instruction_snapshot', target_phone_setup.instruction_snapshot,
      'rollback_instructions', target_phone_setup.rollback_instructions,
      'status', target_phone_setup.status
    ),
    'destination_endpoint', jsonb_build_object(
      'id', target_endpoint.id,
      'activated_service_id', target_endpoint.activated_service_id,
      'integration_connection_id', target_endpoint.integration_connection_id,
      'channel', target_endpoint.channel,
      'normalized_address', target_endpoint.normalized_address,
      'provider_key', target_endpoint.provider_key,
      'provider_account_reference_hash', case
        when nullif(trim(coalesce(target_endpoint.provider_account_reference, '')), '') is null
          then null
        else encode(
          extensions.digest(target_endpoint.provider_account_reference, 'sha256'),
          'hex'
        )
      end,
      'external_reference_hash', case
        when nullif(trim(coalesce(target_endpoint.external_reference, '')), '') is null
          then null
        else encode(
          extensions.digest(target_endpoint.external_reference, 'sha256'),
          'hex'
        )
      end,
      'status', target_endpoint.status,
      'capabilities', target_endpoint.capabilities
    ),
    'phone_verifications', verification_snapshot
  );
end;
$$;

create or replace function public.customer_activation_configuration_hash(
  target_activation_id uuid
)
returns text
language sql
stable
security definer
set search_path = public, extensions
as $$
  select encode(
    extensions.digest(
      public.customer_activation_configuration_snapshot(target_activation_id)::text,
      'sha256'
    ),
    'hex'
  );
$$;

revoke all on function public.customer_activation_configuration_snapshot(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.customer_activation_configuration_hash(uuid)
  from public, anon, authenticated, service_role;

-- Read context for the customer approval surface. This always resolves the
-- exact activation target, never a newer working draft on the same profile.
create or replace function public.get_customer_activation_approval_context(
  target_activation_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  target_activation public.managed_activations;
  current_snapshot jsonb;
  current_hash text;
  current_phone_setup_id uuid;
  matching_approval public.customer_activation_approvals;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into target_activation
  from public.managed_activations activation
  where activation.id = target_activation_id
    and public.can_access_location(activation.location_id);

  if target_activation.id is null then
    raise exception 'Activation record is not available';
  end if;

  current_snapshot :=
    public.customer_activation_configuration_snapshot(target_activation.id);
  current_hash := encode(
    extensions.digest(current_snapshot::text, 'sha256'),
    'hex'
  );
  current_phone_setup_id :=
    (current_snapshot -> 'phone_routing_setup' ->> 'id')::uuid;

  select * into matching_approval
  from public.customer_activation_approvals approval
  where approval.managed_activation_id = target_activation.id
    and approval.organization_id = target_activation.organization_id
    and approval.location_id = target_activation.location_id
    and approval.business_ai_profile_id = target_activation.business_ai_profile_id
    and approval.profile_revision_id = target_activation.profile_revision_id
    and approval.target_subscription_id = target_activation.target_subscription_id
    and approval.phone_routing_setup_id = current_phone_setup_id
    and approval.configuration_hash = current_hash
    and approval.configuration_snapshot = current_snapshot
  order by approval.approved_at desc, approval.id desc
  limit 1;

  return jsonb_build_object(
    'activation_id', target_activation.id,
    'status', target_activation.status,
    'profile_revision_id', target_activation.profile_revision_id,
    'target_subscription_id', target_activation.target_subscription_id,
    'phone_routing_setup_id', current_phone_setup_id,
    'configuration_hash', current_hash,
    'configuration', current_snapshot,
    'customer_approved', matching_approval.id is not null,
    'approval', case
      when matching_approval.id is null then null
      else jsonb_build_object(
        'id', matching_approval.id,
        'approved_by', matching_approval.approved_by,
        'approved_at', matching_approval.approved_at,
        'statement_version', matching_approval.statement_version
      )
    end
  );
end;
$$;

revoke all on function public.get_customer_activation_approval_context(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.get_customer_activation_approval_context(uuid)
  to authenticated;

-- Record an owner/admin authorization only after the same material readiness
-- conditions used by final activation are satisfied. expected_configuration_hash
-- is a compare-and-swap token from the read-context RPC: if anything changes
-- after the customer reviewed the page, approval fails closed.
create or replace function public.customer_approve_managed_activation(
  target_activation_id uuid,
  expected_configuration_hash text,
  accepted_statement_version text
)
returns public.customer_activation_approvals
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  target_activation public.managed_activations;
  target_revision public.business_ai_profile_revisions;
  target_subscription public.subscriptions;
  target_plan public.billing_plans;
  target_package_resolution record;
  resolved_service_subscription record;
  target_phone_setup public.phone_routing_setups;
  target_endpoint public.communication_endpoints;
  entitlement_type public.activated_service_type;
  current_snapshot jsonb;
  current_hash text;
  saved_approval public.customer_activation_approvals;
  inserted_approval boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if accepted_statement_version is distinct from 'customer-activation-v1' then
    raise exception 'Current activation authorization statement is required';
  end if;
  if lower(trim(coalesce(expected_configuration_hash, '')))
      !~ '^[0-9a-f]{64}$' then
    raise exception 'A valid reviewed activation configuration is required';
  end if;

  -- Use the same first lock as final activation and customer phone edits.
  select * into target_activation
  from public.managed_activations activation
  where activation.id = target_activation_id
    and public.can_access_location(activation.location_id)
  for update;

  if target_activation.id is null then
    raise exception 'Activation record is not available';
  end if;
  -- has_org_role intentionally treats platform operators as trusted for
  -- administrative workflows. Customer authorization is different: the
  -- signer must hold an actual active owner/admin membership in this org.
  if not exists (
    select 1
    from public.organization_memberships membership
    where membership.organization_id = target_activation.organization_id
      and membership.user_id = auth.uid()
      and membership.status = 'active'
      and membership.role = any(
        array['owner', 'admin']::public.organization_role[]
      )
  ) then
    raise exception 'Organization owner or admin approval is required';
  end if;
  if target_activation.status <> 'activation_pending' then
    raise exception 'Profile is not pending activation';
  end if;

  select * into target_revision
  from public.business_ai_profile_revisions revision
  where revision.id = target_activation.profile_revision_id
    and revision.business_ai_profile_id = target_activation.business_ai_profile_id
    and revision.organization_id = target_activation.organization_id
    and revision.location_id = target_activation.location_id
    and revision.status = 'approved'
  for update;

  if target_revision.id is null or target_revision.approved_at is null then
    raise exception 'Activation target must be the approved location revision';
  end if;

  -- These customer launch confirmations are persisted in the exact approved
  -- revision and are already treated as required by the activation UI. Do not
  -- let an alternate submission path bypass them.
  if not exists (
       select 1
       from jsonb_array_elements_text(
         coalesce(target_revision.communication_rules, '[]'::jsonb)
       ) rule(value)
       where lower(rule.value) like '%reviewed phone routing authorized%'
          or lower(rule.value) like '%missed-call follow-up confirmed%'
     )
     or not exists (
       select 1
       from jsonb_array_elements_text(
         coalesce(target_revision.communication_rules, '[]'::jsonb)
       ) rule(value)
       where lower(rule.value)
         like '%authorized to use the business phone number%'
     )
     or not exists (
       select 1
       from jsonb_array_elements_text(
         coalesce(target_revision.communication_rules, '[]'::jsonb)
       ) rule(value)
       where lower(rule.value) like '%compliance responsibility%'
     ) then
    raise exception
      'Required customer launch confirmations are missing from the approved profile';
  end if;

  if target_activation.target_subscription_id is null then
    raise exception 'Activation setup is not bound to a package subscription';
  end if;

  select * into target_subscription
  from public.subscriptions subscription
  where subscription.id = target_activation.target_subscription_id
  for update;

  if target_subscription.id is null
     or target_subscription.organization_id <> target_activation.organization_id
     or target_subscription.status not in ('trialing', 'active', 'past_due')
     or (
       target_subscription.status = 'past_due'
       and (
         target_subscription.grace_period_ends_at is null
         or target_subscription.grace_period_ends_at <= now()
       )
     ) then
    raise exception 'Bound activation package is not service-eligible';
  end if;

  select * into target_plan
  from public.billing_plans plan
  where plan.id = target_subscription.billing_plan_id
  for share;

  if target_plan.id is null
     or target_plan.plan_code <> target_subscription.plan_code
     or target_plan.scope <> target_subscription.scope
     or (
       target_subscription.scope = 'location'
       and target_subscription.location_id is distinct from target_activation.location_id
     )
     or (
       target_subscription.scope = 'organization'
       and target_subscription.location_id is not null
     )
     or (
       target_subscription.scope = 'organization'
       and target_plan.package = 'ai_business_operations'
     ) then
    raise exception 'Bound activation package no longer matches the location catalog';
  end if;

  if coalesce(
       target_subscription.entitlements -> target_plan.package::text,
       'false'::jsonb
     ) <> 'true'::jsonb
     or (
       coalesce(
         target_subscription.entitlements -> 'ai_front_desk',
         'false'::jsonb
       ) = 'true'::jsonb
       and coalesce(
         target_subscription.entitlements -> 'communication_hub',
         'false'::jsonb
       ) <> 'true'::jsonb
     )
     or (
       coalesce(
         target_subscription.entitlements -> 'ai_business_operations',
         'false'::jsonb
       ) = 'true'::jsonb
       and (
         coalesce(
           target_subscription.entitlements -> 'communication_hub',
           'false'::jsonb
         ) <> 'true'::jsonb
         or coalesce(
           target_subscription.entitlements -> 'ai_front_desk',
           'false'::jsonb
         ) <> 'true'::jsonb
       )
     ) then
    raise exception 'Bound activation package entitlements are not cumulative';
  end if;

  select * into target_package_resolution
  from public.resolve_location_subscription(
    target_activation.organization_id,
    target_activation.location_id,
    target_plan.package
  );

  if target_package_resolution.subscription_id
      is distinct from target_subscription.id then
    raise exception 'Bound activation package is not the canonical location package';
  end if;

  if not exists (
    select 1
    from unnest(
      enum_range(null::public.activated_service_type)
    ) entitlement(service_type)
    where coalesce(
      target_subscription.entitlements -> entitlement.service_type::text,
      'false'::jsonb
    ) = 'true'::jsonb
  ) then
    raise exception 'Bound activation package has no supported service entitlements';
  end if;

  foreach entitlement_type in array
    enum_range(null::public.activated_service_type)
  loop
    continue when coalesce(
      target_subscription.entitlements -> entitlement_type::text,
      'false'::jsonb
    ) <> 'true'::jsonb;

    select * into resolved_service_subscription
    from public.resolve_location_subscription(
      target_activation.organization_id,
      target_activation.location_id,
      entitlement_type
    );

    if resolved_service_subscription.subscription_id is null then
      raise exception
        'No canonical service-eligible subscription found for target entitlement %',
        entitlement_type;
    end if;
  end loop;

  -- Approval follows internal setup review. A target package service must
  -- already be prepared, or already active during a controlled revision
  -- upgrade, before the customer can authorize activation.
  if not exists (
    select 1
    from public.activated_services service
    where service.organization_id = target_activation.organization_id
      and service.location_id = target_activation.location_id
      and service.business_ai_profile_id =
        target_activation.business_ai_profile_id
      and service.service_type = target_plan.package
      and service.status in ('setup', 'active')
      and (
        service.status = 'active'
        or (
          service.profile_revision_id = target_activation.profile_revision_id
          and service.subscription_id = target_subscription.id
        )
      )
  ) then
    raise exception 'Target package service has not completed activation setup';
  end if;

  select * into target_phone_setup
  from public.phone_routing_setups setup
  where setup.organization_id = target_activation.organization_id
    and setup.location_id = target_activation.location_id
  for update;

  if target_phone_setup.id is null
     or target_phone_setup.status <> 'verified' then
    raise exception 'Verified phone routing is required before approval';
  end if;

  select * into target_endpoint
  from public.communication_endpoints endpoint
  where endpoint.id = target_phone_setup.destination_endpoint_id
    and endpoint.organization_id = target_activation.organization_id
    and endpoint.location_id = target_activation.location_id;

  if target_phone_setup.destination_endpoint_id is null
     or target_phone_setup.forwarding_method = 'unknown'
     or nullif(
       trim(coalesce(target_phone_setup.instruction_version, '')),
       ''
     ) is null
     or target_phone_setup.instruction_snapshot = '{}'::jsonb
     or nullif(
       trim(coalesce(target_phone_setup.rollback_instructions, '')),
       ''
     ) is null
     or target_endpoint.id is null
     or target_endpoint.channel <> 'phone'
     or target_endpoint.status <> 'active' then
    raise exception
      'Complete, active phone routing configuration is required before approval';
  end if;

  if exists (
    select required.scenario
    from unnest(array[
      'no_answer',
      'caller_id',
      'voicemail_conflict',
      'team_notification',
      'lead_creation',
      'rollback'
    ]) as required(scenario)
    where not exists (
      select 1
      from public.phone_routing_verifications verification
      where verification.phone_routing_setup_id = target_phone_setup.id
        and verification.organization_id = target_activation.organization_id
        and verification.location_id = target_activation.location_id
        and verification.scenario = required.scenario
        and verification.verified_at >= greatest(
          target_subscription.updated_at,
          target_revision.approved_at
        )
        and (
          (
            verification.status = 'passed'
            and verification.evidence <> '{}'::jsonb
          )
          or (
            required.scenario not in (
              'no_answer',
              'caller_id',
              'team_notification',
              'lead_creation',
              'rollback'
            )
            and verification.status = 'not_applicable'
            and nullif(
              trim(coalesce(verification.notes, '')),
              ''
            ) is not null
          )
        )
    )
  ) then
    raise exception 'Required phone routing verification evidence is incomplete';
  end if;

  if exists (
    select 1
    from public.phone_routing_verifications verification
    where verification.phone_routing_setup_id = target_phone_setup.id
      and verification.status = 'failed'
  ) then
    raise exception 'Failed phone routing verification must be resolved before approval';
  end if;

  current_snapshot :=
    public.customer_activation_configuration_snapshot(target_activation.id);
  current_hash := encode(
    extensions.digest(current_snapshot::text, 'sha256'),
    'hex'
  );

  if current_hash <> lower(trim(expected_configuration_hash)) then
    raise exception
      'Activation configuration changed. Review the latest configuration before approving.';
  end if;

  insert into public.customer_activation_approvals (
    managed_activation_id,
    organization_id,
    location_id,
    business_ai_profile_id,
    profile_revision_id,
    target_subscription_id,
    phone_routing_setup_id,
    configuration_hash,
    configuration_snapshot,
    statement_version,
    approved_by
  )
  values (
    target_activation.id,
    target_activation.organization_id,
    target_activation.location_id,
    target_activation.business_ai_profile_id,
    target_activation.profile_revision_id,
    target_subscription.id,
    target_phone_setup.id,
    current_hash,
    current_snapshot,
    accepted_statement_version,
    auth.uid()
  )
  on conflict on constraint
    customer_activation_approvals_actor_configuration_unique
  do nothing
  returning * into saved_approval;

  if saved_approval.id is null then
    select * into saved_approval
    from public.customer_activation_approvals approval
    where approval.managed_activation_id = target_activation.id
      and approval.configuration_hash = current_hash
      and approval.approved_by = auth.uid();
  else
    inserted_approval := true;
  end if;

  if inserted_approval then
    insert into public.audit_logs (
      organization_id,
      location_id,
      actor_user_id,
      action,
      entity_type,
      entity_id,
      metadata
    )
    values (
      target_activation.organization_id,
      target_activation.location_id,
      auth.uid(),
      'customer.activation_approved',
      'customer_activation_approval',
      saved_approval.id,
      jsonb_build_object(
        'managed_activation_id', target_activation.id,
        'profile_revision_id', target_activation.profile_revision_id,
        'target_subscription_id', target_subscription.id,
        'phone_routing_setup_id', target_phone_setup.id,
        'configuration_hash', current_hash,
        'statement_version', accepted_statement_version
      )
    );
  end if;

  return saved_approval;
end;
$$;

revoke all on function public.customer_approve_managed_activation(
  uuid,
  text,
  text
) from public, anon, authenticated, service_role;
grant execute on function public.customer_approve_managed_activation(
  uuid,
  text,
  text
) to authenticated;

-- Defense in depth for every path that can mark a managed activation live.
-- The existing activate_business_ai_profile RPC still owns payment, package,
-- routing, evidence, and service-provisioning checks. This trigger adds the
-- missing customer authorization without copying or replacing that RPC.
create or replace function public.require_customer_approval_before_live()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  current_snapshot jsonb;
  current_hash text;
  current_phone_setup_id uuid;
begin
  if tg_op = 'INSERT' then
    if new.status = 'live' then
      raise exception
        'Customer approval for the exact verified configuration is required before activation';
    end if;
    return new;
  end if;

  if new.status <> 'live' then
    return new;
  end if;

  if old.status = 'live' then
    if new.organization_id is distinct from old.organization_id
       or new.location_id is distinct from old.location_id
       or new.business_ai_profile_id is distinct from old.business_ai_profile_id
       or new.profile_revision_id is distinct from old.profile_revision_id
       or new.target_subscription_id is distinct from old.target_subscription_id
       or new.active_profile_revision_id
         is distinct from old.active_profile_revision_id then
      raise exception 'Live activation bindings cannot be changed in place';
    end if;
    return new;
  end if;

  if old.status <> 'activation_pending' then
    raise exception 'Only a pending activation can be marked live';
  end if;

  -- The helper reads the existing activation row during this BEFORE trigger.
  -- Refuse simultaneous target changes so it can never validate OLD while
  -- allowing a different NEW configuration to become live.
  if new.organization_id is distinct from old.organization_id
     or new.location_id is distinct from old.location_id
     or new.business_ai_profile_id is distinct from old.business_ai_profile_id
     or new.profile_revision_id is distinct from old.profile_revision_id
     or new.target_subscription_id is distinct from old.target_subscription_id then
    raise exception 'Activation target cannot change while marking it live';
  end if;
  if new.active_profile_revision_id
      is distinct from new.profile_revision_id then
    raise exception 'Live activation must use its customer-approved target revision';
  end if;

  current_snapshot :=
    public.customer_activation_configuration_snapshot(old.id);
  current_hash := encode(
    extensions.digest(current_snapshot::text, 'sha256'),
    'hex'
  );
  current_phone_setup_id :=
    (current_snapshot -> 'phone_routing_setup' ->> 'id')::uuid;

  if not exists (
    select 1
    from public.customer_activation_approvals approval
    where approval.managed_activation_id = old.id
      and approval.organization_id = old.organization_id
      and approval.location_id = old.location_id
      and approval.business_ai_profile_id = old.business_ai_profile_id
      and approval.profile_revision_id = old.profile_revision_id
      and approval.target_subscription_id = old.target_subscription_id
      and approval.phone_routing_setup_id = current_phone_setup_id
      and approval.configuration_hash = current_hash
      and approval.configuration_snapshot = current_snapshot
      and approval.statement_version = 'customer-activation-v1'
  ) then
    raise exception
      'Customer approval for the exact verified configuration is required before activation';
  end if;

  return new;
end;
$$;

create trigger managed_activations_require_customer_approval
before insert or update on public.managed_activations
for each row execute function public.require_customer_approval_before_live();

revoke all on function public.require_customer_approval_before_live()
  from public, anon, authenticated, service_role;
