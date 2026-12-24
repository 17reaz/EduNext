-- EduNex structural RLS guardrails.
-- Run against a local/staging Supabase database with: supabase test db
-- These checks verify RLS is enabled; they do not replace two-user behavioral tenant tests.

begin;
select plan(3);

select ok(
  not exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where c.relkind = 'r'
      and n.nspname not in (
        'pg_catalog', 'information_schema', 'auth', 'storage', 'vault',
        'extensions', 'graphql', 'graphql_public', 'realtime', '_realtime',
        '_analytics', 'pgbouncer', 'supabase_migrations', 'supabase_functions',
        'cron', 'net', 'pgmq', 'pgsodium'
      )
      and n.nspname not like 'pg_%'
      and c.relrowsecurity is not true
  ),
  'RLS is enabled on every application table'
);

select ok(
  (
    select count(*) = 3
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where c.relkind = 'r'
      and (n.nspname, c.relname) in (
        ('identity', 'permissions'),
        ('identity', 'role_permissions'),
        ('platform', 'platform_admins')
      )
      and c.relrowsecurity is true
  ),
  'Restricted authorization registries keep RLS enabled'
);

select ok(
  exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'school_directory'
      and c.relrowsecurity is true
  ),
  'Public school directory remains protected by an explicit RLS boundary'
);

select * from finish();
rollback;
