-- Admin activation queues need one authoritative, batch-readable customer
-- approval signal. Recomputing the exact configuration in application code
-- would drift from the final live trigger, while calling the single-activation
-- customer context RPC once per row would create an avoidable N+1 query.

create or replace function public.list_managed_activation_customer_approval_statuses()
returns table (
  activation_id uuid,
  current_customer_approved boolean
)
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  activation_record public.managed_activations;
  current_snapshot jsonb;
  current_hash text;
  current_phone_setup_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role'
     and not coalesce(public.is_platform_operator(), false) then
    raise exception 'Platform operations access required';
  end if;

  for activation_record in
    select activation.*
    from public.managed_activations activation
    order by activation.created_at, activation.id
  loop
    activation_id := activation_record.id;
    current_customer_approved := false;
    current_snapshot := null;
    current_hash := null;
    current_phone_setup_id := null;

    begin
      current_snapshot :=
        public.customer_activation_configuration_snapshot(activation_record.id);
      current_hash := encode(
        extensions.digest(current_snapshot::text, 'sha256'),
        'hex'
      );
      current_phone_setup_id :=
        (current_snapshot -> 'phone_routing_setup' ->> 'id')::uuid;

      select exists (
        select 1
        from public.customer_activation_approvals approval
        where approval.managed_activation_id = activation_record.id
          and approval.organization_id = activation_record.organization_id
          and approval.location_id = activation_record.location_id
          and approval.business_ai_profile_id =
            activation_record.business_ai_profile_id
          and approval.profile_revision_id =
            activation_record.profile_revision_id
          and approval.target_subscription_id =
            activation_record.target_subscription_id
          and approval.phone_routing_setup_id = current_phone_setup_id
          and approval.configuration_hash = current_hash
          and approval.configuration_snapshot = current_snapshot
          and approval.statement_version = 'customer-activation-v1'
      )
      into current_customer_approved;
    exception
      when others then
        -- A queue row can predate setup or be partially configured. One bad
        -- row must never suppress the whole admin queue, and it must never be
        -- interpreted as approved.
        current_customer_approved := false;
    end;

    return next;
  end loop;
end;
$$;

revoke all on function public.list_managed_activation_customer_approval_statuses()
  from public, anon, authenticated, service_role;
grant execute on function public.list_managed_activation_customer_approval_statuses()
  to authenticated, service_role;
