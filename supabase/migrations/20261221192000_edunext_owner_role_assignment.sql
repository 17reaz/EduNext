-- Allow only school Owners to assign elevated Admin role when inviting members.
insert into identity.permissions(permission_key,description)
values('roles.assign','Assign school roles to invited members')
on conflict(permission_key) do update set description=excluded.description;

create or replace function public.can_assign_school_roles(p_school_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select private.has_school_permission(p_school_id,'roles.assign'); $$;

drop function if exists public.provision_invited_school_member(uuid,uuid,text,text);
create or replace function public.provision_invited_school_member(
 p_school_id uuid,p_user_id uuid,p_full_name text,p_employee_code text,p_role_name text
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_membership_id uuid; v_role_id uuid; v_role_name text:=coalesce(nullif(trim(p_role_name),''),'Staff');
begin
 if auth.role()<>'service_role' then raise exception 'Service role required'; end if;
 if p_school_id is null or p_user_id is null or nullif(trim(p_full_name),'') is null
    or nullif(trim(p_employee_code),'') is null then
  raise exception 'School, user, full name and employee ID are required';
 end if;
 if v_role_name not in ('Admin','Staff') then raise exception 'Unsupported school role'; end if;
 insert into identity.profiles(id,full_name) values(p_user_id,trim(p_full_name))
 on conflict(id) do update set full_name=excluded.full_name;
 insert into identity.school_memberships(school_id,user_id,status)
 values(p_school_id,p_user_id,'active') returning id into v_membership_id;
 select id into v_role_id from identity.roles
 where school_id=p_school_id and name=v_role_name limit 1;
 if v_role_id is null then raise exception 'Requested role is not configured for this school'; end if;
 insert into identity.membership_roles(school_id,membership_id,role_id)
 values(p_school_id,v_membership_id,v_role_id);
 insert into people.staff(school_id,user_id,employee_code,full_name,status)
 values(p_school_id,p_user_id,trim(p_employee_code),trim(p_full_name),'active');
 return v_membership_id;
exception when unique_violation then
 raise exception 'This user or employee ID is already registered in this school';
end; $$;

revoke all on function public.can_assign_school_roles(uuid) from public,anon;
revoke all on function public.provision_invited_school_member(uuid,uuid,text,text,text)
from public,anon,authenticated;
grant execute on function public.can_assign_school_roles(uuid) to authenticated;
grant execute on function public.provision_invited_school_member(uuid,uuid,text,text,text) to service_role;
