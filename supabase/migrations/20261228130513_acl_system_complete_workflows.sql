-- ACL & System: dedicated tenant-scoped configuration tables and authorization.
create table if not exists operations.print_templates (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 template_type text not null check(template_type in ('receipt','invoice','admit-card','certificate','id-card','letter')),
 template_code text not null check(length(btrim(template_code)) between 2 and 80), template_content text not null default '',
 status text not null default 'draft' check(status in ('draft','published','archived')),
 created_by uuid references auth.users(id) on delete set null default auth.uid(),
 updated_by uuid references auth.users(id) on delete set null default auth.uid(),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(school_id,template_code)
);
create table if not exists operations.payment_gateway_configs (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 provider text not null check(provider in ('manual','sslcommerz','bkash','nagad','stripe','other')),
 merchant_reference text, mode text not null default 'sandbox' check(mode in ('sandbox','live')),
 status text not null default 'disabled' check(status in ('disabled','pending_credentials','testing','active')),
 credential_reference text, notes text,
 created_by uuid references auth.users(id) on delete set null default auth.uid(),
 updated_by uuid references auth.users(id) on delete set null default auth.uid(),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists operations.attendance_connections (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 device_type text not null check(device_type in ('biometric','rfid','mobile','api','other')),
 device_name text not null check(length(btrim(device_name)) between 2 and 120), location text, integration_reference text,
 status text not null default 'inactive' check(status in ('active','inactive','error')), last_sync_at timestamptz, notes text,
 created_by uuid references auth.users(id) on delete set null default auth.uid(),
 updated_by uuid references auth.users(id) on delete set null default auth.uid(),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists operations.critical_alerts (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 severity text not null check(severity in ('low','medium','high','critical')),
 source text not null check(length(btrim(source)) between 2 and 120),
 details text not null check(length(btrim(details)) between 2 and 4000),
 status text not null default 'open' check(status in ('open','acknowledged','resolved')), resolution_note text,
 acknowledged_by uuid references auth.users(id) on delete set null, acknowledged_at timestamptz,
 resolved_by uuid references auth.users(id) on delete set null, resolved_at timestamptz,
 created_by uuid references auth.users(id) on delete set null default auth.uid(),
 updated_by uuid references auth.users(id) on delete set null default auth.uid(),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(status <> 'resolved' or resolved_at is not null)
);
create table if not exists operations.feature_announcements (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 audience text not null default 'all' check(audience in ('all','staff','students','parents','teachers')),
 publish_date date not null, expiry_date date, content text not null check(length(btrim(content)) between 2 and 4000),
 status text not null default 'draft' check(status in ('draft','published','archived')),
 created_by uuid references auth.users(id) on delete set null default auth.uid(),
 updated_by uuid references auth.users(id) on delete set null default auth.uid(),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(expiry_date is null or expiry_date >= publish_date)
);
create index if not exists print_templates_school_status_idx on operations.print_templates(school_id,status,template_type);
create index if not exists payment_gateway_configs_school_idx on operations.payment_gateway_configs(school_id,provider);
create index if not exists attendance_connections_school_status_idx on operations.attendance_connections(school_id,status);
create index if not exists critical_alerts_school_status_idx on operations.critical_alerts(school_id,status,severity,created_at desc);
create index if not exists feature_announcements_school_dates_idx on operations.feature_announcements(school_id,status,publish_date,expiry_date);
alter table operations.print_templates enable row level security;
alter table operations.payment_gateway_configs enable row level security;
alter table operations.attendance_connections enable row level security;
alter table operations.critical_alerts enable row level security;
alter table operations.feature_announcements enable row level security;
grant usage on schema operations to authenticated;
grant select,insert,update,delete on operations.print_templates to authenticated;
grant select,insert,update,delete on operations.payment_gateway_configs to authenticated;
grant select,insert,update,delete on operations.attendance_connections to authenticated;
grant select,insert,update,delete on operations.critical_alerts to authenticated;
grant select,insert,update,delete on operations.feature_announcements to authenticated;

drop policy if exists acl_print_templates_select on operations.print_templates;
create policy acl_print_templates_select on operations.print_templates for select to authenticated using(private.has_school_permission(school_id,'acl-system.print_template_catalog.view'));
drop policy if exists acl_print_templates_insert on operations.print_templates;
create policy acl_print_templates_insert on operations.print_templates for insert to authenticated with check(private.has_school_permission(school_id,'acl-system.print_template_catalog.create'));
drop policy if exists acl_print_templates_update on operations.print_templates;
create policy acl_print_templates_update on operations.print_templates for update to authenticated using(private.has_school_permission(school_id,'acl-system.print_template_catalog.update')) with check(private.has_school_permission(school_id,'acl-system.print_template_catalog.update'));
drop policy if exists acl_print_templates_delete on operations.print_templates;
create policy acl_print_templates_delete on operations.print_templates for delete to authenticated using(private.has_school_permission(school_id,'acl-system.print_template_catalog.delete'));

drop policy if exists acl_payment_gateways_select on operations.payment_gateway_configs;
create policy acl_payment_gateways_select on operations.payment_gateway_configs for select to authenticated using(private.has_school_permission(school_id,'acl-system.payment_gateways.view'));
drop policy if exists acl_payment_gateways_insert on operations.payment_gateway_configs;
create policy acl_payment_gateways_insert on operations.payment_gateway_configs for insert to authenticated with check(private.has_school_permission(school_id,'acl-system.payment_gateways.create'));
drop policy if exists acl_payment_gateways_update on operations.payment_gateway_configs;
create policy acl_payment_gateways_update on operations.payment_gateway_configs for update to authenticated using(private.has_school_permission(school_id,'acl-system.payment_gateways.update')) with check(private.has_school_permission(school_id,'acl-system.payment_gateways.update'));
drop policy if exists acl_payment_gateways_delete on operations.payment_gateway_configs;
create policy acl_payment_gateways_delete on operations.payment_gateway_configs for delete to authenticated using(private.has_school_permission(school_id,'acl-system.payment_gateways.delete'));

drop policy if exists acl_attendance_connections_select on operations.attendance_connections;
create policy acl_attendance_connections_select on operations.attendance_connections for select to authenticated using(private.has_school_permission(school_id,'acl-system.attendance_connections.view'));
drop policy if exists acl_attendance_connections_insert on operations.attendance_connections;
create policy acl_attendance_connections_insert on operations.attendance_connections for insert to authenticated with check(private.has_school_permission(school_id,'acl-system.attendance_connections.create'));
drop policy if exists acl_attendance_connections_update on operations.attendance_connections;
create policy acl_attendance_connections_update on operations.attendance_connections for update to authenticated using(private.has_school_permission(school_id,'acl-system.attendance_connections.update')) with check(private.has_school_permission(school_id,'acl-system.attendance_connections.update'));
drop policy if exists acl_attendance_connections_delete on operations.attendance_connections;
create policy acl_attendance_connections_delete on operations.attendance_connections for delete to authenticated using(private.has_school_permission(school_id,'acl-system.attendance_connections.delete'));

drop policy if exists acl_critical_alerts_select on operations.critical_alerts;
create policy acl_critical_alerts_select on operations.critical_alerts for select to authenticated using(private.has_school_permission(school_id,'acl-system.critical_alerts.view'));
drop policy if exists acl_critical_alerts_insert on operations.critical_alerts;
create policy acl_critical_alerts_insert on operations.critical_alerts for insert to authenticated with check(private.has_school_permission(school_id,'acl-system.critical_alerts.create'));
drop policy if exists acl_critical_alerts_update on operations.critical_alerts;
create policy acl_critical_alerts_update on operations.critical_alerts for update to authenticated using(private.has_school_permission(school_id,'acl-system.critical_alerts.update')) with check(private.has_school_permission(school_id,'acl-system.critical_alerts.update'));
drop policy if exists acl_critical_alerts_delete on operations.critical_alerts;
create policy acl_critical_alerts_delete on operations.critical_alerts for delete to authenticated using(private.has_school_permission(school_id,'acl-system.critical_alerts.delete'));

drop policy if exists acl_feature_announcements_select on operations.feature_announcements;
create policy acl_feature_announcements_select on operations.feature_announcements for select to authenticated using(private.has_school_permission(school_id,'acl-system.feature_announcements.view'));
drop policy if exists acl_feature_announcements_insert on operations.feature_announcements;
create policy acl_feature_announcements_insert on operations.feature_announcements for insert to authenticated with check(private.has_school_permission(school_id,'acl-system.feature_announcements.create'));
drop policy if exists acl_feature_announcements_update on operations.feature_announcements;
create policy acl_feature_announcements_update on operations.feature_announcements for update to authenticated using(private.has_school_permission(school_id,'acl-system.feature_announcements.update')) with check(private.has_school_permission(school_id,'acl-system.feature_announcements.update'));
drop policy if exists acl_feature_announcements_delete on operations.feature_announcements;
create policy acl_feature_announcements_delete on operations.feature_announcements for delete to authenticated using(private.has_school_permission(school_id,'acl-system.feature_announcements.delete'));

create or replace function private.guard_acl_school_scope()
returns trigger language plpgsql set search_path=''
as $$
begin
 if new.school_id is distinct from old.school_id then raise exception 'School scope cannot be changed'; end if;
 new.updated_at:=now(); new.updated_by:=auth.uid(); return new;
end;
$$;
revoke all on function private.guard_acl_school_scope() from public,anon,authenticated;
drop trigger if exists print_templates_scope_guard on operations.print_templates;
create trigger print_templates_scope_guard before update on operations.print_templates for each row execute function private.guard_acl_school_scope();
drop trigger if exists payment_gateways_scope_guard on operations.payment_gateway_configs;
create trigger payment_gateways_scope_guard before update on operations.payment_gateway_configs for each row execute function private.guard_acl_school_scope();
drop trigger if exists attendance_connections_scope_guard on operations.attendance_connections;
create trigger attendance_connections_scope_guard before update on operations.attendance_connections for each row execute function private.guard_acl_school_scope();
drop trigger if exists critical_alerts_scope_guard on operations.critical_alerts;
create trigger critical_alerts_scope_guard before update on operations.critical_alerts for each row execute function private.guard_acl_school_scope();
drop trigger if exists feature_announcements_scope_guard on operations.feature_announcements;
create trigger feature_announcements_scope_guard before update on operations.feature_announcements for each row execute function private.guard_acl_school_scope();

insert into identity.role_permissions(role_id,permission_id)
select r.id,p.id from identity.roles r cross join identity.permissions p
where r.school_id is not null and r.name='Owner'
on conflict do nothing;

create or replace function private.guard_role_permission_grant()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_school_id uuid; v_permission_key text;
begin
 if auth.uid() is null then return new; end if;
 select r.school_id,p.permission_key into v_school_id,v_permission_key
 from identity.roles r cross join identity.permissions p
 where r.id=new.role_id and p.id=new.permission_id;
 if v_school_id is null or not private.has_school_permission(v_school_id,v_permission_key) then
   raise exception 'You cannot grant a permission you do not hold';
 end if;
 return new;
end;
$$;
revoke all on function private.guard_role_permission_grant() from public,anon,authenticated;
drop trigger if exists guard_role_permission_grant on identity.role_permissions;
create trigger guard_role_permission_grant before insert on identity.role_permissions for each row execute function private.guard_role_permission_grant();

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
 select sm.id,s.employee_code,s.full_name,u.email,s.designation,sm.status,
   coalesce(array_agg(distinct r.id) filter(where r.id is not null),array[]::uuid[]),
   coalesce(array_agg(distinct r.name order by r.name) filter(where r.name is not null),array[]::text[])
 from identity.school_memberships sm
 join people.staff s on s.school_id=sm.school_id and s.user_id=sm.user_id
 left join auth.users u on u.id=sm.user_id
 left join identity.membership_roles mr on mr.membership_id=sm.id and mr.school_id=sm.school_id
 left join identity.roles r on r.id=mr.role_id and r.school_id=sm.school_id
 where sm.school_id=p_school_id group by sm.id,s.id,u.email order by s.full_name;
end;
$$;
revoke all on function public.get_school_access_members(uuid) from public,anon;
grant execute on function public.get_school_access_members(uuid) to authenticated;

create or replace function public.set_school_member_roles(p_school_id uuid,p_membership_id uuid,p_role_ids uuid[])
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_target_user uuid; v_current_owner boolean; v_selected_owner boolean; v_owner_count integer;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'roles.assign') then raise exception 'You do not have permission to assign school roles'; end if;
 if p_role_ids is null or cardinality(p_role_ids)<1 or cardinality(p_role_ids)>10 then raise exception 'Select between one and ten roles'; end if;
 if cardinality(p_role_ids)<>(select count(distinct x) from unnest(p_role_ids) x) then raise exception 'Duplicate role selections are not allowed'; end if;
 select sm.user_id into v_target_user from identity.school_memberships sm where sm.id=p_membership_id and sm.school_id=p_school_id and sm.status='active' for update;
 if v_target_user is null then raise exception 'Active school member not found'; end if;
 if exists(select 1 from unnest(p_role_ids) x where not exists(select 1 from identity.roles r where r.id=x and r.school_id=p_school_id)) then raise exception 'One or more selected roles do not belong to this school'; end if;
 if exists(select 1 from identity.role_permissions rp join identity.permissions p on p.id=rp.permission_id where rp.role_id=any(p_role_ids) and not private.has_school_permission(p_school_id,p.permission_key)) then raise exception 'You may only assign roles whose permissions you already hold'; end if;
 select exists(select 1 from identity.membership_roles mr join identity.roles r on r.id=mr.role_id join identity.school_memberships sm on sm.id=mr.membership_id where sm.school_id=p_school_id and sm.user_id=auth.uid() and sm.status='active' and r.name='Owner') into v_current_owner;
 select exists(select 1 from identity.roles r where r.id=any(p_role_ids) and r.school_id=p_school_id and r.name='Owner') into v_selected_owner;
 if v_selected_owner and not v_current_owner then raise exception 'Only an existing school Owner can assign the Owner role'; end if;
 if v_target_user=auth.uid() and v_current_owner and not v_selected_owner then
   select count(*) into v_owner_count from identity.school_memberships sm join identity.membership_roles mr on mr.membership_id=sm.id and mr.school_id=sm.school_id join identity.roles r on r.id=mr.role_id and r.school_id=mr.school_id and r.name='Owner' where sm.school_id=p_school_id and sm.status='active';
   if v_owner_count<=1 then raise exception 'The last school Owner cannot remove their own Owner role'; end if;
 end if;
 delete from identity.membership_roles where membership_id=p_membership_id and school_id=p_school_id;
 insert into identity.membership_roles(school_id,membership_id,role_id) select p_school_id,p_membership_id,x from unnest(p_role_ids) x;
 insert into platform.audit_logs(school_id,actor_id,action,entity_type,entity_id,metadata,created_at) values(p_school_id,auth.uid(),'roles.assigned','identity.membership_roles',p_membership_id,jsonb_build_object('role_count',cardinality(p_role_ids),'role_ids',to_jsonb(p_role_ids)),now());
 return true;
end;
$$;
revoke all on function public.set_school_member_roles(uuid,uuid,uuid[]) from public,anon;
grant execute on function public.set_school_member_roles(uuid,uuid,uuid[]) to authenticated;

create or replace function public.get_school_institution(p_school_id uuid)
returns table(id uuid,name text,slug text,email text,phone text,address text,logo_url text,status text,created_at timestamptz,updated_at timestamptz)
language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'acl-system.institutions.view') and not private.has_school_permission(p_school_id,'acl-system.institutions.update') then raise exception 'You do not have permission to view institution settings'; end if;
 return query select s.id,s.name,s.slug,s.email,s.phone,s.address,s.logo_url,s.status,s.created_at,s.updated_at from core.schools s where s.id=p_school_id;
