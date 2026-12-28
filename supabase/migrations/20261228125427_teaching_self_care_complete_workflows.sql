-- Teaching & Self-Care completion: secure teacher lesson plans, self check-out and personal leave balances.
begin;

create or replace function public.save_teacher_lesson_plan(
  p_school_id uuid,
  p_assignment_id uuid,
  p_title text,
  p_learning_objectives text default null,
  p_lesson_content text default null,
  p_planned_date date default null,
  p_status text default 'draft',
  p_lesson_plan_id uuid default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_staff_id uuid;
  v_plan_id uuid;
begin
  if v_actor is null then
    raise exception 'Authentication is required.' using errcode = '28000';
  end if;
  if p_school_id is null or p_assignment_id is null then
    raise exception 'School and teaching assignment are required.' using errcode = '22023';
  end if;
  if nullif(pg_catalog.btrim(p_title), '') is null or pg_catalog.length(p_title) > 160 then
    raise exception 'Lesson title is required and must be 160 characters or fewer.' using errcode = '22023';
  end if;
  if pg_catalog.length(coalesce(p_learning_objectives, '')) > 4000
     or pg_catalog.length(coalesce(p_lesson_content, '')) > 20000 then
    raise exception 'Lesson objectives or content exceeds the allowed length.' using errcode = '22023';
  end if;
  if p_status not in ('draft', 'submitted', 'completed') then
    raise exception 'Unsupported lesson plan status.' using errcode = '22023';
  end if;

  select s.id into v_staff_id
  from people.staff s
  where s.school_id = p_school_id
    and s.user_id = v_actor
    and s.status = 'active';
  if v_staff_id is null then
    raise exception 'An active employee record is required.' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from academics.teacher_assignments a
    where a.id = p_assignment_id
      and a.school_id = p_school_id
      and a.staff_id = v_staff_id
  ) then
    raise exception 'The selected teaching assignment is not assigned to your account.' using errcode = '42501';
  end if;

  if p_lesson_plan_id is null then
    insert into academics.lesson_plans (
      school_id, staff_id, class_id, section_id, subject_id, session_id,
      title, learning_objectives, lesson_content, planned_date, status
    )
    select p_school_id, v_staff_id, a.class_id, a.section_id, a.subject_id, a.session_id,
      pg_catalog.btrim(p_title), nullif(pg_catalog.btrim(coalesce(p_learning_objectives, '')), ''),
      nullif(pg_catalog.btrim(coalesce(p_lesson_content, '')), ''), p_planned_date, p_status
    from academics.teacher_assignments a
    where a.id = p_assignment_id and a.school_id = p_school_id and a.staff_id = v_staff_id
    returning id into v_plan_id;
  else
    update academics.lesson_plans lp
    set title = pg_catalog.btrim(p_title),
        learning_objectives = nullif(pg_catalog.btrim(coalesce(p_learning_objectives, '')), ''),
        lesson_content = nullif(pg_catalog.btrim(coalesce(p_lesson_content, '')), ''),
        planned_date = p_planned_date,
        status = p_status
    where lp.id = p_lesson_plan_id
      and lp.school_id = p_school_id
      and lp.staff_id = v_staff_id
      and lp.status <> 'completed'
      and exists (
        select 1 from academics.teacher_assignments a
        where a.id = p_assignment_id and a.school_id = p_school_id
          and a.staff_id = v_staff_id and a.class_id = lp.class_id
          and a.session_id = lp.session_id and a.subject_id = lp.subject_id
          and a.section_id is not distinct from lp.section_id
      )
    returning lp.id into v_plan_id;
    if v_plan_id is null then
      raise exception 'Lesson plan was not found, is completed, or is outside your teaching assignment.' using errcode = '42501';
    end if;
  end if;

  return v_plan_id;
end;
$$;

