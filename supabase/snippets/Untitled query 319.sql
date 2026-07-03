grant all privileges on table public.user_platform_roles to service_role;

do $$
begin
  if not exists (
    select 1
    from auth.users
    where id = 'b6d4b63d-446b-4a41-aa62-1f6fdbee7f3f'
      and lower(email) = 'jacobmorton99@gmail.com'
  ) then
    raise exception 'UID and email do not match';
  end if;

  insert into public.user_platform_roles (user_id, role, granted_by)
  values (
    'b6d4b63d-446b-4a41-aa62-1f6fdbee7f3f',
    'platform_admin',
    'b6d4b63d-446b-4a41-aa62-1f6fdbee7f3f'
  )
  on conflict (user_id, role) do nothing;
end $$;