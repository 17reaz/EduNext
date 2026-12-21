-- RBAC hardening and school onboarding defaults.
-- Owner is a school-level super role; Admin receives explicit module permissions.

create or replace function private.has_school_permission(p_school_id uuid,p_permission_key text)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(
  select 1 from identity.school_memberships sm
  join identity.membership_roles mr on mr.membership_id=sm.id and mr.school_id=sm.school_id
  join identity.roles r on r.id=mr.role_id and r.school_id=mr.school_id
  left join identity.role_permissions rp on rp.role_id=r.id
  left join identity.permissions p on p.id=rp.permission_id
  where sm.school_id=p_school_id and sm.user_id=(select auth.uid()) and sm.status='active'
    and (r.name='Owner' or p.permission_key=p_permission_key)
 );
$$;
revoke all on function private.has_school_permission(uuid,text) from public,anon,authenticated;

create or replace function public.get_my_school_permissions(p_school_id uuid)
returns table(permission_key text) language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.is_school_member(p_school_id) then raise exception 'You do not have access to this school'; end if;
 return query
 select distinct p.permission_key from identity.permissions p
 where exists(
  select 1 from identity.school_memberships sm
  join identity.membership_roles mr on mr.membership_id=sm.id and mr.school_id=sm.school_id
  join identity.roles r on r.id=mr.role_id and r.school_id=mr.school_id
  left join identity.role_permissions rp on rp.role_id=r.id
  where sm.school_id=p_school_id and sm.user_id=(select auth.uid()) and sm.status='active'
    and (r.name='Owner' or rp.permission_id=p.id)
 );
end; $$;

create or replace function public.can_manage_school_members(p_school_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select private.has_school_permission(p_school_id,'staff.invite'); $$;

create or replace function public.get_school_staff(p_school_id uuid)
returns table(id uuid,employee_code text,full_name text,designation text,phone text,joining_date date,status text)
language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'staff.view') then raise exception 'You do not have permission to view staff'; end if;
 return query select st.id,st.employee_code,st.full_name,st.designation,st.phone,st.joining_date,st.status
 from people.staff st where st.school_id=p_school_id order by st.full_name;
end; $$;

create or replace function public.create_school_staff(
 p_school_id uuid,p_employee_code text,p_full_name text,
 p_designation text default null,p_phone text default null,p_joining_date date default null
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'staff.create') then raise exception 'You do not have permission to create staff'; end if;
 if nullif(trim(p_employee_code),'') is null or nullif(trim(p_full_name),'') is null then
  raise exception 'Employee ID and full name are required';
 end if;
 insert into people.staff(school_id,employee_code,full_name,designation,phone,joining_date,status)
 values(p_school_id,trim(p_employee_code),trim(p_full_name),nullif(trim(p_designation),''),
        nullif(trim(p_phone),''),p_joining_date,'active') returning id into v_id;
 return v_id;
exception when unique_violation then raise exception 'This employee ID is already used in this school';
end; $$;

