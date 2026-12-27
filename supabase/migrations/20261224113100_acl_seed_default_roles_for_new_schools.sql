create or replace function private.seed_default_roles_after_school_insert()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 insert into identity.roles(school_id,name,description,is_system) values
 (new.id,'Principal','School-wide academic and operational leadership',true),
 (new.id,'Teacher','Teaching and classroom workflows',true),
 (new.id,'Accountant','Fees and financial operations',true),
 (new.id,'HR Manager','Employee and payroll operations',true),
 (new.id,'Librarian','Library operations',true),
 (new.id,'Admission Officer','Applicant intake and admissions',true),
 (new.id,'Student','Student-facing access',true),
 (new.id,'Parent/Guardian','Guardian-facing access',true)
 on conflict(school_id,name) do nothing;
 insert into identity.role_permissions(role_id,permission_id)
 select r.id,p.id from identity.roles r cross join identity.permissions p
 where r.school_id=new.id and (
 r.name='Owner'
 or (r.name='Admin' and p.permission_key not in ('acl-system.saas_subscription.view','acl-system.institutions.view','acl-system.payment_gateways.view'))
 or (r.name='Principal' and split_part(p.permission_key,'.',1) not in ('acl-system','teaching-self-care'))
 or (r.name='Teacher' and (split_part(p.permission_key,'.',1) in ('academic','exam') or p.permission_key in ('teaching-self-care.my_teaching_day.view','teaching-self-care.my_profile.view','teaching-self-care.attendance_leave.view','teaching-self-care.inbox.view','students.records.view','students.take_attendance.view','students.diary.view','students.applications.view')))
 or (r.name='Accountant' and split_part(p.permission_key,'.',1)='accounts')
 or (r.name='HR Manager' and (split_part(p.permission_key,'.',1)='hr' or p.permission_key like 'teaching-self-care.%'))
 or (r.name='Librarian' and split_part(p.permission_key,'.',1)='library')
 or (r.name='Admission Officer' and split_part(p.permission_key,'.',1)='admission')
 or (r.name='Student' and p.permission_key in ('teaching-self-care.my_teaching_day.view','teaching-self-care.my_profile.view','teaching-self-care.inbox.view','students.records.view','students.diary.view','exam.overview.view','exam.junior_assessments.view','library.browse_books.view'))
 or (r.name='Parent/Guardian' and p.permission_key in ('students.records.view','students.diary.view','exam.overview.view','exam.junior_assessments.view'))
 ) on conflict do nothing;
 return new;
end; $$;
revoke all on function private.seed_default_roles_after_school_insert() from public,anon,authenticated;
drop trigger if exists seed_default_roles_after_school_insert on core.schools;
create trigger seed_default_roles_after_school_insert after insert on core.schools for each row execute function private.seed_default_roles_after_school_insert();

create or replace function private.seed_owner_all_permissions()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.name='Owner' and new.school_id is not null then
  insert into identity.role_permissions(role_id,permission_id) select new.id,p.id from identity.permissions p on conflict do nothing;
 end if;
 return new;
end; $$;
revoke all on function private.seed_owner_all_permissions() from public,anon,authenticated;
drop trigger if exists seed_owner_all_permissions on identity.roles;
create trigger seed_owner_all_permissions after insert on identity.roles for each row execute function private.seed_owner_all_permissions();