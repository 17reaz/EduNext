-- Make role choices least-privilege and expose a school-scoped membership directory.
create or replace function public.get_invitable_school_roles(p_school_id uuid)
returns table(role_id uuid,role_name text,description text,is_system boolean)
language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'staff.invite') and not private.has_school_permission(p_school_id,'roles.assign') then
   raise exception 'You do not have permission to view assignable school roles';
 end if;
 return query select r.id,r.name,r.description,r.is_system from identity.roles r
 where r.school_id=p_school_id and lower(r.name)<>'owner'
 and not exists(
   select 1 from identity.role_permissions rp join identity.permissions p on p.id=rp.permission_id
   where rp.role_id=r.id and not private.has_school_permission(p_school_id,p.permission_key)
 )
 order by r.is_system desc,r.name;
end;
$$;
revoke all on function public.get_invitable_school_roles(uuid) from public,anon;
grant execute on function public.get_invitable_school_roles(uuid) to authenticated;

create or replace function public.get_school_access_members(p_school_id uuid)
returns table(membership_id uuid,employee_code text,full_name text,email text,designation text,membership_status text,role_ids uuid[],role_names text[])
language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'acl-system.users.view')
    and not private.has_school_permission(p_school_id,'staff.invite')
    and not private.has_school_permission(p_school_id,'roles.assign') then
   raise exception 'You do not have permission to view school users';
 end if;
 return query
 select sm.id,s.employee_code,coalesce(s.full_name,ip.full_name,u.email,'School member'),u.email,s.designation,sm.status,
   coalesce(array_agg(distinct r.id) filter(where r.id is not null),array[]::uuid[]),
   coalesce(array_agg(distinct r.name order by r.name) filter(where r.name is not null),array[]::text[])
 from identity.school_memberships sm
 left join people.staff s on s.school_id=sm.school_id and s.user_id=sm.user_id
 left join identity.profiles ip on ip.id=sm.user_id
 left join auth.users u on u.id=sm.user_id
 left join identity.membership_roles mr on mr.membership_id=sm.id and mr.school_id=sm.school_id
 left join identity.roles r on r.id=mr.role_id and r.school_id=sm.school_id
 where sm.school_id=p_school_id
 group by sm.id,s.id,ip.id,u.email
 order by coalesce(s.full_name,ip.full_name,u.email,'School member');
end;
$$;
revoke all on function public.get_school_access_members(uuid) from public,anon;
grant execute on function public.get_school_access_members(uuid) to authenticated;

create or replace function private.set_critical_alert_lifecycle()
returns trigger language plpgsql set search_path=''
as $$
begin
 if new.status='acknowledged' and old.status is distinct from 'acknowledged' then
   new.acknowledged_by:=auth.uid(); new.acknowledged_at:=now();
 end if;
 if new.status='resolved' and old.status is distinct from 'resolved' then
   new.resolved_by:=auth.uid(); new.resolved_at:=now();
 elsif new.status<>'resolved' then
   new.resolved_by:=null; new.resolved_at:=null;
 end if;
 return new;
end;
$$;
revoke all on function private.set_critical_alert_lifecycle() from public,anon,authenticated;
drop trigger if exists critical_alert_lifecycle on operations.critical_alerts;
create trigger critical_alert_lifecycle before update on operations.critical_alerts for each row execute function private.set_critical_alert_lifecycle();

drop trigger if exists audit_acl_schools on core.schools;
create trigger audit_acl_schools after update on core.schools for each row execute function private.capture_acl_audit();
