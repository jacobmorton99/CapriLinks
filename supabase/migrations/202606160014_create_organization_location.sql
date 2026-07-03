-- Phase 4.6: multi-location management. locations has no authenticated insert
-- grant of its own beyond RLS (locations_admin_manage already permits owner/admin
-- inserts directly), but every other tenant-scoped create action in this codebase
-- goes through a security-definer RPC so the permission check is explicit and the
-- action is audited — this keeps location creation consistent with that pattern
-- (create_organization_invitation, admin_create_communication_endpoint, etc.)
-- rather than relying on a bare RLS-gated insert from the client.

create or replace function public.create_organization_location(
  target_organization_id uuid,
  location_name text,
  location_timezone text default null
)
returns public.locations
language plpgsql
security definer
set search_path = public
as $$
declare
  new_location public.locations;
  normalized_name text := nullif(trim(location_name), '');
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.has_org_role(target_organization_id, array['owner', 'admin']::public.organization_role[]) then
    raise exception 'Owner or admin access is required to add a location';
  end if;
  if normalized_name is null then raise exception 'Location name is required'; end if;

  insert into public.locations (organization_id, name, timezone)
  values (
    target_organization_id,
    normalized_name,
    coalesce(nullif(trim(location_timezone), ''), 'America/Los_Angeles')
  )
  returning * into new_location;

  insert into public.audit_logs (organization_id, location_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    target_organization_id, new_location.id, auth.uid(), 'location.created',
    'location', new_location.id, jsonb_build_object('name', new_location.name)
  );

  return new_location;
end;
$$;

revoke all on function public.create_organization_location(uuid, text, text) from public, anon;
grant execute on function public.create_organization_location(uuid, text, text) to authenticated;
