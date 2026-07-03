insert into public.user_platform_roles (user_id, role)
select id, 'platform_admin'::public.platform_role
from auth.users
where email = 'jacobmorton99@gmail.com'
on conflict (user_id, role) do nothing;