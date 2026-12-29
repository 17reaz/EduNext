-- Issue #91: serialize payroll entry writes against period approval/payment transitions.
create or replace function private.guard_hr_payroll_period_transition()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.status is distinct from old.status then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext(new.school_id::text),
      pg_catalog.hashtext(new.id::text)
    );

    if old.status in ('paid', 'cancelled') then
      raise exception 'Paid or cancelled payroll periods are terminal' using errcode = '22023';
    end if;
    if not (
      (old.status = 'draft' and new.status in ('processing', 'cancelled'))
      or (old.status = 'processing' and new.status in ('approved', 'cancelled'))
      or (old.status = 'approved' and new.status = 'paid')
    ) then
      raise exception 'Invalid payroll period transition: % -> %', old.status, new.status
        using errcode = '22023';
    end if;
  end if;
  return new;
end
$function$;

create or replace function private.guard_hr_payroll_entry_period_lock()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_school_id uuid;
  v_period_id uuid;
  v_period_status text;
begin
  if tg_op = 'DELETE' then
    v_school_id := old.school_id;
    v_period_id := old.payroll_period_id;
  else
    v_school_id := new.school_id;
    v_period_id := new.payroll_period_id;
  end if;

  if tg_op = 'UPDATE' and (
    new.school_id is distinct from old.school_id
    or new.payroll_period_id is distinct from old.payroll_period_id
  ) then
    raise exception 'Payroll entries cannot be moved between schools or periods' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(v_school_id::text),
    pg_catalog.hashtext(v_period_id::text)
  );

  select p.status into v_period_status
  from public.hr_payroll_periods p
  where p.school_id = v_school_id and p.id = v_period_id;
  if not found then raise exception 'Payroll period not found' using errcode = '23503'; end if;

  if v_period_status in ('approved', 'paid', 'cancelled') then
    raise exception 'Payroll entries are locked while the period is approved, paid or cancelled'
      using errcode = '55000';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end
$function$;

drop trigger if exists hr_payroll_period_transition_guard on public.hr_payroll_periods;
create trigger hr_payroll_period_transition_guard
before update of status on public.hr_payroll_periods
for each row execute function private.guard_hr_payroll_period_transition();

drop trigger if exists hr_payroll_entry_period_lock on public.hr_payroll_entries;
create trigger hr_payroll_entry_period_lock
before insert or update or delete on public.hr_payroll_entries
for each row execute function private.guard_hr_payroll_entry_period_lock();

revoke all on function private.guard_hr_payroll_period_transition() from public, anon, authenticated;
revoke all on function private.guard_hr_payroll_entry_period_lock() from public, anon, authenticated;
