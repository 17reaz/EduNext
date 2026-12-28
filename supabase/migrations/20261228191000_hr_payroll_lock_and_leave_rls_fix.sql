-- Correctly qualify outer school scope in employee self-read policies.
begin;
drop policy if exists hr_leave_balances_select on public.hr_leave_balances;
create policy hr_leave_balances_select on public.hr_leave_balances for select to authenticated
 using (
  private.has_school_permission(hr_leave_balances.school_id,'hr.applications.view')
  or exists(select 1 from people.staff s where s.id=hr_leave_balances.staff_id and s.school_id=hr_leave_balances.school_id and s.user_id=auth.uid())
 );
drop policy if exists hr_leave_transactions_select on public.hr_leave_transactions;
create policy hr_leave_transactions_select on public.hr_leave_transactions for select to authenticated
 using (
  private.has_school_permission(hr_leave_transactions.school_id,'hr.applications.view')
  or exists(select 1 from people.staff s where s.id=hr_leave_transactions.staff_id and s.school_id=hr_leave_transactions.school_id and s.user_id=auth.uid())
 );
create or replace function public.guard_hr_payroll_entry_period()
returns trigger language plpgsql set search_path=public as $$
declare v_status text;
begin
 select status into v_status from public.hr_payroll_periods where id=new.payroll_period_id and school_id=new.school_id for update;
 if not found then raise exception 'Payroll period does not belong to this school.' using errcode='23503'; end if;
 if v_status in ('locked','paid') then raise exception 'Payroll entries cannot be changed after the period is locked or paid.' using errcode='55000'; end if;
 if tg_op='UPDATE' and old.payment_status='paid' then raise exception 'A paid salary entry cannot be modified.' using errcode='55000'; end if;
 return new;
end; $$;
drop trigger if exists trg_hr_payroll_entry_period_guard on public.hr_payroll_entries;
create trigger trg_hr_payroll_entry_period_guard before insert or update on public.hr_payroll_entries for each row execute function public.guard_hr_payroll_entry_period();
commit;