end;
$$;
create or replace function public.update_school_institution(p_school_id uuid,p_name text,p_email text,p_phone text,p_address text,p_logo_url text)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'acl-system.institutions.update') then raise exception 'You do not have permission to update institution settings'; end if;
 if nullif(btrim(p_name),'') is null or length(btrim(p_name))>160 then raise exception 'Institution name is required and must be at most 160 characters'; end if;
 if p_email is not null and length(btrim(p_email))>254 then raise exception 'Email is too long'; end if;
 if p_phone is not null and length(btrim(p_phone))>40 then raise exception 'Phone is too long'; end if;
 if p_address is not null and length(btrim(p_address))>500 then raise exception 'Address is too long'; end if;
 if p_logo_url is not null and p_logo_url !~* '^https?://' then raise exception 'Logo URL must use HTTP or HTTPS'; end if;
 update core.schools set name=btrim(p_name),email=nullif(btrim(coalesce(p_email,'')),''),phone=nullif(btrim(coalesce(p_phone,'')),''),address=nullif(btrim(coalesce(p_address,'')),''),logo_url=nullif(btrim(coalesce(p_logo_url,'')),''),updated_at=now() where id=p_school_id;
 if not found then raise exception 'Institution not found'; end if;
 return true;
end;
$$;
revoke all on function public.get_school_institution(uuid) from public,anon;
revoke all on function public.update_school_institution(uuid,text,text,text,text,text) from public,anon;
grant execute on function public.get_school_institution(uuid) to authenticated;
grant execute on function public.update_school_institution(uuid,text,text,text,text,text) to authenticated;

