-- School-scoped invitations and configurable role assignment.
create table if not exists identity.school_invitations (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 email text not null, full_name text not null, employee_code text not null, role_id uuid not null references identity.roles(id),
 invited_user_id uuid references auth.users(id) on delete set null, invited_by uuid not null references auth.users(id),
 status text not null default 'pending' check(status in ('pending','accepted','expired','revoked')),
 expires_at timestamptz not null default(now()+interval '7 days'), accepted_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint school_invitations_email_format check(email=lower(btrim(email))),
 constraint school_invitations_name_not_empty check(length(btrim(full_name))>0)
);
create unique index if not exists school_invitations_one_pending_email on identity.school_invitations(school_id,lower(email)) where status='pending';
create index if not exists school_invitations_school_status_idx on identity.school_invitations(school_id,status,created_at desc);
alter table identity.school_invitations enable row level security;
revoke all on identity.school_invitations from anon,authenticated;
grant all on identity.school_invitations to service_role;

create or replace function public.get_invitable_school_roles(p_school_id uuid)
returns table(role_id uuid,role_name text,description text,is_system boolean) language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'staff.invite') then raise exception 'You do not have permission to invite school members'; end if;
 return query select r.id,r.name,r.description,r.is_system from identity.roles r
 where r.school_id=p_school_id and lower(r.name)<>'owner'
 and (private.has_school_permission(p_school_id,'roles.assign') or not exists(select 1 from identity.role_permissions rp join identity.permissions p on p.id=rp.permission_id where rp.role_id=r.id and p.permission_key='roles.assign'))
 order by r.is_system desc,r.name;
end; $$;

create or replace function public.get_school_invitations(p_school_id uuid)
returns table(id uuid,email text,full_name text,employee_code text,role_name text,status text,expires_at timestamptz,created_at timestamptz)
language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'staff.invite') then raise exception 'You do not have permission to view school invitations'; end if;
 return query select i.id,i.email,i.full_name,i.employee_code,r.name,case when i.status='pending' and i.expires_at<=now() then 'expired' else i.status end,i.expires_at,i.created_at
 from identity.school_invitations i join identity.roles r on r.id=i.role_id where i.school_id=p_school_id order by i.created_at desc;
end; $$;

create or replace function public.provision_invited_school_member(p_school_id uuid,p_user_id uuid,p_full_name text,p_employee_code text,p_role_id uuid,p_invited_by uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_membership_id uuid; v_email text; v_role_name text;
begin
 if auth.role()<>'service_role' then raise exception 'Service role required'; end if;
 if p_school_id is null or p_user_id is null or p_invited_by is null or nullif(trim(p_full_name),'') is null or nullif(trim(p_employee_code),'') is null then raise exception 'Required invitation fields are missing'; end if;
 select lower(u.email),r.name into v_email,v_role_name from auth.users u join identity.roles r on r.id=p_role_id and r.school_id=p_school_id where u.id=p_user_id and lower(r.name)<>'owner';
 if v_email is null or v_role_name is null then raise exception 'Invalid invited user or school role'; end if;
 if exists(select 1 from identity.role_permissions rp join identity.permissions p on p.id=rp.permission_id where rp.role_id=p_role_id and p.permission_key='roles.assign')
 and not exists(select 1 from identity.school_memberships sm join identity.membership_roles mr on mr.membership_id=sm.id and mr.school_id=sm.school_id join identity.roles own_role on own_role.id=mr.role_id and own_role.school_id=mr.school_id where sm.school_id=p_school_id and sm.user_id=p_invited_by and sm.status='active' and own_role.name='Owner') then raise exception 'Only the school owner can assign elevated roles'; end if;
 insert into identity.profiles(id,full_name) values(p_user_id,trim(p_full_name)) on conflict(id) do update set full_name=excluded.full_name;
 insert into identity.school_memberships(school_id,user_id,status) values(p_school_id,p_user_id,'pending') returning id into v_membership_id;
 insert into identity.membership_roles(school_id,membership_id,role_id) values(p_school_id,v_membership_id,p_role_id);
 insert into people.staff(school_id,user_id,employee_code,full_name,status) values(p_school_id,p_user_id,trim(p_employee_code),trim(p_full_name),'pending');
 insert into identity.school_invitations(school_id,email,full_name,employee_code,role_id,invited_user_id,invited_by) values(p_school_id,v_email,trim(p_full_name),trim(p_employee_code),p_role_id,p_user_id,p_invited_by);
 return v_membership_id;
exception when unique_violation then raise exception 'This email or employee ID already has a membership or pending invitation in this school';
end; $$;

create or replace function public.revoke_school_invitation(p_invitation_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_school_id uuid; v_user_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select school_id,invited_user_id into v_school_id,v_user_id from identity.school_invitations where id=p_invitation_id and status='pending' and expires_at>now();
 if v_school_id is null then raise exception 'Pending invitation not found'; end if;
 if not private.has_school_permission(v_school_id,'staff.invite') then raise exception 'You do not have permission to revoke this invitation'; end if;
 update identity.school_invitations set status='revoked',updated_at=now() where id=p_invitation_id;
 update identity.school_memberships set status='suspended' where school_id=v_school_id and user_id=v_user_id and status='pending';
 update people.staff set status='suspended' where school_id=v_school_id and user_id=v_user_id and status='pending';
 return true;
end; $$;

create or replace function private.activate_school_invitations_for_user()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if old.email_confirmed_at is null and new.email_confirmed_at is not null then
  update identity.school_memberships set status='active',joined_at=coalesce(joined_at,now()) where user_id=new.id and status='pending';
  update people.staff set status='active' where user_id=new.id and status='pending';
  update identity.school_invitations set status='accepted',accepted_at=now(),updated_at=now() where invited_user_id=new.id and status='pending';
 end if;
 return new;
end; $$;
drop trigger if exists activate_school_invitations_after_email_confirmation on auth.users;
create trigger activate_school_invitations_after_email_confirmation after update of email_confirmed_at on auth.users for each row execute function private.activate_school_invitations_for_user();
revoke all on function public.get_invitable_school_roles(uuid) from public,anon;
revoke all on function public.get_school_invitations(uuid) from public,anon;
revoke all on function public.provision_invited_school_member(uuid,uuid,text,text,uuid,uuid) from public,anon,authenticated;
revoke all on function public.revoke_school_invitation(uuid) from public,anon;
revoke all on function private.activate_school_invitations_for_user() from public,anon,authenticated;
grant execute on function public.get_invitable_school_roles(uuid) to authenticated;
grant execute on function public.get_school_invitations(uuid) to authenticated;
grant execute on function public.provision_invited_school_member(uuid,uuid,text,text,uuid,uuid) to service_role;
grant execute on function public.revoke_school_invitation(uuid) to authenticated;