-- Settings management RPCs guarded by the existing change_settings capability.
-- Follows the same security-definer + search_path + audit pattern as other operational RPCs.

-- ─── ORGANIZATION ─────────────────────────────────────────────────────────────

create or replace function public.update_organization(
  target_organization_id uuid,
  target_location_id     uuid,       -- for has_organization_capability check
  org_name               text    default null,
  org_legal_name         text    default null,
  org_website_url        text    default null,
  clear_legal_name       boolean default false,
  clear_website_url      boolean default false
)
returns public.organizations
language plpgsql
security definer
set search_path = public
as $$
declare
  org public.organizations;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  if not public.has_organization_capability(
    target_organization_id, target_location_id, 'change_settings'
  ) then
    raise exception 'Change settings capability required';
  end if;

  select * into org from public.organizations
    where id = target_organization_id for update;
  if org.id is null then raise exception 'Organization not found'; end if;

  if org_name is not null and trim(org_name) = '' then
    raise exception 'Organization name cannot be blank';
  end if;

  update public.organizations set
    name        = coalesce(nullif(trim(org_name), ''), name),
    legal_name  = case
                    when clear_legal_name  then null
                    when org_legal_name is not null then nullif(trim(org_legal_name), '')
                    else legal_name
                  end,
    website_url = case
                    when clear_website_url then null
                    when org_website_url is not null then nullif(trim(org_website_url), '')
                    else website_url
                  end,
    updated_at  = now()
  where id = target_organization_id
  returning * into org;

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id,
    action, entity_type, entity_id, metadata
  ) values (
    target_organization_id, target_location_id, auth.uid(),
    'organization.updated', 'organization', org.id,
    jsonb_build_object(
      'name',        org.name,
      'legal_name',  org.legal_name,
      'website_url', org.website_url
    )
  );

  return org;
end;
$$;

-- ─── LOCATION ─────────────────────────────────────────────────────────────────

create or replace function public.update_location(
  target_location_id uuid,
  loc_name           text    default null,
  loc_phone          text    default null,
  loc_address_line_1 text    default null,
  loc_address_line_2 text    default null,
  loc_city           text    default null,
  loc_region         text    default null,
  loc_postal_code    text    default null,
  loc_country        text    default null,
  loc_timezone       text    default null,
  clear_phone        boolean default false,
  clear_address      boolean default false
)
returns public.locations
language plpgsql
security definer
set search_path = public
as $$
declare
  loc public.locations;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into loc from public.locations
    where id = target_location_id for update;
  if loc.id is null then raise exception 'Location not found'; end if;

  if not public.has_organization_capability(
    loc.organization_id, target_location_id, 'change_settings'
  ) then
    raise exception 'Change settings capability required';
  end if;

  if loc_name is not null and trim(loc_name) = '' then
    raise exception 'Location name cannot be blank';
  end if;

  update public.locations set
    name           = coalesce(nullif(trim(loc_name), ''), name),
    phone          = case
                       when clear_phone then null
                       when loc_phone is not null then nullif(trim(loc_phone), '')
                       else phone
                     end,
    address_line_1 = case
                       when clear_address then null
                       when loc_address_line_1 is not null then nullif(trim(loc_address_line_1), '')
                       else address_line_1
                     end,
    address_line_2 = case
                       when clear_address then null
                       when loc_address_line_2 is not null then nullif(trim(loc_address_line_2), '')
                       else address_line_2
                     end,
    city           = case
                       when clear_address then null
                       when loc_city is not null then nullif(trim(loc_city), '')
                       else city
                     end,
    region         = case
                       when clear_address then null
                       when loc_region is not null then nullif(trim(loc_region), '')
                       else region
                     end,
    postal_code    = case
                       when clear_address then null
                       when loc_postal_code is not null then nullif(trim(loc_postal_code), '')
                       else postal_code
                     end,
    country        = coalesce(nullif(trim(loc_country), ''), country),
    timezone       = coalesce(nullif(trim(loc_timezone), ''), timezone),
    updated_at     = now()
  where id = target_location_id
  returning * into loc;

  insert into public.audit_logs (
    organization_id, location_id, actor_user_id,
    action, entity_type, entity_id, metadata
  ) values (
    loc.organization_id, target_location_id, auth.uid(),
    'location.updated', 'location', loc.id,
    jsonb_build_object(
      'name',     loc.name,
      'timezone', loc.timezone,
      'country',  loc.country
    )
  );

  return loc;
end;
$$;