create or replace function public.get_school_permission_catalog(p_school_id uuid)
returns table(permission_key text,description text,permission_group text)
language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'roles.view') and not private.has_school_permission(p_school_id,'roles.manage') and not private.has_school_permission(p_school_id,'acl-system.permission_catalog.view') then raise exception 'You do not have permission to view the permission catalog'; end if;
 return query select p.permission_key,p.description,split_part(p.permission_key,'.',1) from identity.permissions p order by split_part(p.permission_key,'.',1),p.permission_key;
end;
$$;
revoke all on function public.get_school_permission_catalog(uuid) from public,anon;
grant execute on function public.get_school_permission_catalog(uuid) to authenticated;

create or replace function public.get_school_role_configuration(p_school_id uuid)
returns table(role_id uuid,role_name text,description text,is_system boolean,permission_keys text[])
language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'roles.view') and not private.has_school_permission(p_school_id,'roles.manage') and not private.has_school_permission(p_school_id,'acl-system.roles.view') then raise exception 'You do not have permission to view school roles'; end if;
 return query select r.id,r.name,r.description,r.is_system,coalesce(array_agg(p.permission_key order by p.permission_key) filter(where p.permission_key is not null),array[]::text[])
 from identity.roles r left join identity.role_permissions rp on rp.role_id=r.id left join identity.permissions p on p.id=rp.permission_id where r.school_id=p_school_id group by r.id order by r.is_system desc,r.name;
