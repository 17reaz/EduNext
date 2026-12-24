-- Security and correctness fixes for GitHub issues #14, #15, #16, #17 and #18.

-- #14: Replace membership-only CRUD policies with permission-aware writes.
create or replace function private.has_school_table_permission(
  p_school_id uuid, p_schema_name text, p_table_name text, p_action text
) returns boolean
language plpgsql stable security definer set search_path=''
as $$
declare
  v_module text;
  v_action text;
  v_view_permission text;
  v_keys text[];
begin
  if auth.uid() is null or p_action not in ('view','create','update','delete') then
    return false;
  end if;

  v_action := p_action;
  v_module := case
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
    when p_schema_name='operations' and p_table_name like '%transport%' then 'transport'
    when p_schema_name='operations' and p_table_name like '%inventory%' then 'inventory'
    when p_schema_name='operations' and p_table_name like '%document%' then 'resources'
    when p_schema_name='operations' then 'admin-service'
    else null
  end;

  if v_module is null then return false; end if;

  if p_action='view' then
    v_view_permission := case
      when v_module='students' then case when p_table_name like '%staff%' then 'staff.view' else 'students.records.view' end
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
      else null
    end;
    v_keys := array[v_module||'.manage.manage',v_view_permission,v_module||'.overview.view',v_module||'.view'];

    -- Permit read-only access to reference records required by dependent modules.
    if p_schema_name='academics' then
      v_keys := v_keys || array['admission.applicants.view','admission.assessments.view','admission.question_papers.view','exam.exam_management.view'];
    elsif p_schema_name='people' and v_module='students' then
      v_keys := v_keys || array['admission.applicants.view','admission.assessments.view','accounts.payment_collections.view','library.circulation.view','transport.passenger_assignments.view','discipline.incident_reports.view'];
    elsif p_schema_name='people' and v_module='staff' then
      v_keys := v_keys || array['hr.employees.view','hr.attendance.view','academic.routines.view','academic.teacher_assignments.view','transport.settings.view'];
    end if;
  else
    v_keys := array[
      v_module||'.manage.manage',
      v_module||'.'||v_action||'.'||v_action,
      v_module||'.'||v_action
    ];
  end if;

  return exists (
    select 1 from unnest(v_keys) as candidate(permission_key)
    where candidate.permission_key is not null
      and private.has_school_permission(p_school_id,candidate.permission_key)
  );
end;
$$;
revoke all on function private.has_school_table_permission(uuid,text,text,text) from public,anon,authenticated;

do $$
declare t record;
begin
  for t in
    select n.nspname as schema_name,c.relname as table_name
    from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
    join pg_attribute a on a.attrelid=c.oid and a.attname='school_id' and a.attnum>0 and not a.attisdropped
    where c.relkind='r' and n.nspname in ('academics','people','operations','finance','assessment','admission','discipline','library','transport','inventory','communications','resources','admin_service','alumni')
  loop
    execute format('drop policy if exists tenant_member_manage on %I.%I',t.schema_name,t.table_name);
    execute format('drop policy if exists tenant_member_select on %I.%I',t.schema_name,t.table_name);
    execute format('create policy tenant_member_select on %I.%I for select to authenticated using (private.has_school_table_permission(school_id,%L,%L,''view''))',t.schema_name,t.table_name,t.schema_name,t.table_name);
    execute format('drop policy if exists permission_insert on %I.%I',t.schema_name,t.table_name);
    execute format('drop policy if exists permission_update on %I.%I',t.schema_name,t.table_name);
    execute format('drop policy if exists permission_delete on %I.%I',t.schema_name,t.table_name);
    execute format('create policy permission_insert on %I.%I for insert to authenticated with check (private.has_school_table_permission(school_id,%L,%L,''create''))',t.schema_name,t.table_name,t.schema_name,t.table_name);
    execute format('create policy permission_update on %I.%I for update to authenticated using (private.has_school_table_permission(school_id,%L,%L,''update'')) with check (private.has_school_table_permission(school_id,%L,%L,''update''))',t.schema_name,t.table_name,t.schema_name,t.table_name,t.schema_name,t.table_name);
    execute format('create policy permission_delete on %I.%I for delete to authenticated using (private.has_school_table_permission(school_id,%L,%L,''delete''))',t.schema_name,t.table_name,t.schema_name,t.table_name);
  end loop;