drop function if exists public.provision_invited_school_member(uuid,uuid,text);
create or replace function public.provision_invited_school_member(
 p_school_id uuid,p_user_id uuid,p_full_name text,p_employee_code text
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_membership_id uuid; v_staff_role_id uuid;
begin
 if auth.role()<>'service_role' then raise exception 'Service role required'; end if;
 if p_school_id is null or p_user_id is null or nullif(trim(p_full_name),'') is null
    or nullif(trim(p_employee_code),'') is null then
  raise exception 'School, user, full name and employee ID are required';
 end if;
 insert into identity.profiles(id,full_name) values(p_user_id,trim(p_full_name))
 on conflict(id) do update set full_name=excluded.full_name;
 insert into identity.school_memberships(school_id,user_id,status)
 values(p_school_id,p_user_id,'active') returning id into v_membership_id;
 select id into v_staff_role_id from identity.roles where school_id=p_school_id and name='Staff' limit 1;
 if v_staff_role_id is null then raise exception 'Staff role is not configured for this school'; end if;
 insert into identity.membership_roles(school_id,membership_id,role_id)
 values(p_school_id,v_membership_id,v_staff_role_id);
 insert into people.staff(school_id,user_id,employee_code,full_name,status)
 values(p_school_id,p_user_id,trim(p_employee_code),trim(p_full_name),'active');
 return v_membership_id;
exception when unique_violation then raise exception 'This user or employee ID is already registered in this school';
end; $$;

create or replace function public.create_school_for_current_user(
 p_school_name text,p_slug text,p_admin_full_name text,
 p_email text default null,p_phone text default null,p_address text default null
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
 v_user_id uuid:=auth.uid(); v_school_id uuid; v_owner_role_id uuid;
 v_membership_id uuid; v_admin_role_id uuid; v_staff_role_id uuid;
 v_school_name text:=btrim(coalesce(p_school_name,''));
 v_slug text:=lower(btrim(coalesce(p_slug,'')));
 v_admin_name text:=btrim(coalesce(p_admin_full_name,''));
begin
 if v_user_id is null then raise exception 'Authentication required'; end if;
 if v_school_name='' or length(v_school_name)>150 then raise exception 'School name is required and must be at most 150 characters'; end if;
 if v_admin_name='' or length(v_admin_name)>120 then raise exception 'Admin full name is required and must be at most 120 characters'; end if;
 if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(v_slug)>80 then raise exception 'Invalid school URL slug'; end if;
 insert into core.schools(name,slug,email,phone,address,status)
 values(v_school_name,v_slug,nullif(lower(btrim(coalesce(p_email,''))),''),
 nullif(btrim(coalesce(p_phone,'')),''),nullif(btrim(coalesce(p_address,'')),''),'trial')
 returning id into v_school_id;
 insert into core.school_settings(school_id,timezone,currency,settings) values(v_school_id,'Asia/Dhaka','BDT','{}'::jsonb);
 insert into identity.school_memberships(school_id,user_id,status) values(v_school_id,v_user_id,'active') returning id into v_membership_id;
 insert into identity.roles(school_id,name,description,is_system)
 values(v_school_id,'Owner','Primary school owner and administrator',true) returning id into v_owner_role_id;
 insert into identity.roles(school_id,name,description,is_system)
 values(v_school_id,'Admin','School administrator',true) returning id into v_admin_role_id;
 insert into identity.roles(school_id,name,description,is_system)
 values(v_school_id,'Staff','School staff member',true) returning id into v_staff_role_id;
 insert into identity.role_permissions(role_id,permission_id)
 select v_admin_role_id,p.id from identity.permissions p
 where p.permission_key in ('staff.view','staff.create','staff.invite') on conflict do nothing;
 insert into identity.role_permissions(role_id,permission_id)
 select v_staff_role_id,p.id from identity.permissions p
 where p.permission_key='staff.view' on conflict do nothing;
 insert into identity.membership_roles(membership_id,school_id,role_id)
 values(v_membership_id,v_school_id,v_owner_role_id);
 insert into identity.profiles(id,full_name) values(v_user_id,v_admin_name)
 on conflict(id) do update set full_name=excluded.full_name;
 return v_school_id;
exception when unique_violation then raise exception 'This school URL is already in use. Please choose another one.';
end; $$;

revoke all on function public.get_my_school_permissions(uuid) from public,anon;
revoke all on function public.can_manage_school_members(uuid) from public,anon;
revoke all on function public.get_school_staff(uuid) from public,anon;
revoke all on function public.create_school_staff(uuid,text,text,text,text,date) from public,anon;
revoke all on function public.provision_invited_school_member(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.get_my_school_permissions(uuid) to authenticated;
grant execute on function public.can_manage_school_members(uuid) to authenticated;
grant execute on function public.get_school_staff(uuid) to authenticated;
grant execute on function public.create_school_staff(uuid,text,text,text,text,date) to authenticated;
grant execute on function public.provision_invited_school_member(uuid,uuid,text,text) to service_role;