end;
$$;
revoke all on function public.get_school_role_configuration(uuid) from public,anon;
grant execute on function public.get_school_role_configuration(uuid) to authenticated;

create or replace function public.get_school_invitations(p_school_id uuid)
returns table(id uuid,email text,full_name text,employee_code text,role_name text,status text,expires_at timestamptz,created_at timestamptz)
language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'staff.invite') and not private.has_school_permission(p_school_id,'acl-system.users.view') then raise exception 'You do not have permission to view school invitations'; end if;
 return query select i.id,i.email,i.full_name,i.employee_code,r.name,case when i.status='pending' and i.expires_at<=now() then 'expired' else i.status end,i.expires_at,i.created_at
 from identity.school_invitations i join identity.roles r on r.id=i.role_id where i.school_id=p_school_id order by i.created_at desc;
end;
$$;
revoke all on function public.get_school_invitations(uuid) from public,anon;
grant execute on function public.get_school_invitations(uuid) to authenticated;

drop policy if exists tenant_member_select on platform.audit_logs;
drop policy if exists acl_audit_log_select on platform.audit_logs;
create policy acl_audit_log_select on platform.audit_logs for select to authenticated using(school_id is not null and private.has_school_permission(school_id,'acl-system.audit_trail.view'));

drop policy if exists acl_bank_logs_select on finance.bank_statement_lines;
create policy acl_bank_logs_select on finance.bank_statement_lines for select to authenticated using(private.has_school_permission(school_id,'acl-system.bank_logs.view'));
drop policy if exists acl_bank_logs_insert on finance.bank_statement_lines;
create policy acl_bank_logs_insert on finance.bank_statement_lines for insert to authenticated with check(private.has_school_permission(school_id,'acl-system.bank_logs.create'));
drop policy if exists acl_bank_logs_update on finance.bank_statement_lines;
create policy acl_bank_logs_update on finance.bank_statement_lines for update to authenticated using(private.has_school_permission(school_id,'acl-system.bank_logs.update')) with check(private.has_school_permission(school_id,'acl-system.bank_logs.update'));
drop policy if exists acl_bank_logs_delete on finance.bank_statement_lines;
create policy acl_bank_logs_delete on finance.bank_statement_lines for delete to authenticated using(private.has_school_permission(school_id,'acl-system.bank_logs.delete'));

