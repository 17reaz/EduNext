-- Seed module-level permissions and school role templates.
insert into identity.permissions(permission_key,description) values
('teaching-self-care.my_teaching_day.view','View personal teaching dashboard'),('teaching-self-care.my_profile.view','View own profile'),('teaching-self-care.attendance_leave.view','View attendance and leave'),('teaching-self-care.salary_payslips.view','View salary and payslips'),('teaching-self-care.inbox.view','View inbox'),('teaching-self-care.employee_directory.view','View employee directory'),
('admission.overview.view','View admission overview'),('admission.applicants.view','Manage applicants'),('admission.assessments.view','Manage assessments'),('admission.question_papers.view','Manage question papers'),('admission.collections.view','Manage admission collections'),('admission.settings.view','Manage admission settings'),
('students.records.view','View student records'),('students.prefects.view','Manage prefects'),('students.take_attendance.view','Take student attendance'),('students.diary.view','Manage student diary'),('students.applications.view','Manage student applications'),('students.enrollment.view','Manage enrollment'),('students.sibling_verification.view','Verify siblings'),('students.id_access_cards.view','Manage ID cards'),('students.profile_update_requests.view','Review profile updates'),('students.reports.view','View reports'),('students.data_checks.view','View data checks'),('students.settings.view','Manage settings'),
('discipline.overview.view','View discipline overview'),('discipline.incident_reports.view','Manage incident reports'),('discipline.weekly_bag_uniform_check.view','Manage weekly checks'),('discipline.parent_communications.view','View parent communications'),
('academic.overview.view','View academic overview'),('academic.routines.view','Manage routines'),('academic.substitutions.view','Manage substitutions'),('academic.teacher_assignments.view','Manage teacher assignments'),('academic.lesson_plans.view','Manage lesson plans'),('academic.teacher_studio.view','Access teacher studio'),('academic.syllabus.view','Manage syllabus'),('academic.curriculum_plan.view','Manage curriculum plans'),('academic.curriculum_frameworks.view','Manage curriculum frameworks'),('academic.book_list.view','Manage book lists'),('academic.session_migration.view','Manage session migration'),('academic.reports.view','View reports'),('academic.data_checks.view','View data checks'),('academic.settings.view','Manage settings'),
('exam.overview.view','View exam overview'),('exam.exam_management.view','Manage exams'),('exam.marks_evaluation.view','Manage marks'),('exam.junior_assessments.view','Manage junior assessments'),('exam.remarks_comments.view','Manage remarks'),('exam.reports.view','View reports'),('exam.exam_documents.view','Manage exam documents'),('exam.data_checks.view','View data checks'),('exam.settings.view','Manage settings'),
('alumni.applications.view','View alumni applications'),('alumni.records.view','View alumni records'),
('accounts.overview.view','View accounts overview'),('accounts.payment_collections.view','Manage collections'),('accounts.fee_concessions.view','Manage concessions'),('accounts.group_invoices.view','Manage group invoices'),('accounts.expenses_disbursements.view','Manage expenses'),('accounts.vouchers.view','Manage vouchers'),('accounts.reports.view','View reports'),('accounts.settings.view','Manage settings'),
('inventory.items_stock.view','Manage items and stock'),('inventory.purchases.view','Manage purchases'),('inventory.stock_operations.view','Manage stock operations'),('inventory.fixed_assets.view','Manage fixed assets'),('inventory.depreciation.view','Manage depreciation'),('inventory.reports.view','View reports'),('inventory.settings.view','Manage settings'),
('hr.employees.view','Manage employees'),('hr.attendance.view','Manage attendance'),('hr.applications.view','Review applications'),('hr.payroll.view','Manage payroll'),('hr.schedule_override.view','Manage schedule overrides'),('hr.profile_update_requests.view','Review profile updates'),('hr.data_checks.view','View data checks'),('hr.reports.view','View reports'),('hr.settings.view','Manage settings'),
('library.browse_books.view','Browse books'),('library.nctb.view','Access NCTB'),('library.circulation.view','Manage circulation'),('library.catalogue.view','Manage catalogue'),('library.patrons.view','Manage patrons'),('library.overdue.view','Manage overdue books'),('library.reports.view','View reports'),('library.settings.view','Manage settings'),
('transport.transport_requests.view','Manage transport requests'),('transport.passenger_assignments.view','Manage passenger assignments'),('transport.fuel.view','Manage fuel records'),('transport.maintenance.view','Manage maintenance'),('transport.reports.view','View reports'),('transport.settings.view','Manage settings'),
('material-distribution.distribution.view','Manage distribution'),('material-distribution.reports.view','View reports'),('material-distribution.settings.view','Manage settings'),
('admin-service.service_requests.view','Manage service requests'),('admin-service.collections.view','Manage collections'),('admin-service.settings.view','Manage settings'),
('resources.documents.view','Manage documents'),('resources.settings.view','Manage settings'),
('communications.new_message.view','Compose messages'),('communications.messages.view','View messages'),('communications.templates.view','Manage templates'),('communications.delivery_logs.view','View delivery logs'),('communications.newsletters.view','Manage newsletters'),('communications.settings.view','Manage settings'),
('acl-system.users.view','View users'),('acl-system.roles.view','View roles'),('acl-system.permission_catalog.view','View permission catalog'),('acl-system.audit_trail.view','View audit trail'),('acl-system.institutions.view','Manage institutions'),('acl-system.saas_subscription.view','Manage SaaS subscription'),('acl-system.print_template_catalog.view','Manage print templates'),('acl-system.payment_gateways.view','Manage payment gateways'),('acl-system.attendance_connections.view','Manage attendance connections'),('acl-system.critical_alerts.view','View alerts'),('acl-system.feature_announcements.view','Manage announcements'),('acl-system.bank_logs.view','View bank logs'),
('help-support.knowledge_base.view','View knowledge base'),('help-support.support_tickets.view','Manage support tickets')
on conflict(permission_key) do update set description=excluded.description;

