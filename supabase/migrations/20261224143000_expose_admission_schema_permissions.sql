-- Grant the authenticated Data API role access to the Admission schema.
-- Row visibility remains controlled by the existing RLS policies.
grant usage on schema admission to authenticated, service_role;
grant select, insert, update, delete on all tables in schema admission to authenticated;
grant all privileges on all tables in schema admission to service_role;
grant execute on all routines in schema admission to authenticated, service_role;
grant usage, select on all sequences in schema admission to authenticated, service_role;
alter default privileges for role postgres in schema admission grant select, insert, update, delete on tables to authenticated;
alter default privileges for role postgres in schema admission grant all on tables to service_role;
alter default privileges for role postgres in schema admission grant execute on routines to authenticated, service_role;
alter default privileges for role postgres in schema admission grant usage, select on sequences to authenticated, service_role;
