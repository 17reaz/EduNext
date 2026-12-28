-- Transactional workflows, validation, and tenant permission mapping.
create unique index if not exists academic_sessions_one_active_per_school
  on academics.academic_sessions(school_id) where is_active is true;
alter table communications.email_logs add column if not exists idempotency_key text;
alter table communications.email_logs add column if not exists payload_hash text;
create unique index if not exists email_logs_school_idempotency_key
  on communications.email_logs(school_id,idempotency_key) where idempotency_key is not null;

CREATE OR REPLACE FUNCTION academics.activate_academic_session(p_school_id uuid, p_session_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or not private.has_school_table_permission(p_school_id,'academics','academic_sessions','update') then
  raise exception 'Not authorized to manage academic sessions';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(p_school_id::text,0));
 if not exists(select 1 from academics.academic_sessions where school_id=p_school_id and id=p_session_id) then raise exception 'Academic session not found'; end if;
 update academics.academic_sessions set is_active=false where school_id=p_school_id and is_active is true;
 update academics.academic_sessions set is_active=true where school_id=p_school_id and id=p_session_id;
end $function$


CREATE OR REPLACE FUNCTION assessment.save_exam_marks_batch(p_school_id uuid, p_exam_subject_id uuid, p_records jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_subject assessment.exam_subjects%rowtype; v_count integer; v_bad integer;
begin
 if auth.uid() is null
  or not private.has_school_table_permission(p_school_id,'assessment','marks','create')
  or not private.has_school_table_permission(p_school_id,'assessment','marks','update') then
  raise exception 'Not authorized to enter exam marks';
 end if;
 if p_records is null or jsonb_typeof(p_records)<>'array' or jsonb_array_length(p_records)=0 then raise exception 'Marks batch must contain at least one record'; end if;
 select es.* into v_subject from assessment.exam_subjects es join assessment.exams e on e.id=es.exam_id and e.school_id=es.school_id
 where es.school_id=p_school_id and es.id=p_exam_subject_id and e.status='draft' for update of e;
 if not found then raise exception 'Draft exam subject not found'; end if;
 if (select count(*) from jsonb_to_recordset(p_records) as x(student_id uuid,obtained_marks numeric))
 <> (select count(distinct student_id) from jsonb_to_recordset(p_records) as x(student_id uuid,obtained_marks numeric)) then raise exception 'Duplicate students are not allowed in a marks batch'; end if;
 select count(*) into v_bad from jsonb_to_recordset(p_records) as x(student_id uuid,obtained_marks numeric)
 where x.student_id is null or x.obtained_marks is null or x.obtained_marks<0 or x.obtained_marks>v_subject.total_marks
 or not exists(select 1 from assessment.exams e join people.student_enrollments se on se.school_id=e.school_id and se.session_id=e.session_id
  where e.school_id=p_school_id and e.id=v_subject.exam_id and se.student_id=x.student_id and se.enrollment_status='active'
  and (e.class_id is null or e.class_id=se.class_id) and (e.section_id is null or e.section_id=se.section_id));
 if v_bad>0 then raise exception 'Marks contain an invalid value or a student outside the active exam enrollment scope'; end if;
 insert into assessment.marks(school_id,exam_subject_id,student_id,obtained_marks)
 select p_school_id,p_exam_subject_id,x.student_id,x.obtained_marks from jsonb_to_recordset(p_records) as x(student_id uuid,obtained_marks numeric)
 on conflict(school_id,exam_subject_id,student_id) do update set obtained_marks=excluded.obtained_marks;
 get diagnostics v_count=row_count; return v_count;
end $function$


CREATE OR REPLACE FUNCTION finance.create_fee_invoice_with_item(p_school_id uuid, p_student_id uuid, p_invoice_number text, p_description text, p_subtotal numeric, p_discount numeric, p_due_date date DEFAULT NULL::date)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_invoice_id uuid; v_total numeric;
begin
 if auth.uid() is null
  or not private.has_school_table_permission(p_school_id,'finance','fee_invoices','create')
  or not private.has_school_table_permission(p_school_id,'finance','invoice_items','create') then
  raise exception 'Not authorized to create fee invoices';
 end if;
 if p_subtotal is null or p_discount is null or p_subtotal<0 or p_discount<0 or p_discount>p_subtotal then raise exception 'Discount must be non-negative and cannot exceed subtotal'; end if;
 if nullif(trim(p_description),'') is null or length(trim(p_description))>500 then raise exception 'Invoice description must contain 1 to 500 characters'; end if;
 if nullif(trim(p_invoice_number),'') is null or length(trim(p_invoice_number))>80 then raise exception 'Invoice number is invalid'; end if;
 if not exists(select 1 from people.students where school_id=p_school_id and id=p_student_id) then raise exception 'Student not found in this school'; end if;
 v_total:=p_subtotal-p_discount;
 insert into finance.fee_invoices(school_id,student_id,invoice_number,subtotal,discount,total_amount,due_date,status)
 values(p_school_id,p_student_id,trim(p_invoice_number),p_subtotal,p_discount,v_total,p_due_date,case when v_total=0 then 'paid' else 'unpaid' end)
 returning id into v_invoice_id;
 insert into finance.invoice_items(school_id,invoice_id,description,amount) values(p_school_id,v_invoice_id,trim(p_description),p_subtotal);
 return v_invoice_id;
end $function$


CREATE OR REPLACE FUNCTION finance.record_fee_payment_atomic(p_school_id uuid, p_student_id uuid, p_invoice_id uuid, p_amount numeric, p_method text, p_reference text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_invoice finance.fee_invoices%rowtype; v_paid numeric; v_payment_id uuid; v_balance numeric;
begin
 if auth.uid() is null
  or not private.has_school_table_permission(p_school_id,'finance','payments','create')
  or not private.has_school_table_permission(p_school_id,'finance','payment_allocations','create')
  or not private.has_school_table_permission(p_school_id,'finance','fee_invoices','update') then
  raise exception 'Not authorized to record fee payments';
 end if;
 if p_amount is null or p_amount<=0 or p_method is null or length(trim(p_method))=0 then raise exception 'A positive payment amount and payment method are required'; end if;
 select * into v_invoice from finance.fee_invoices where school_id=p_school_id and id=p_invoice_id and student_id=p_student_id for update;
 if not found then raise exception 'Invoice not found for this student'; end if;
 select coalesce(sum(pa.amount),0) into v_paid from finance.payment_allocations pa where pa.school_id=p_school_id and pa.invoice_id=p_invoice_id;
 v_balance:=v_invoice.total_amount-v_paid;
 if p_amount>v_balance then raise exception 'Payment exceeds the remaining invoice balance'; end if;
 insert into finance.payments(school_id,student_id,amount,payment_method,transaction_reference,status)
 values(p_school_id,p_student_id,p_amount,trim(p_method),nullif(trim(coalesce(p_reference,'')),''),'completed') returning id into v_payment_id;
 insert into finance.payment_allocations(school_id,payment_id,invoice_id,amount) values(p_school_id,v_payment_id,p_invoice_id,p_amount);
 update finance.fee_invoices set status=case when v_balance-p_amount<=0 then 'paid' else 'partial' end where school_id=p_school_id and id=p_invoice_id;
 return v_payment_id;
end $function$


CREATE OR REPLACE FUNCTION operations.save_attendance_batch(p_school_id uuid, p_session_id uuid, p_attendance_date date, p_records jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_count integer; v_bad integer;
begin
 if auth.uid() is null or not private.has_school_permission(p_school_id,'students.take_attendance.view') then
  raise exception 'Not authorized to take attendance';
 end if;
 if p_records is null or jsonb_typeof(p_records)<>'array' or jsonb_array_length(p_records)=0 then
  raise exception 'Attendance batch must contain at least one record';
 end if;
 if not exists(select 1 from academics.academic_sessions where school_id=p_school_id and id=p_session_id) then
  raise exception 'Academic session not found';
 end if;
 if (select count(*) from jsonb_to_recordset(p_records) as x(student_id uuid,status text))
    <> (select count(distinct student_id) from jsonb_to_recordset(p_records) as x(student_id uuid,status text)) then
  raise exception 'Duplicate students are not allowed in an attendance batch';
 end if;
 select count(*) into v_bad from jsonb_to_recordset(p_records) as x(student_id uuid,status text)
 where x.student_id is null or x.status not in ('present','absent','late','leave')
 or not exists(select 1 from people.student_enrollments se where se.school_id=p_school_id
   and se.student_id=x.student_id and se.session_id=p_session_id and se.enrollment_status='active');
 if v_bad>0 then raise exception 'Attendance contains an invalid status or a student without an active enrollment in this session'; end if;
 insert into operations.attendance_records(school_id,student_id,session_id,attendance_date,status)
 select p_school_id,x.student_id,p_session_id,p_attendance_date,x.status
 from jsonb_to_recordset(p_records) as x(student_id uuid,status text)
 on conflict(school_id,student_id,attendance_date)
 do update set session_id=excluded.session_id,status=excluded.status;
 get diagnostics v_count=row_count;
 return v_count;
end $function$


CREATE OR REPLACE FUNCTION private.has_school_table_permission(p_school_id uuid, p_schema_name text, p_table_name text, p_action text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_module text; v_action text; v_view_permission text; v_keys text[];
begin
 if auth.uid() is null or p_action not in ('view','create','update','delete') then return false; end if;
 v_action:=p_action;
 v_module:=case
  when p_schema_name='academics' then 'academic'
  when p_schema_name='assessment' then 'exam'
  when p_schema_name='finance' then 'accounts'
  when p_schema_name='admission' then 'admission'
  when p_schema_name='discipline' then 'discipline'
  when p_schema_name='library' then 'library'
  when p_schema_name='transport' then 'transport'
  when p_schema_name='inventory' then 'inventory'
  when p_schema_name='communications' then 'communications'
  when p_schema_name='resources' then 'resources'
  when p_schema_name='admin_service' then 'admin-service'
  when p_schema_name='alumni' then 'alumni'
  when p_schema_name='people' and p_table_name in ('staff','staff_profiles','staff_documents') then 'staff'
  when p_schema_name='people' then 'students'
  when p_schema_name='operations' and p_table_name like '%attendance%' then 'students'
  when p_schema_name='operations' and p_table_name like '%transport%' then 'transport'
  when p_schema_name='operations' and p_table_name like '%inventory%' then 'inventory'
  when p_schema_name='operations' and p_table_name like '%document%' then 'resources'
  when p_schema_name='operations' then 'admin-service'
  else null end;
 if v_module is null then return false; end if;
 if p_action='view' then
  v_view_permission:=case
   when v_module='students' and p_table_name like '%attendance%' then 'students.take_attendance.view'
   when v_module='students' then 'students.records.view'
   when v_module='staff' then 'staff.view'
   when v_module='academic' and p_table_name like '%routine%' then 'academic.routines.view'
   when v_module='academic' and p_table_name like '%substitution%' then 'academic.substitutions.view'
   when v_module='academic' and p_table_name like '%assignment%' then 'academic.teacher_assignments.view'
   when v_module='academic' and p_table_name like '%lesson%' then 'academic.lesson_plans.view'
   when v_module='academic' and p_table_name like '%syllabus%' then 'academic.syllabus.view'
   when v_module='academic' and p_table_name like '%curriculum_plan%' then 'academic.curriculum_plan.view'
   when v_module='academic' and p_table_name like '%curriculum_framework%' then 'academic.curriculum_frameworks.view'
   when v_module='academic' and p_table_name like '%book_list%' then 'academic.book_list.view'
   when v_module='academic' and p_table_name like '%migration%' then 'academic.session_migration.view'
   when v_module='academic' then 'academic.overview.view'
   when v_module='exam' then 'exam.exam_management.view'
   when v_module='accounts' then 'accounts.overview.view'
   when v_module='admission' and p_table_name='applicants' then 'admission.applicants.view'
   when v_module='admission' and p_table_name='assessments' then 'admission.assessments.view'
   when v_module='admission' and p_table_name='question_papers' then 'admission.question_papers.view'
   when v_module='admission' and p_table_name='collections' then 'admission.collections.view'
   when v_module='admission' then 'admission.settings.view'
   when v_module='discipline' then 'discipline.incident_reports.view'
   when v_module='library' and p_table_name like '%loan%' then 'library.circulation.view'
   when v_module='library' then 'library.catalogue.view'
   when v_module='transport' and p_table_name like '%route%' then 'transport.passenger_assignments.view'
   when v_module='transport' then 'transport.settings.view'
   when v_module='inventory' and p_table_name like '%movement%' then 'inventory.stock_operations.view'
   when v_module='inventory' then 'inventory.items_stock.view'
   when v_module='communications' then 'communications.messages.view'
   when v_module='resources' then 'resources.documents.view'
   when v_module='admin-service' then 'admin-service.service_requests.view'
   when v_module='alumni' then 'alumni.records.view'
   else null end;
  v_keys:=array[v_module||'.manage.manage',v_view_permission,v_module||'.overview.view',v_module||'.view'];
  if p_schema_name='academics' then v_keys:=v_keys||array['admission.applicants.view','admission.assessments.view','admission.question_papers.view','exam.exam_management.view'];
  elsif p_schema_name='people' and v_module='students' then v_keys:=v_keys||array['admission.applicants.view','admission.assessments.view','accounts.payment_collections.view','library.circulation.view','transport.passenger_assignments.view','discipline.incident_reports.view'];
  elsif p_schema_name='people' and v_module='staff' then v_keys:=v_keys||array['hr.employees.view','hr.attendance.view','academic.routines.view','academic.teacher_assignments.view','transport.settings.view']; end if;
 else
  v_keys:=array[v_module||'.manage.manage',v_module||'.'||v_action||'.'||v_action,v_module||'.'||v_action];
 end if;
 return exists(select 1 from unnest(v_keys) candidate(permission_key)
  where candidate.permission_key is not null and private.has_school_permission(p_school_id,candidate.permission_key));
end $function$


CREATE OR REPLACE FUNCTION public.provision_invited_school_member(p_school_id uuid, p_user_id uuid, p_full_name text, p_employee_code text, p_role_id uuid, p_invited_by uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_membership_id uuid; v_email text; v_role_name text; v_invitation_id uuid;
begin
 if auth.role()<>'service_role' then raise exception 'Service role required'; end if;
 if p_school_id is null or p_user_id is null or p_invited_by is null
  or nullif(trim(p_full_name),'') is null or length(trim(p_full_name))>120
  or nullif(trim(p_employee_code),'') is null or length(trim(p_employee_code))>64 then
  raise exception 'School, user, inviter, full name (max 120) and employee ID (max 64) are required';
 end if;
 select lower(u.email),r.name into v_email,v_role_name from auth.users u
 join identity.roles r on r.id=p_role_id and r.school_id=p_school_id
 where u.id=p_user_id and lower(r.name)<>'owner';
 if v_email is null or v_role_name is null then raise exception 'Invalid invited user or school role'; end if;
 if length(v_email)>254 then raise exception 'Invitation email exceeds 254 characters'; end if;
 if exists(select 1 from identity.roles r join identity.role_permissions rp on rp.role_id=r.id
  join identity.permissions p on p.id=rp.permission_id where r.id=p_role_id and p.permission_key='roles.assign')
 then
  if not exists(select 1 from identity.school_memberships sm
   join identity.membership_roles mr on mr.membership_id=sm.id and mr.school_id=sm.school_id
   join identity.roles own_role on own_role.id=mr.role_id and own_role.school_id=mr.school_id
   where sm.school_id=p_school_id and sm.user_id=p_invited_by and sm.status='active' and own_role.name='Owner')
  then raise exception 'Only the school owner can assign elevated roles'; end if;
 end if;
 insert into identity.profiles(id,full_name) values(p_user_id,trim(p_full_name))
 on conflict(id) do update set full_name=excluded.full_name;
 insert into identity.school_memberships(school_id,user_id,status)
 values(p_school_id,p_user_id,'pending') returning id into v_membership_id;
 insert into identity.membership_roles(school_id,membership_id,role_id)
 values(p_school_id,v_membership_id,p_role_id);
 insert into people.staff(school_id,user_id,employee_code,full_name,status)
 values(p_school_id,p_user_id,trim(p_employee_code),trim(p_full_name),'pending');
 insert into identity.school_invitations(school_id,email,full_name,employee_code,role_id,invited_user_id,invited_by)
 values(p_school_id,v_email,trim(p_full_name),trim(p_employee_code),p_role_id,p_user_id,p_invited_by)
 returning id into v_invitation_id;
 return v_membership_id;
exception when unique_violation then
 raise exception 'This email or employee ID already has a membership or pending invitation in this school';
end $function$


CREATE OR REPLACE FUNCTION public.provision_invited_school_member(p_school_id uuid, p_user_id uuid, p_full_name text, p_employee_code text, p_role_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end; $function$


revoke all on function academics.activate_academic_session(uuid,uuid) from public,anon;
grant execute on function academics.activate_academic_session(uuid,uuid) to authenticated;
revoke all on function finance.create_fee_invoice_with_item(uuid,uuid,text,text,numeric,numeric,date) from public,anon;
grant execute on function finance.create_fee_invoice_with_item(uuid,uuid,text,text,numeric,numeric,date) to authenticated;
revoke all on function finance.record_fee_payment_atomic(uuid,uuid,uuid,numeric,text,text) from public,anon;
grant execute on function finance.record_fee_payment_atomic(uuid,uuid,uuid,numeric,text,text) to authenticated;
revoke all on function operations.save_attendance_batch(uuid,uuid,date,jsonb) from public,anon;
grant execute on function operations.save_attendance_batch(uuid,uuid,date,jsonb) to authenticated;
revoke all on function assessment.save_exam_marks_batch(uuid,uuid,jsonb) from public,anon;
grant execute on function assessment.save_exam_marks_batch(uuid,uuid,jsonb) to authenticated;
