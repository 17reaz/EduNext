-- Enforce the same bounds in the legacy service-role invitation overload.
create or replace function public.provision_invited_school_member(
 p_school_id uuid,p_user_id uuid,p_full_name text,p_employee_code text,p_role_name text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_membership_id uuid; v_role_id uuid; v_role_name text:=coalesce(nullif(trim(p_role_name),''),'Staff'); v_email text;
begin
 if auth.role()<>'service_role' then raise exception 'Service role required'; end if;
 if p_school_id is null or p_user_id is null or nullif(trim(p_full_name),'') is null
  or length(trim(p_full_name))>120 or nullif(trim(p_employee_code),'') is null or length(trim(p_employee_code))>64 then
  raise exception 'School, user, full name (max 120) and employee ID (max 64) are required';
 end if;
 select lower(email) into v_email from auth.users where id=p_user_id;
 if v_email is null or length(v_email)>254 then raise exception 'Invalid invited user or email length'; end if;
 if v_role_name not in ('Admin','Staff') then raise exception 'Unsupported school role'; end if;
 insert into identity.profiles(id,full_name) values(p_user_id,trim(p_full_name))
 on conflict(id) do update set full_name=excluded.full_name;
 insert into identity.school_memberships(school_id,user_id,status)
 values(p_school_id,p_user_id,'active') returning id into v_membership_id;
 select id into v_role_id from identity.roles where school_id=p_school_id and name=v_role_name limit 1;
 if v_role_id is null then raise exception 'Requested role is not configured for this school'; end if;
 insert into identity.membership_roles(school_id,membership_id,role_id) values(p_school_id,v_membership_id,v_role_id);
 insert into people.staff(school_id,user_id,employee_code,full_name,status)
 values(p_school_id,p_user_id,trim(p_employee_code),trim(p_full_name),'active');
 return v_membership_id;
exception when unique_violation then
 raise exception 'This user or employee ID is already registered in this school';
end $$;
