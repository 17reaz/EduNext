-- Batch: least-privilege academic reads and HR integrity guarantees.
create or replace function private.has_school_table_permission(
  p_school_id uuid, p_schema_name text, p_table_name text, p_action text
) returns boolean
language plpgsql stable security definer set search_path=''
as $fn$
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
      if p_table_name in ('classes','sections','subjects','academic_sessions') then
        v_keys := v_keys || array['admission.applicants.view','admission.assessments.view'];
      end if;
      if p_table_name in ('classes','sections','subjects') then
        v_keys := v_keys || array['exam.exam_management.view'];
      end if;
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
$fn$

-- #160: checkout must follow check-in when both times are supplied.
alter table public.hr_employee_attendance
  drop constraint if exists hr_attendance_checkout_after_checkin;
alter table public.hr_employee_attendance
  add constraint hr_attendance_checkout_after_checkin
  check (check_out is null or check_in is null or check_out > check_in) not valid;

-- #161: breaks cannot exceed the duration of a same-day work schedule.
alter table public.hr_work_schedules
  drop constraint if exists hr_work_schedule_break_within_shift;
alter table public.hr_work_schedules
  add constraint hr_work_schedule_break_within_shift
  check (break_minutes <= floor(extract(epoch from (ends_at - starts_at)) / 60)) not valid;

-- #162: serialize approval transitions and reject overlapping approved leave.
create or replace function private.prevent_overlapping_approved_hr_leave()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.status <> 'approved' then return new; end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(new.school_id::text),
    pg_catalog.hashtext(new.staff_id::text || ':approved-leave')
  );
  if exists (
    select 1 from public.hr_leave_applications l
    where l.school_id = new.school_id
      and l.staff_id = new.staff_id
      and l.id is distinct from new.id
      and l.status = 'approved'
      and daterange(l.start_date,l.end_date,'[]') && daterange(new.start_date,new.end_date,'[]')
  ) then
    raise exception 'This employee already has approved leave overlapping the selected dates'
      using errcode = '23P01';
  end if;
  return new;
end
$function$;
drop trigger if exists hr_leave_prevent_approved_overlap on public.hr_leave_applications;
create trigger hr_leave_prevent_approved_overlap
before insert or update of school_id,staff_id,start_date,end_date,status
on public.hr_leave_applications
for each row execute function private.prevent_overlapping_approved_hr_leave();

-- #163: prevent overlapping non-cancelled payroll periods per school.
create or replace function private.prevent_overlapping_hr_payroll_periods()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.status = 'cancelled' then return new; end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(new.school_id::text),
    pg_catalog.hashtext('hr-payroll-period-overlap')
  );
  if exists (
    select 1 from public.hr_payroll_periods p
    where p.school_id = new.school_id
      and p.id is distinct from new.id
      and p.status <> 'cancelled'
      and daterange(p.period_start,p.period_end,'[]') && daterange(new.period_start,new.period_end,'[]')
  ) then
    raise exception 'Payroll period dates cannot overlap another active payroll period'
      using errcode = '23P01';
  end if;
  return new;
end
$function$;
drop trigger if exists hr_payroll_periods_prevent_overlap on public.hr_payroll_periods;
create trigger hr_payroll_periods_prevent_overlap
before insert or update of school_id,period_start,period_end,status
on public.hr_payroll_periods
for each row execute function private.prevent_overlapping_hr_payroll_periods();

-- #167: canonicalize unversioned framework names and protect against NULL-version duplicates.
update academics.curriculum_plans cp
set framework_id = canonical.id
from (
  select distinct on (school_id,lower(name)) school_id,lower(name) as name_key,id
  from academics.curriculum_frameworks
  where version is null
  order by school_id,lower(name),created_at,id
) canonical
join academics.curriculum_frameworks duplicate
  on duplicate.school_id=canonical.school_id
 and lower(duplicate.name)=canonical.name_key
 and duplicate.version is null
where cp.school_id=duplicate.school_id
  and cp.framework_id=duplicate.id
  and duplicate.id<>canonical.id;

delete from academics.curriculum_frameworks duplicate
using (
  select id,row_number() over(partition by school_id,lower(name) order by created_at,id) as row_no
  from academics.curriculum_frameworks
  where version is null
) ranked
where duplicate.id=ranked.id and ranked.row_no>1;

create unique index if not exists curriculum_frameworks_unversioned_name_uidx
  on academics.curriculum_frameworks(school_id,lower(name))
  where version is null;

revoke all on function private.prevent_overlapping_approved_hr_leave() from public,anon,authenticated;
revoke all on function private.prevent_overlapping_hr_payroll_periods() from public,anon,authenticated;
