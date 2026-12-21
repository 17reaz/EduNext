-- EduNex RBAC and staff invitation foundation.
insert into identity.permissions(permission_key,description)
values ('staff.view','View school staff'),('staff.create','Create staff records'),('staff.invite','Invite staff to school')
on conflict(permission_key) do update set description=excluded.description;

insert into identity.roles(school_id,name,description,is_system)
select s.id,v.name,v.description,true from core.schools s
cross join (values ('Admin'::text,'School administrator'::text),('Staff'::text,'School staff member'::text)) v(name,description)
on conflict(school_id,name) do nothing;

insert into identity.role_permissions(role_id,permission_id)
select r.id,p.id from identity.roles r join identity.permissions p
on p.permission_key in ('staff.view','staff.create','staff.invite')
where r.name in ('Owner','Admin') on conflict do nothing;
insert into identity.role_permissions(role_id,permission_id)
select r.id,p.id from identity.roles r join identity.permissions p on p.permission_key='staff.view'
where r.name='Staff' on conflict do nothing;

create or replace function private.has_school_permission(p_school_id uuid,p_permission_key text)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(select 1 from identity.school_memberships sm
 join identity.membership_roles mr on mr.membership_id=sm.id and mr.school_id=sm.school_id
 join identity.role_permissions rp on rp.role_id=mr.role_id
 join identity.permissions p on p.id=rp.permission_id
 where sm.school_id=p_school_id and sm.user_id=(select auth.uid())
 and sm.status='active' and p.permission_key=p_permission_key);
$$;
revoke all on function private.has_school_permission(uuid,text) from public,anon,authenticated;

create or replace function public.get_my_school_permissions(p_school_id uuid)
returns table(permission_key text) language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.is_school_member(p_school_id) then raise exception 'You do not have access to this school'; end if;
 return query select distinct p.permission_key from identity.school_memberships sm
 join identity.membership_roles mr on mr.membership_id=sm.id and mr.school_id=sm.school_id
 join identity.role_permissions rp on rp.role_id=mr.role_id
 join identity.permissions p on p.id=rp.permission_id
 where sm.school_id=p_school_id and sm.user_id=(select auth.uid()) and sm.status='active';
end; $$;

create or replace function public.can_manage_school_members(p_school_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select private.has_school_permission(p_school_id,'staff.invite'); $$;

create or replace function public.provision_invited_school_member(p_school_id uuid,p_user_id uuid,p_full_name text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_membership_id uuid; v_staff_role_id uuid;
begin
 if auth.role()<>'service_role' then raise exception 'Service role required'; end if;
 if p_school_id is null or p_user_id is null or nullif(trim(p_full_name),'') is null then
  raise exception 'School, user and full name are required';
 end if;
 insert into identity.profiles(id,full_name) values(p_user_id,trim(p_full_name))
 on conflict(id) do update set full_name=excluded.full_name;
 insert into identity.school_memberships(school_id,user_id,status)
 values(p_school_id,p_user_id,'active') returning id into v_membership_id;
 select id into v_staff_role_id from identity.roles where school_id=p_school_id and name='Staff' limit 1;
 if v_staff_role_id is null then raise exception 'Staff role is not configured for this school'; end if;
 insert into identity.membership_roles(school_id,membership_id,role_id)
 values(p_school_id,v_membership_id,v_staff_role_id);
 return v_membership_id;
exception when unique_violation then raise exception 'This user is already a member of this school';
end; $$;

revoke all on function public.get_my_school_permissions(uuid) from public,anon;
revoke all on function public.can_manage_school_members(uuid) from public,anon;
revoke all on function public.provision_invited_school_member(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.get_my_school_permissions(uuid) to authenticated;
grant execute on function public.can_manage_school_members(uuid) to authenticated;
grant execute on function public.provision_invited_school_member(uuid,uuid,text) to service_role;
