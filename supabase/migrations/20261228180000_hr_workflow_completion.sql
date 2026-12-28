-- HR workflow completion: validated payroll totals, date/time integrity and audited approvals.
begin;

create or replace function public.review_hr_request(
  p_school_id uuid,
  p_request_id uuid,
  p_request_type text,
  p_status text,
  p_review_note text default null
)
returns void
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_actor uuid := auth.uid();
  v_updated integer;
begin
  if v_actor is null then
    raise exception 'Authentication is required.' using errcode = '28000';
  end if;
  if p_status not in ('approved', 'rejected') then
    raise exception 'Review status must be approved or rejected.' using errcode = '22023';
  end if;
  if not private.has_school_permission(p_school_id, 'hr.manage.manage') then
    raise exception 'You do not have permission to review HR requests.' using errcode = '42501';
  end if;

  case p_request_type
    when 'hr_leave_applications' then
      update public.hr_leave_applications
         set status = p_status,
             reviewed_by = v_actor,
             reviewed_at = now(),
             review_note = nullif(btrim(p_review_note), '')
       where id = p_request_id
         and school_id = p_school_id
         and status = 'pending';
    when 'hr_profile_update_requests' then
      update public.hr_profile_update_requests
         set status = p_status,
             reviewed_by = v_actor,
             reviewed_at = now()
       where id = p_request_id
         and school_id = p_school_id
         and status = 'pending';
    when 'hr_schedule_overrides' then
      update public.hr_schedule_overrides
         set status = p_status,
             approved_by = v_actor,
             approved_at = now()
       where id = p_request_id
         and school_id = p_school_id
         and status = 'pending';
    else
      raise exception 'Unsupported HR request type.' using errcode = '22023';
  end case;

  get diagnostics v_updated = row_count;
  if v_updated <> 1 then
    raise exception 'The request was not found, is outside this school, or has already been reviewed.' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.review_hr_request(uuid, uuid, text, text, text) from public;
grant execute on function public.review_hr_request(uuid, uuid, text, text, text) to authenticated;

create or replace function public.set_hr_payroll_net_salary()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.basic_salary < 0 or new.allowances < 0 or new.bonus < 0 or new.deductions < 0 then
    raise exception 'Payroll components cannot be negative.' using errcode = '23514';
  end if;
  if new.deductions > new.basic_salary + new.allowances + new.bonus then
    raise exception 'Deductions cannot exceed gross salary.' using errcode = '23514';
  end if;
  new.net_salary := round(new.basic_salary + new.allowances + new.bonus - new.deductions, 2);
  return new;
end;
$$;

drop trigger if exists trg_hr_payroll_net_salary on public.hr_payroll_entries;
create trigger trg_hr_payroll_net_salary
before insert or update of basic_salary, allowances, bonus, deductions
on public.hr_payroll_entries
for each row execute function public.set_hr_payroll_net_salary();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'hr_leave_dates_valid') then
    alter table public.hr_leave_applications
      add constraint hr_leave_dates_valid check (end_date >= start_date and days > 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'hr_payroll_period_dates_valid') then
    alter table public.hr_payroll_periods
      add constraint hr_payroll_period_dates_valid check (period_end >= period_start);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'hr_attendance_checkout_after_checkin') then
    alter table public.hr_employee_attendance
      add constraint hr_attendance_checkout_after_checkin
      check (check_out is null or check_in is null or check_out > check_in);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'hr_schedule_times_valid') then
    alter table public.hr_work_schedules
      add constraint hr_schedule_times_valid check (ends_at > starts_at);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'hr_schedule_override_times_valid') then
    alter table public.hr_schedule_overrides
      add constraint hr_schedule_override_times_valid
      check (starts_at is null or ends_at is null or ends_at > starts_at);
  end if;
end;
$$;

commit;