create or replace function public.delete_teacher_lesson_plan(
  p_school_id uuid,
  p_lesson_plan_id uuid
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_deleted integer;
begin
  if v_actor is null then
    raise exception 'Authentication is required.' using errcode = '28000';
  end if;
  delete from academics.lesson_plans lp
  using people.staff s
  where lp.id = p_lesson_plan_id
    and lp.school_id = p_school_id
    and lp.staff_id = s.id
    and s.school_id = p_school_id
    and s.user_id = v_actor
    and s.status = 'active'
    and lp.status = 'draft';
  get diagnostics v_deleted = row_count;
  if v_deleted <> 1 then
    raise exception 'Only your own draft lesson plans can be deleted.' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.teacher_attendance_check_out(p_school_id uuid)
returns time
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_check_in time;
  v_check_out time := localtime;
begin
  if v_actor is null then
    raise exception 'Authentication is required.' using errcode = '28000';
  end if;
  select a.check_in into v_check_in
  from public.hr_employee_attendance a
  join people.staff s on s.id = a.staff_id and s.school_id = a.school_id
  where a.school_id = p_school_id
    and a.attendance_date = current_date
    and s.user_id = v_actor
    and s.status = 'active'
  for update of a;
  if not found then
    raise exception 'No attendance check-in exists for today.' using errcode = 'P0002';
  end if;
  if v_check_in is null then
    raise exception 'Your attendance record has no check-in time. Contact HR to correct it.' using errcode = '23514';
  end if;
  if v_check_out <= v_check_in then
    raise exception 'Check-out time must be later than check-in time.' using errcode = '23514';
  end if;
  update public.hr_employee_attendance a
  set check_out = v_check_out
  from people.staff s
  where a.school_id = p_school_id
    and a.attendance_date = current_date
    and a.staff_id = s.id
    and s.school_id = a.school_id
    and s.user_id = v_actor
    and a.check_out is null;
  return v_check_out;
end;
$$;

create or replace function public.get_my_leave_balances(
  p_school_id uuid,
  p_balance_year integer default extract(year from current_date)::integer
)
returns table (
  leave_type_id uuid,
  leave_type_name text,
  is_paid boolean,
  allocated_days numeric,
  carried_forward_days numeric,
  used_days numeric,
  available_days numeric
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.' using errcode = '28000';
  end if;
  if p_balance_year < 2000 or p_balance_year > 2100 then
    raise exception 'Invalid leave balance year.' using errcode = '22023';
  end if;
  select s.id into v_staff_id
  from people.staff s
  where s.school_id = p_school_id
    and s.user_id = auth.uid()
    and s.status = 'active';
  if v_staff_id is null then
    raise exception 'An active employee record is required.' using errcode = '42501';
  end if;

  insert into public.hr_leave_balances (
    school_id, staff_id, leave_type_id, balance_year, allocated_days
  )
  select p_school_id, v_staff_id, t.id, p_balance_year, t.annual_quota
  from public.hr_leave_types t
  where t.school_id = p_school_id and t.is_active
  on conflict (school_id, staff_id, leave_type_id, balance_year) do nothing;

  return query
  select b.leave_type_id, t.name, t.is_paid,
    b.allocated_days, b.carried_forward_days, b.used_days,
    greatest(b.allocated_days + b.carried_forward_days - b.used_days, 0)
  from public.hr_leave_balances b
  join public.hr_leave_types t on t.id = b.leave_type_id and t.school_id = b.school_id
  where b.school_id = p_school_id
    and b.staff_id = v_staff_id
    and b.balance_year = p_balance_year
  order by t.name;
end;
$$;

revoke all on function public.save_teacher_lesson_plan(uuid,uuid,text,text,text,date,text,uuid) from public, anon;
revoke all on function public.delete_teacher_lesson_plan(uuid,uuid) from public, anon;
revoke all on function public.teacher_attendance_check_out(uuid) from public, anon;
revoke all on function public.get_my_leave_balances(uuid,integer) from public, anon;
grant execute on function public.save_teacher_lesson_plan(uuid,uuid,text,text,text,date,text,uuid) to authenticated;
grant execute on function public.delete_teacher_lesson_plan(uuid,uuid) to authenticated;
grant execute on function public.teacher_attendance_check_out(uuid) to authenticated;
grant execute on function public.get_my_leave_balances(uuid,integer) to authenticated;

commit;
