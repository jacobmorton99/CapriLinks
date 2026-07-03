-- Grants the support platform role ai_front_desk_manage, matching
-- adminCapabilityRoles.ai_front_desk_manage in lib/auth/admin-permissions.ts
-- (platform_admin and operations already pass has_admin_capability unconditionally).

create or replace function public.has_admin_capability(required_capability public.admin_capability)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_platform_roles platform_role
    where platform_role.user_id = auth.uid()
      and (
        platform_role.role = 'platform_admin'
        or (platform_role.role = 'operations')
        or (platform_role.role = 'support' and required_capability in (
          'tenant_directory_view', 'support_manage', 'reliability_manage',
          'platform_health_view', 'customer_health_view', 'communication_manage',
          'ai_front_desk_manage'
        ))
        or (platform_role.role = 'billing_admin' and required_capability in (
          'tenant_directory_view', 'subscription_manage'
        ))
        or (platform_role.role = 'analyst' and required_capability in (
          'platform_health_view', 'customer_health_view', 'analytics_view'
        ))
      )
  );
$$;
