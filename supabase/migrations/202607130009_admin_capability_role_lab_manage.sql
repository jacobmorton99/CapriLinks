-- PostgreSQL requires a newly added enum value to commit before a later
-- migration can reference it in has_admin_capability().
alter type public.admin_capability add value if not exists 'role_lab_manage';
