-- Phase 4: Communication Hub pilot operations.
-- communication_endpoints has no authenticated insert/update/delete grants (it is
-- service_role-only at the table level), so admin provisioning needs explicit
-- security-definer RPCs the same way admin_update_support_ticket /
-- admin_update_reliability_event already work (202606160002_admin_operations.sql).
-- Both RPCs only ever produce safe, non-live capability presets — live provider
-- credentials and outbound=true are intentionally out of scope for this phase.

-- ─── PROVISION A COMMUNICATION ENDPOINT ───────────────────────────────────────

create or replace function public.admin_create_communication_endpoint(
  target_location_id uuid,
  endpoint_channel public.conversation_channel,
  endpoint_address text,
  endpoint_provider_key text,
  endpoint_provider_account_reference text,
  endpoint_display_name text,
  endpoint_mode text,
  endpoint_status public.communication_endpoint_status default 'active'
)
returns public.communication_endpoints
language plpgsql
security definer
set search_path = public
as $$
declare
  target_organization_id uuid;
  target_activated_service_id uuid;
  normalized_address text := nullif(trim(endpoint_address), '');
  normalized_provider_key text := nullif(trim(endpoint_provider_key), '');
  normalized_account_reference text := nullif(trim(endpoint_provider_account_reference), '');
  endpoint_capabilities jsonb;
  created_endpoint public.communication_endpoints;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.has_platform_role(
    array['platform_admin','operations','support']::public.platform_role[]
  ) then
    raise exception 'Platform role required: platform_admin, operations, or support';
  end if;

  select organization_id into target_organization_id from public.locations where id = target_location_id;
  if target_organization_id is null then raise exception 'Location not found'; end if;

  -- Every endpoint must belong to an activated Communication Hub service for its
  -- location (table FK requires it); resolve it instead of asking the admin for an id.
  select id into target_activated_service_id from public.activated_services
  where location_id = target_location_id and service_type = 'communication_hub'
  order by created_at desc
  limit 1;
  if target_activated_service_id is null then
    raise exception 'Location does not have a Communication Hub activated service. Approve activation before provisioning an endpoint.';
  end if;

  if normalized_address is null then raise exception 'Endpoint address is required'; end if;
  if normalized_provider_key is null then raise exception 'Provider key is required'; end if;
  if endpoint_mode not in ('manual', 'test_allowlist') then
    raise exception 'Endpoint mode must be manual or test_allowlist for pilot provisioning';
  end if;
  if endpoint_status = 'active' and endpoint_channel = 'sms' and normalized_account_reference is null then
    raise exception 'An active SMS endpoint requires a provider account reference';
  end if;

  -- Safe, non-live capability presets only. "manual" never enables outbound and uses
  -- a provider_key the adapter registry does not recognize, so even a misconfigured
  -- outbound attempt fails closed instead of dispatching. "test_allowlist" enables
  -- test_outbound only, which still requires COMMUNICATION_SMS_OUTBOUND_MODE=test_allowlist
  -- and an allowlisted recipient before anything is sent.
  endpoint_capabilities := case endpoint_mode
    when 'manual' then jsonb_build_object(
      'sms', true, 'inbound', true, 'outbound', false,
      'test_outbound', false, 'delivery_receipts', false, 'a2p_10dlc_status', 'not_required'
    )
    else jsonb_build_object(
      'sms', true, 'inbound', true, 'outbound', false,
      'test_outbound', true, 'delivery_receipts', true, 'a2p_10dlc_status', 'pending'
    )
  end;

  insert into public.communication_endpoints (
    organization_id, location_id, activated_service_id, channel, normalized_address,
    display_name, provider_key, provider_account_reference, status, capabilities
  ) values (
    target_organization_id, target_location_id, target_activated_service_id, endpoint_channel, normalized_address,
    nullif(trim(endpoint_display_name), ''), normalized_provider_key, normalized_account_reference, endpoint_status, endpoint_capabilities
  ) returning * into created_endpoint;

  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    target_organization_id, target_location_id, auth.uid(), 'communication_endpoint.provisioned',
    'communication_endpoint', created_endpoint.id,
    jsonb_build_object('mode', endpoint_mode, 'status', endpoint_status, 'channel', endpoint_channel)
  );

  return created_endpoint;
end;
$$;

-- ─── UPDATE ENDPOINT STATUS ────────────────────────────────────────────────────

create or replace function public.admin_update_communication_endpoint_status(
  target_endpoint_id uuid,
  new_status public.communication_endpoint_status
)
returns public.communication_endpoints
language plpgsql
security definer
set search_path = public
as $$
declare
  endpoint public.communication_endpoints;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.has_platform_role(
    array['platform_admin','operations','support']::public.platform_role[]
  ) then
    raise exception 'Platform role required: platform_admin, operations, or support';
  end if;

  select * into endpoint from public.communication_endpoints where id = target_endpoint_id for update;
  if endpoint.id is null then raise exception 'Communication endpoint not found'; end if;

  if new_status = 'active' and endpoint.channel = 'sms'
    and nullif(trim(endpoint.provider_account_reference), '') is null
  then
    raise exception 'An active SMS endpoint requires a provider account reference';
  end if;

  update public.communication_endpoints
  set status = new_status, updated_at = now()
  where id = target_endpoint_id
  returning * into endpoint;

  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    endpoint.organization_id, endpoint.location_id, auth.uid(), 'communication_endpoint.status_updated',
    'communication_endpoint', endpoint.id, jsonb_build_object('status', new_status)
  );

  return endpoint;
end;
$$;

revoke all on function public.admin_create_communication_endpoint(
  uuid, public.conversation_channel, text, text, text, text, text, public.communication_endpoint_status
) from public, anon;
revoke all on function public.admin_update_communication_endpoint_status(uuid, public.communication_endpoint_status) from public, anon;
grant execute on function public.admin_create_communication_endpoint(
  uuid, public.conversation_channel, text, text, text, text, text, public.communication_endpoint_status
) to authenticated;
grant execute on function public.admin_update_communication_endpoint_status(uuid, public.communication_endpoint_status) to authenticated;
