-- The capability value must commit before any later migration references it.
-- PostgreSQL does not permit a newly added enum value to be used safely in
-- the same transaction in which ALTER TYPE adds it.
alter type public.admin_capability
  add value if not exists 'profile_review_agent_manage';
