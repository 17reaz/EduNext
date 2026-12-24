-- Configurable, tenant-scoped role and permission administration.
insert into identity.permissions(permission_key,description) values
('roles.view','View school roles and permission catalog'),
('roles.manage','Create, edit, delete school roles and configure permissions')
on conflict(permission_key) do update set description=excluded.description;
insert into identity.role_permissions(role_id,permission_id)
select r.id,p.id from identity.roles r cross join identity.permissions p
where r.name='Admin' and p.permission_key in ('roles.view','roles.manage') on conflict do nothing;
create or replace function public.get_school_role_configuration(p_school_id uuid)
returns table(role_id uuid,role_name text,description text,is_system boolean,permission_keys text[])
language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'roles.view') and not private.has_school_permission(p_school_id,'roles.manage') then raise exception 'You do not have permission to view school roles'; end if;
 return query select r.id,r.name,r.description,r.is_system,coalesce(array_agg(p.permission_key order by p.permission_key) filter(where p.permission_key is not null),array[]::text[])
 from identity.roles r left join identity.role_permissions rp on rp.role_id=r.id left join identity.permissions p on p.id=rp.permission_id
 where r.school_id=p_school_id group by r.id order by r.is_system desc,r.name;
end; $$;
create or replace function public.get_school_permission_catalog(p_school_id uuid)
returns table(permission_key text,description text,permission_group text)
language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'roles.view') and not private.has_school_permission(p_school_id,'roles.manage') then raise exception 'You do not have permission to view the permission catalog'; end if;
 return query select p.permission_key,p.description,split_part(p.permission_key,'.',1) from identity.permissions p order by 3,p.permission_key;
end; $$;
create or replace function public.save_school_role(p_school_id uuid,p_role_id uuid,p_role_name text,p_description text,p_permission_keys text[])
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_id uuid; v_name text:=btrim(coalesce(p_role_name,'')); v_keys text[]:=coalesce(p_permission_keys,array[]::text[]);
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'roles.manage') then raise exception 'You do not have permission to manage school roles'; end if;
 if v_name='' or length(v_name)>80 then raise exception 'Role name is required and must be at most 80 characters'; end if;
 if cardinality(v_keys)<>(select count(distinct x) from unnest(v_keys) x) then raise exception 'Duplicate permissions are not allowed'; end if;
 if exists(select 1 from unnest(v_keys) x where not exists(select 1 from identity.permissions p where p.permission_key=x)) then raise exception 'One or more selected permissions are invalid'; end if;
 if p_role_id is null then insert into identity.roles(school_id,name,description,is_system) values(p_school_id,v_name,nullif(btrim(coalesce(p_description,'')),''),false) returning id into v_id;
 else
  select r.id into v_id from identity.roles r where r.id=p_role_id and r.school_id=p_school_id for update;
  if v_id is null then raise exception 'Role not found in this school'; end if;
  if exists(select 1 from identity.roles r where r.id=v_id and r.is_system and r.name<>v_name) then raise exception 'System role names cannot be changed'; end if;
  update identity.roles set description=nullif(btrim(coalesce(p_description,'')),'') where id=v_id and school_id=p_school_id;
 end if;
 delete from identity.role_permissions where role_id=v_id;
 insert into identity.role_permissions(role_id,permission_id) select v_id,p.id from identity.permissions p where p.permission_key=any(v_keys) on conflict do nothing;
 return v_id;
exception when unique_violation then raise exception 'A role with this name already exists in this school';
end; $$;
create or replace function public.delete_school_role(p_school_id uuid,p_role_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'roles.manage') then raise exception 'You do not have permission to manage school roles'; end if;
 if not exists(select 1 from identity.roles r where r.id=p_role_id and r.school_id=p_school_id) then raise exception 'Role not found in this school'; end if;
 if exists(select 1 from identity.roles r where r.id=p_role_id and r.is_system) then raise exception 'System roles cannot be deleted'; end if;
 if exists(select 1 from identity.membership_roles mr where mr.role_id=p_role_id and mr.school_id=p_school_id) or exists(select 1 from identity.school_invitations i where i.role_id=p_role_id and i.school_id=p_school_id and i.status='pending') then raise exception 'Role is assigned to members or pending invitations. Reassign them before deleting.'; end if;
 delete from identity.role_permissions where role_id=p_role_id;
 delete from identity.roles where id=p_role_id and school_id=p_school_id;
end; $$;
revoke all on function public.get_school_role_configuration(uuid) from public,anon;
revoke all on function public.get_school_permission_catalog(uuid) from public,anon;
revoke all on function public.save_school_role(uuid,uuid,text,text,text[]) from public,anon;
revoke all on function public.delete_school_role(uuid,uuid) from public,anon;
grant execute on function public.get_school_role_configuration(uuid) to authenticated;
grant execute on function public.get_school_permission_catalog(uuid) to authenticated;
grant execute on function public.save_school_role(uuid,uuid,text,text,text[]) to authenticated;
grant execute on function public.delete_school_role(uuid,uuid) to authenticated;