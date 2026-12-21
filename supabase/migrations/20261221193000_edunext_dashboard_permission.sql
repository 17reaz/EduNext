-- Dashboard visibility is a separate permission; Staff accounts are redirected to their permitted staff workspace.
insert into identity.permissions(permission_key,description)
values('dashboard.view','View the school administration dashboard')
on conflict(permission_key) do update set description=excluded.description;

insert into identity.role_permissions(role_id,permission_id)
select r.id,p.id from identity.roles r
join identity.permissions p on p.permission_key='dashboard.view'
where r.name='Admin' on conflict do nothing;

create or replace function public.get_school_dashboard_stats(p_school_id uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_result jsonb; v_today date:=(now() at time zone 'Asia/Dhaka')::date;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'dashboard.view') then
  raise exception 'You do not have permission to view the school dashboard';
 end if;
 select jsonb_build_object(
  'students',(select count(*) from people.students s where s.school_id=p_school_id),
  'staff',(select count(*) from people.staff st where st.school_id=p_school_id),
  'classes',(select count(*) from academics.classes c where c.school_id=p_school_id),
  'sections',(select count(*) from academics.sections sec where sec.school_id=p_school_id),
  'attendance_today',(select count(*) from operations.attendance_records ar where ar.school_id=p_school_id and ar.attendance_date=v_today),
  'present_today',(select count(*) from operations.attendance_records ar where ar.school_id=p_school_id and ar.attendance_date=v_today and lower(ar.status)='present')
 ) into v_result;
 return v_result;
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
 where p.permission_key in ('dashboard.view','staff.view','staff.create','staff.invite') on conflict do nothing;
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

revoke all on function public.get_school_dashboard_stats(uuid) from public,anon;
grant execute on function public.get_school_dashboard_stats(uuid) to authenticated;