end $$;

-- #15: Attendance view permission must never authorize mutations.
drop policy if exists hr_attendance_manage on public.hr_employee_attendance;
drop policy if exists hr_attendance_insert on public.hr_employee_attendance;
drop policy if exists hr_attendance_update on public.hr_employee_attendance;
drop policy if exists hr_attendance_delete on public.hr_employee_attendance;
create policy hr_attendance_insert on public.hr_employee_attendance
  for insert to authenticated with check(private.has_school_permission(school_id,'hr.manage.manage') or private.has_school_permission(school_id,'hr.create.create'));
create policy hr_attendance_update on public.hr_employee_attendance
  for update to authenticated using(private.has_school_permission(school_id,'hr.manage.manage') or private.has_school_permission(school_id,'hr.update.update'))
  with check(private.has_school_permission(school_id,'hr.manage.manage') or private.has_school_permission(school_id,'hr.update.update'));
create policy hr_attendance_delete on public.hr_employee_attendance
  for delete to authenticated using(private.has_school_permission(school_id,'hr.manage.manage') or private.has_school_permission(school_id,'hr.delete.delete'));

-- #16: Keep uncertain provider outcomes in a reviewable state; never auto-refund them.
alter table public.sms_delivery_logs drop constraint if exists sms_delivery_logs_status_check;
alter table public.sms_delivery_logs add constraint sms_delivery_logs_status_check
  check(status in ('processing','review','accepted','failed'));

create or replace function public.sms_mark_send_review(p_log_id uuid,p_provider_response text)
returns void language plpgsql security definer set search_path=''
as $$
begin
  if coalesce(current_setting('request.jwt.claim.role',true),'') <> 'service_role' then
    raise exception 'service role required';
  end if;
  update public.sms_delivery_logs
    set status='review',provider_response=left(coalesce(p_provider_response,'Provider outcome unknown'),500)
    where id=p_log_id and status='processing';
end;
$$;

create or replace function public.sms_resolve_send_review(p_log_id uuid,p_delivered boolean,p_provider_response text default null)
returns void language plpgsql security definer set search_path=''
as $$
declare v_log public.sms_delivery_logs%rowtype;
begin
  if (select auth.uid()) is null or not public.is_edunext_platform_admin() then
    raise exception 'Platform administrator access required';
  end if;
  select * into v_log from public.sms_delivery_logs where id=p_log_id for update;
  if not found then raise exception 'SMS delivery log not found'; end if;
  if v_log.status <> 'review' then raise exception 'SMS log is not awaiting review'; end if;

  update public.sms_delivery_logs
    set status=case when p_delivered then 'accepted' else 'failed' end,
        provider_response=left(coalesce(p_provider_response,case when p_delivered then 'Delivery confirmed during reconciliation' else 'Non-delivery confirmed; credits refunded' end),500),
        finalized_at=now()
    where id=p_log_id;

  if not p_delivered then
    update public.sms_wallets set credit_balance=credit_balance+v_log.sms_units,updated_at=now()
      where school_id=v_log.school_id;
    insert into public.sms_credit_ledger(school_id,transaction_type,credits,reference_id,note,created_by)
      values(v_log.school_id,'refund',v_log.sms_units,p_log_id,'Refund after reviewed SMS non-delivery confirmation',v_log.created_by);
  end if;
end;
$$;
revoke all on function public.sms_mark_send_review(uuid,text) from public,anon,authenticated;
grant execute on function public.sms_mark_send_review(uuid,text) to service_role;
revoke all on function public.sms_resolve_send_review(uuid,boolean,text) from public,anon;
grant execute on function public.sms_resolve_send_review(uuid,boolean,text) to authenticated;

