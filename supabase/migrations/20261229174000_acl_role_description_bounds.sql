-- Issue #39: bound role descriptions in the authoritative role-management RPC.
create or replace function public.save_school_role(
  p_school_id uuid,
  p_role_id uuid,
  p_role_name text,
  p_description text,
  p_permission_keys text[]
) returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_id uuid;
  v_name text := btrim(coalesce(p_role_name, ''));
  v_description text := nullif(btrim(coalesce(p_description, '')), '');
  v_keys text[] := coalesce(p_permission_keys, array[]::text[]);
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if not private.has_school_permission(p_school_id, 'roles.manage') then
    raise exception 'You do not have permission to manage school roles' using errcode = '42501';
  end if;
  if v_name = '' or char_length(v_name) > 80 then
    raise exception 'Role name is required and must be at most 80 characters' using errcode = '22023';
  end if;
  if v_description is not null and char_length(v_description) > 500 then
    raise exception 'Role description must not exceed 500 characters' using errcode = '22023';
  end if;
  if cardinality(v_keys) <> (select count(distinct x) from unnest(v_keys) x) then
    raise exception 'Duplicate permissions are not allowed' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(v_keys) x
    where not exists (select 1 from identity.permissions p where p.permission_key = x)
  ) then
    raise exception 'One or more selected permissions are invalid' using errcode = '22023';
  end if;

  if p_role_id is null then
    insert into identity.roles(school_id, name, description, is_system)
    values (p_school_id, v_name, v_description, false)
    returning id into v_id;
  else
    select r.id into v_id
    from identity.roles r
    where r.id = p_role_id and r.school_id = p_school_id
    for update;
    if v_id is null then
      raise exception 'Role not found in this school' using errcode = 'P0002';
    end if;
    if exists (
      select 1 from identity.roles r
      where r.id = v_id and r.is_system and r.name <> v_name
    ) then
      raise exception 'System role names cannot be changed' using errcode = '22023';
    end if;
    update identity.roles
    set description = v_description
    where id = v_id and school_id = p_school_id;
  end if;

  delete from identity.role_permissions where role_id = v_id;
  insert into identity.role_permissions(role_id, permission_id)
  select v_id, p.id
  from identity.permissions p
  where p.permission_key = any(v_keys)
  on conflict do nothing;

  return v_id;
exception
  when unique_violation then
    raise exception 'A role with this name already exists in this school' using errcode = '23505';
end
$function$;

revoke all on function public.save_school_role(uuid, uuid, text, text, text[]) from public, anon;
grant execute on function public.save_school_role(uuid, uuid, text, text, text[]) to authenticated;
