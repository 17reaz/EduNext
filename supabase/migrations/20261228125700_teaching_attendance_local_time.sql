-- Attendance self check-out uses the employee device's local school time, with a narrow date window.
begin;
drop function if exists public.teacher_attendance_check_out(uuid);
create or replace function public.teacher_attendance_check_out(
  p_school_id uuid,
  p_attendance_date date,
  p_check_out time
) returns time
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_check_in time;
begin
  if v_actor is null then raise exception 'Authentication is required.' using errcode = '28000'; end if;
  if p_attendance_date is null or p_check_out is null
     or p_attendance_date not between current_date - 1 and current_date + 1 then
    raise exception 'Attendance date or check-out time is invalid.' using errcode = '22023';
  end if;
  select a.check_in into v_check_in
  from public.hr_employee_attendance a
  join people.staff s on s.id = a.staff_id and s.school_id = a.school_id
  where a.school_id = p_school_id
    and a.attendance_date = p_attendance_date
    and s.user_id = v_actor
    and s.status = 'active'
  for update of a;
  if not found then raise exception 'No attendance check-in exists for the selected date.' using errcode = 'P0002'; end if;
  if v_check_in is null then raise exception 'Your attendance record has no check-in time. Contact HR to correct it.' using errcode = '23514'; end if;
  if p_check_out <= v_check_in then raise exception 'Check-out time must be later than check-in time.' using errcode = '23514'; end if;
  update public.hr_employee_attendance a
  set check_out = p_check_out
  from people.staff s
  where a.school_id = p_school_id and a.attendance_date = p_attendance_date
    and a.staff_id = s.id and s.school_id = a.school_id
    and s.user_id = v_actor and a.check_out is null;
  if not found then raise exception 'Attendance was already checked out.' using errcode = '23505'; end if;
  return p_check_out;
end;
$$;
revoke all on function public.teacher_attendance_check_out(uuid,date,time) from public, anon;
grant execute on function public.teacher_attendance_check_out(uuid,date,time) to authenticated;
commit;