-- #17: Serialize applicant-number allocation per school and calendar year.
create or replace function admission.generate_applicant_number(p_school_id uuid)
returns text language plpgsql security definer set search_path=''
as $$
declare v_number text; v_year text:=to_char(current_date,'YYYY');
begin
  if auth.uid() is null or not private.is_school_member(p_school_id) then
    raise exception 'Not authorized';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_school_id::text||':'||v_year,0));
  select 'APP-'||v_year||'-'||lpad((coalesce(max(split_part(applicant_no,'-',3)::bigint),0)+1)::text,5,'0')
    into v_number
    from admission.applicants
    where school_id=p_school_id and applicant_no like 'APP-'||v_year||'-%';
  return v_number;
end;
$$;
revoke all on function admission.generate_applicant_number(uuid) from public,anon;
revoke all on function admission.generate_applicant_number(uuid) from public,anon,authenticated;

-- Allocate the applicant number and insert the applicant in one transaction.
create or replace function admission.create_school_applicant(p_school_id uuid,p_payload jsonb)
returns uuid language plpgsql security definer set search_path=''
as $
declare
  v_number text;
  v_id uuid;
  v_year text:=to_char(current_date,'YYYY');
begin
  if auth.uid() is null or not private.is_school_member(p_school_id) then
    raise exception 'Not authorized';
  end if;
  if not (
    private.has_school_permission(p_school_id,'admission.create.create')
    or private.has_school_permission(p_school_id,'admission.manage.manage')
  ) then
    raise exception 'You do not have permission to create applicants';
  end if;
  if nullif(btrim(coalesce(p_payload->>'full_name','')),'') is null then
    raise exception 'Applicant name is required';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_school_id::text||':'||v_year,0));
  select 'APP-'||v_year||'-'||lpad((coalesce(max(split_part(applicant_no,'-',3)::bigint),0)+1)::text,5,'0')
    into v_number
    from admission.applicants
    where school_id=p_school_id and applicant_no like 'APP-'||v_year||'-%';

  insert into admission.applicants(
    school_id,applicant_no,full_name,date_of_birth,gender,guardian_name,guardian_phone,
    applicant_phone,applicant_email,father_name,mother_name,present_address,previous_school,
    applied_class_id,applied_session_id,application_fee,remarks,status
  ) values (
    p_school_id,v_number,btrim(p_payload->>'full_name'),
    nullif(p_payload->>'date_of_birth','')::date,nullif(p_payload->>'gender',''),
    nullif(p_payload->>'guardian_name',''),nullif(p_payload->>'guardian_phone',''),
    nullif(p_payload->>'applicant_phone',''),nullif(p_payload->>'applicant_email',''),
    nullif(p_payload->>'father_name',''),nullif(p_payload->>'mother_name',''),
    nullif(p_payload->>'present_address',''),nullif(p_payload->>'previous_school',''),
    nullif(p_payload->>'applied_class_id','')::uuid,nullif(p_payload->>'applied_session_id','')::uuid,
    coalesce(nullif(p_payload->>'application_fee','')::numeric,0),
    nullif(p_payload->>'remarks',''),'submitted'
  ) returning id into v_id;
  return v_id;
end;
$;
revoke all on function admission.create_school_applicant(uuid,jsonb) from public,anon;
grant execute on function admission.create_school_applicant(uuid,jsonb) to authenticated;

