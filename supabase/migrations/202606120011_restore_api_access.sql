grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all privileges on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

grant execute on function public.has_platform_role(public.platform_role[]) to authenticated, service_role;
grant execute on function public.is_platform_staff() to authenticated, service_role;
grant execute on function public.is_platform_admin() to authenticated, service_role;
grant execute on function public.is_platform_operator() to authenticated, service_role;
grant execute on function public.is_org_member(uuid) to authenticated, service_role;
grant execute on function public.has_org_role(uuid, public.organization_role[]) to authenticated, service_role;
grant execute on function public.can_access_location(uuid) to authenticated, service_role;
grant execute on function public.create_customer_foundation(text,text,text) to authenticated;
grant execute on function public.create_business_ai_profile_for_location(uuid,text) to authenticated;
grant execute on function public.save_business_ai_profile_draft(uuid,text,text,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,text) to authenticated;
grant execute on function public.submit_business_ai_profile_revision(uuid) to authenticated;
grant execute on function public.create_business_ai_profile_draft(uuid) to authenticated;
grant execute on function public.approve_business_ai_profile_revision(uuid) to authenticated;
grant execute on function public.reject_business_ai_profile_revision(uuid,text) to authenticated;
grant execute on function public.activate_business_ai_profile(uuid) to authenticated;
grant execute on function public.get_active_business_ai_profile_revision(uuid) to authenticated, service_role;

alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all privileges on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;
