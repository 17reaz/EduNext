-- Issue #299: allow employees to read only payroll period metadata referenced by their own payslips.
create policy hr_payroll_periods_select_own_payslip
on public.hr_payroll_periods
for select
to authenticated
using (
  private.is_school_member(school_id)
  and private.has_school_permission(school_id, 'teaching-self-care.salary_payslips.view')
  and exists (
    select 1
    from public.hr_payroll_entries e
    join people.staff s
      on s.school_id = e.school_id and s.id = e.staff_id
    where e.school_id = hr_payroll_periods.school_id
      and e.payroll_period_id = hr_payroll_periods.id
      and s.user_id = auth.uid()
  )
);
