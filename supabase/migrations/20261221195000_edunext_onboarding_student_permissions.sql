create or replace function public.create_school_for_current_user(
  p_school_name text,
  p_slug text,
  p_admin_full_name text,
  p_email text default null,
  p_phone text default null,
  p_address text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_school_id uuid;
  v_owner_role_id uuid;
  v_membership_id uuid;
  v_admin_role_id uuid;
  v_staff_role_id uuid;
  v_school_name text := pg_catalog.btrim(coalesce(p_school_name, ''));
  v_slug text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_slug, '')));
  v_admin_name text := pg_catalog.btrim(coalesce(p_admin_full_name, ''));
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if v_school_name = '' or pg_catalog.length(v_school_name) > 150 then raise exception 'School name is required and must be at most 150 characters'; end if;
  if v_admin_name = '' or pg_catalog.length(v_admin_name) > 120 then raise exception 'Admin full name is required and must be at most 120 characters'; end if;
  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or pg_catalog.length(v_slug) > 80 then raise exception 'Invalid school URL slug'; end if;

  insert into core.schools(name, slug, email, phone, address, status)
  values (
    v_school_name, v_slug,
    nullif(pg_catalog.lower(pg_catalog.btrim(coalesce(p_email, ''))), ''),
    nullif(pg_catalog.btrim(coalesce(p_phone, '')), ''),
    nullif(pg_catalog.btrim(coalesce(p_address, '')), ''),
    'trial'
  )
  returning id into v_school_id;

  insert into core.school_settings(school_id, timezone, currency, settings)
  values (v_school_id, 'Asia/Dhaka', 'BDT', '{}'::jsonb);

  insert into identity.school_memberships(school_id, user_id, status)
  values (v_school_id, v_user_id, 'active')
  returning id into v_membership_id;

  insert into identity.roles(school_id, name, description, is_system)
  values (v_school_id, 'Owner', 'Primary school owner and administrator', true)
  returning id into v_owner_role_id;

  insert into identity.roles(school_id, name, description, is_system)
  values (v_school_id, 'Admin', 'School administrator', true)
  returning id into v_admin_role_id;

  insert into identity.roles(school_id, name, description, is_system)
  values (v_school_id, 'Staff', 'School staff member', true)
  returning id into v_staff_role_id;

  insert into identity.role_permissions(role_id, permission_id)
  select v_admin_role_id, p.id
  from identity.permissions p
  where p.permission_key in ('dashboard.view', 'staff.view', 'staff.create', 'staff.invite', 'students.view', 'students.create')
  on conflict do nothing;

  insert into identity.role_permissions(role_id, permission_id)
  select v_staff_role_id, p.id
  from identity.permissions p
  where p.permission_key in ('dashboard.view', 'staff.view')
  on conflict do nothing;

  insert into identity.membership_roles(membership_id, school_id, role_id)
  values (v_membership_id, v_school_id, v_owner_role_id);

  insert into identity.profiles(id, full_name)
  values (v_user_id, v_admin_name)
  on conflict (id) do update set full_name = excluded.full_name;

  return v_school_id;
exception
  when unique_violation then
    raise exception 'This school URL is already in use. Please choose another one.';
end;
$function$;