insert into identity.permissions(permission_key,description)
select m.k||'.'||a.k||'.'||a.k,a.label||' access for '||m.label
from (values ('teaching-self-care','Teaching & Self-Care'),('admission','Admission'),('students','Students'),('discipline','Discipline'),('academic','Academic'),('exam','Exam'),('alumni','Alumni'),('accounts','Accounts'),('inventory','Inventory'),('hr','HR'),('library','Library'),('transport','Transport'),('material-distribution','Material Distribution'),('admin-service','Admin Service'),('resources','Resources'),('communications','Communications'),('acl-system','ACL & System'),('help-support','Help & Support')) m(k,label)
cross join (values ('create','Create'),('update','Update'),('delete','Delete'),('export','Export'),('manage','Manage')) a(k,label)
where true on conflict(permission_key) do update set description=excluded.description;

insert into identity.roles(school_id,name,description,is_system)
select s.id,v.name,v.description,true from core.schools s cross join (values
('Principal','School-wide academic and operational leadership'),('Teacher','Teaching and classroom workflows'),('Accountant','Fees and financial operations'),('HR Manager','Employee and payroll operations'),('Librarian','Library operations'),('Admission Officer','Applicant intake and admissions'),('Student','Student-facing access'),('Parent/Guardian','Guardian-facing access')
) v(name,description) where true on conflict(school_id,name) do nothing;

insert into identity.role_permissions(role_id,permission_id)
select r.id,p.id from identity.roles r cross join identity.permissions p
where (r.name='Owner')
or (r.name='Admin' and p.permission_key not in ('acl-system.saas_subscription.view','acl-system.institutions.view','acl-system.payment_gateways.view'))
or (r.name='Principal' and split_part(p.permission_key,'.',1) not in ('acl-system','teaching-self-care'))
or (r.name='Teacher' and (split_part(p.permission_key,'.',1) in ('academic','exam') or p.permission_key in ('teaching-self-care.my_teaching_day.view','teaching-self-care.my_profile.view','teaching-self-care.attendance_leave.view','teaching-self-care.inbox.view','students.records.view','students.take_attendance.view','students.diary.view','students.applications.view')))
or (r.name='Accountant' and split_part(p.permission_key,'.',1)='accounts')
or (r.name='HR Manager' and (split_part(p.permission_key,'.',1)='hr' or p.permission_key like 'teaching-self-care.%'))
or (r.name='Librarian' and split_part(p.permission_key,'.',1)='library')
or (r.name='Admission Officer' and split_part(p.permission_key,'.',1)='admission')
or (r.name='Student' and p.permission_key in ('teaching-self-care.my_teaching_day.view','teaching-self-care.my_profile.view','teaching-self-care.inbox.view','students.records.view','students.diary.view','exam.overview.view','exam.junior_assessments.view','library.browse_books.view'))
or (r.name='Parent/Guardian' and p.permission_key in ('students.records.view','students.diary.view','exam.overview.view','exam.junior_assessments.view'))
on conflict do nothing;

insert into identity.role_permissions(role_id,permission_id)
select r.id,p.id from identity.roles r cross join identity.permissions p where r.name='Owner' on conflict do nothing;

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
 if p_role_id is null then
  insert into identity.roles(school_id,name,description,is_system) values(p_school_id,v_name,nullif(btrim(coalesce(p_description,'')),''),false) returning id into v_id;
 else
  select r.id into v_id from identity.roles r where r.id=p_role_id and r.school_id=p_school_id for update;
  if v_id is null then raise exception 'Role not found in this school'; end if;
  if exists(select 1 from identity.roles r where r.id=v_id and r.is_system and r.name<>v_name) then raise exception 'System role names cannot be changed'; end if;
  update identity.roles set name=case when is_system then name else v_name end,description=nullif(btrim(coalesce(p_description,'')),'') where id=v_id and school_id=p_school_id;
 end if;
 delete from identity.role_permissions where role_id=v_id;
 insert into identity.role_permissions(role_id,permission_id) select v_id,p.id from identity.permissions p where p.permission_key=any(v_keys) on conflict do nothing;
 return v_id;
exception when unique_violation then raise exception 'A role with this name already exists in this school';
end; $$;
revoke all on function public.save_school_role(uuid,uuid,text,text,text[]) from public,anon;
grant execute on function public.save_school_role(uuid,uuid,text,text,text[]) to authenticated;