-- #18: Delete guardian rows only after their final student link is removed.
create or replace function public.save_school_student(
  p_school_id uuid, p_student_id uuid, p_profile jsonb, p_guardians jsonb default '[]'::jsonb
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid; v_guardian jsonb; v_guardian_id uuid; v_permission text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  v_permission := case when p_student_id is null then 'students.create' else 'students.update' end;
  if not private.has_school_permission(p_school_id,v_permission) then raise exception 'You do not have permission to save this student'; end if;
  if nullif(pg_catalog.btrim(coalesce(p_profile->>'student_code','')),'') is null
    or nullif(pg_catalog.btrim(coalesce(p_profile->>'first_name','')),'') is null then
    raise exception 'Student ID and first name are required';
  end if;
  if p_student_id is null then
    insert into people.students(school_id,student_code,first_name,last_name,date_of_birth,gender,admission_date,status,phone,email,blood_group,present_address,permanent_address,emergency_contact_name,emergency_contact_phone,previous_school,notes,photo_path)
    values(p_school_id,pg_catalog.btrim(p_profile->>'student_code'),pg_catalog.btrim(p_profile->>'first_name'),
      nullif(pg_catalog.btrim(coalesce(p_profile->>'last_name','')),''),nullif(p_profile->>'date_of_birth','')::date,
      nullif(p_profile->>'gender',''),nullif(p_profile->>'admission_date','')::date,coalesce(nullif(p_profile->>'status',''),'active'),
      nullif(p_profile->>'phone',''),nullif(p_profile->>'email',''),nullif(p_profile->>'blood_group',''),
      nullif(p_profile->>'present_address',''),nullif(p_profile->>'permanent_address',''),
      nullif(p_profile->>'emergency_contact_name',''),nullif(p_profile->>'emergency_contact_phone',''),
      nullif(p_profile->>'previous_school',''),nullif(p_profile->>'notes',''),nullif(p_profile->>'photo_path',''))
    returning id into v_id;
  else
    update people.students set student_code=pg_catalog.btrim(p_profile->>'student_code'),
      first_name=pg_catalog.btrim(p_profile->>'first_name'),
      last_name=nullif(pg_catalog.btrim(coalesce(p_profile->>'last_name','')),''),
      date_of_birth=nullif(p_profile->>'date_of_birth','')::date,gender=nullif(p_profile->>'gender',''),
      admission_date=nullif(p_profile->>'admission_date','')::date,
      status=coalesce(nullif(p_profile->>'status',''),'active'),
      phone=nullif(p_profile->>'phone',''),email=nullif(p_profile->>'email',''),
      blood_group=nullif(p_profile->>'blood_group',''),present_address=nullif(p_profile->>'present_address',''),
      permanent_address=nullif(p_profile->>'permanent_address',''),
      emergency_contact_name=nullif(p_profile->>'emergency_contact_name',''),
      emergency_contact_phone=nullif(p_profile->>'emergency_contact_phone',''),
      previous_school=nullif(p_profile->>'previous_school',''),notes=nullif(p_profile->>'notes',''),
      photo_path=coalesce(nullif(p_profile->>'photo_path',''),photo_path)
    where id=p_student_id and school_id=p_school_id returning id into v_id;
    if v_id is null then raise exception 'Student not found in this school'; end if;
  end if;

  delete from people.student_guardians where school_id=p_school_id and student_id=v_id;
  delete from people.guardians g
    where g.school_id=p_school_id
      and not exists (
        select 1 from people.student_guardians sg
        where sg.school_id=g.school_id and sg.guardian_id=g.id
      );

  if jsonb_typeof(coalesce(p_guardians,'[]'::jsonb))='array' then
    for v_guardian in select value from jsonb_array_elements(coalesce(p_guardians,'[]'::jsonb)) loop
      if nullif(pg_catalog.btrim(coalesce(v_guardian->>'full_name','')),'') is not null then
        insert into people.guardians(school_id,full_name,phone,email,occupation)
        values(p_school_id,pg_catalog.btrim(v_guardian->>'full_name'),nullif(v_guardian->>'phone',''),
          nullif(v_guardian->>'email',''),nullif(v_guardian->>'occupation','')) returning id into v_guardian_id;
        insert into people.student_guardians(school_id,student_id,guardian_id,relationship,is_primary)
        values(p_school_id,v_id,v_guardian_id,nullif(v_guardian->>'relationship',''),
          coalesce((v_guardian->>'is_primary')::boolean,false));
      end if;
    end loop;
  end if;
  return v_id;
exception when unique_violation then raise exception 'This student ID is already used in this school';
end;
$$;
revoke all on function public.save_school_student(uuid,uuid,jsonb,jsonb) from public,anon;
grant execute on function public.save_school_student(uuid,uuid,jsonb,jsonb) to authenticated;
