-- Keep the production schema migration in source control.
-- The live database already received this migration; this file records the same change for fresh environments.
create or replace function private.canonical_school_slug(p_value text)
returns text
language sql
immutable
set search_path = ''
as $function$
  select pg_catalog.btrim(
    pg_catalog.left(
      pg_catalog.btrim(
        pg_catalog.regexp_replace(pg_catalog.lower(pg_catalog.btrim(coalesce(p_value, ''))), '[^a-z0-9]+', '-', 'g'),
        '-'
      ),
      80
    ),
    '-'
  );
$function$;

create or replace function public.canonicalize_school_slug(p_value text)
returns text
language sql
immutable
security definer
set search_path = ''
as $function$
  select private.canonical_school_slug(p_value);
$function$;

revoke all on function private.canonical_school_slug(text) from public, anon, authenticated;
revoke all on function public.canonicalize_school_slug(text) from public;
grant execute on function public.canonicalize_school_slug(text) to anon, authenticated;

create or replace function public.create_school_for_current_user(
  p_school_name text,
  p_slug text,
  p_admin_full_name text,
  p_email text default null,
  p_phone text default null,
  p_address text default null
) returns uuid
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
  v_school_name text := btrim(coalesce(p_school_name, ''));
  v_slug text := private.canonical_school_slug(p_slug);
  v_admin_name text := btrim(coalesce(p_admin_full_name, ''));
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_phone text := nullif(btrim(coalesce(p_phone, '')), '');
  v_address text := nullif(btrim(coalesce(p_address, '')), '');
  v_phone_digits text;
begin
  if v_user_id is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if char_length(v_school_name) < 2 or char_length(v_school_name) > 150 then
    raise exception 'School name must contain 2 to 150 characters' using errcode = '22023';
  end if;
  if char_length(v_admin_name) < 1 or char_length(v_admin_name) > 120 then
    raise exception 'Admin full name must contain 1 to 120 characters' using errcode = '22023';
  end if;
  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(v_slug) > 80 then
    raise exception 'Invalid school URL slug' using errcode = '22023';
  end if;
  if v_email is not null and (
    char_length(v_email) > 254
    or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ) then
    raise exception 'Enter a valid school email address (maximum 254 characters)' using errcode = '22023';
  end if;
  if v_phone is not null then
    if char_length(v_phone) > 32 or v_phone !~ '^\+?[0-9][0-9 .()/-]*$' then
      raise exception 'Enter a valid phone number (maximum 32 characters)' using errcode = '22023';
    end if;
    v_phone_digits := regexp_replace(v_phone, '[^0-9]', '', 'g');
    if char_length(v_phone_digits) < 7 or char_length(v_phone_digits) > 15 then
      raise exception 'Phone number must contain 7 to 15 digits' using errcode = '22023';
    end if;
  end if;
  if v_address is not null and char_length(v_address) > 500 then
    raise exception 'School address must not exceed 500 characters' using errcode = '22023';
  end if;

  insert into core.schools(name, slug, email, phone, address, status)
  values (v_school_name, v_slug, v_email, v_phone, v_address, 'trial')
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
  select v_admin_role_id, p.id from identity.permissions p
  where p.permission_key in ('staff.view', 'staff.create', 'staff.invite')
  on conflict do nothing;
  insert into identity.role_permissions(role_id, permission_id)
  select v_staff_role_id, p.id from identity.permissions p
  where p.permission_key = 'staff.view'
  on conflict do nothing;
  insert into identity.membership_roles(membership_id, school_id, role_id)
  values (v_membership_id, v_school_id, v_owner_role_id);
  insert into identity.profiles(id, full_name)
  values (v_user_id, v_admin_name)
  on conflict(id) do update set full_name = excluded.full_name;

  return v_school_id;
exception
  when unique_violation then
    raise exception 'This school URL is already in use. Please choose another one.' using errcode = '23505';
end
$function$;

revoke all on function public.create_school_for_current_user(text, text, text, text, text, text) from public, anon;
grant execute on function public.create_school_for_current_user(text, text, text, text, text, text) to authenticated;
