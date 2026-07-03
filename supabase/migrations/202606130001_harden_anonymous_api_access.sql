-- Application data is authenticated-only. Keep RLS as the primary tenant
-- boundary and remove anonymous privileges as defense in depth.
revoke all privileges on all tables in schema public from anon;
revoke all privileges on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon;
revoke execute on all functions in schema public from public;

alter default privileges for role postgres in schema public
revoke all privileges on tables from anon;

alter default privileges for role postgres in schema public
revoke all privileges on sequences from anon;

alter default privileges for role postgres in schema public
revoke execute on functions from anon;

alter default privileges for role postgres in schema public
revoke execute on functions from public;