create or replace function private.capture_acl_audit()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_old jsonb; v_new jsonb; v_record jsonb; v_school_id uuid; v_entity_id uuid;
begin
 if tg_op='DELETE' then v_old:=to_jsonb(old); v_record:=v_old; else v_new:=to_jsonb(new); v_record:=v_new; end if;
 v_school_id:=nullif(v_record->>'school_id','')::uuid;
 if v_school_id is null and tg_table_name='schools' then v_school_id:=nullif(v_record->>'id','')::uuid; end if;
 if v_school_id is null then if tg_op='DELETE' then return old; else return new; end if; end if;
 v_entity_id:=coalesce(nullif(v_record->>'id','')::uuid,nullif(v_record->>'role_id','')::uuid,nullif(v_record->>'membership_id','')::uuid);
 insert into platform.audit_logs(school_id,actor_id,action,entity_type,entity_id,metadata,created_at)
 values(v_school_id,auth.uid(),lower(tg_op),tg_table_schema||'.'||tg_table_name,v_entity_id,jsonb_build_object('old',v_old,'new',v_new),now());
 if tg_op='DELETE' then return old; else return new; end if;
end;
$$;
revoke all on function private.capture_acl_audit() from public,anon,authenticated;
drop trigger if exists audit_acl_roles on identity.roles;
create trigger audit_acl_roles after insert or update or delete on identity.roles for each row execute function private.capture_acl_audit();
drop trigger if exists audit_acl_membership_roles on identity.membership_roles;
create trigger audit_acl_membership_roles after insert or update or delete on identity.membership_roles for each row execute function private.capture_acl_audit();
drop trigger if exists audit_acl_invitations on identity.school_invitations;
create trigger audit_acl_invitations after insert or update or delete on identity.school_invitations for each row execute function private.capture_acl_audit();
drop trigger if exists audit_acl_print_templates on operations.print_templates;
create trigger audit_acl_print_templates after insert or update or delete on operations.print_templates for each row execute function private.capture_acl_audit();
drop trigger if exists audit_acl_payment_gateways on operations.payment_gateway_configs;
create trigger audit_acl_payment_gateways after insert or update or delete on operations.payment_gateway_configs for each row execute function private.capture_acl_audit();
drop trigger if exists audit_acl_attendance_connections on operations.attendance_connections;
create trigger audit_acl_attendance_connections after insert or update or delete on operations.attendance_connections for each row execute function private.capture_acl_audit();
drop trigger if exists audit_acl_critical_alerts on operations.critical_alerts;
create trigger audit_acl_critical_alerts after insert or update or delete on operations.critical_alerts for each row execute function private.capture_acl_audit();
drop trigger if exists audit_acl_feature_announcements on operations.feature_announcements;
create trigger audit_acl_feature_announcements after insert or update or delete on operations.feature_announcements for each row execute function private.capture_acl_audit();
drop trigger if exists audit_acl_bank_logs on finance.bank_statement_lines;
create trigger audit_acl_bank_logs after insert or update or delete on finance.bank_statement_lines for each row execute function private.capture_acl_audit();
