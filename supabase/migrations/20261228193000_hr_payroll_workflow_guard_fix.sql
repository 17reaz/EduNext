-- Fix HR workflow permissions and permit only RPC-controlled payroll approval/payment updates.
begin;
drop policy if exists hr_leave_balances_select on public.hr_leave_balances;
create policy hr_leave_balances_select on public.hr_leave_balances for select to authenticated
 using (private.has_school_permission(hr_leave_balances.school_id,'hr.manage.manage')
   or private.has_school_permission(hr_leave_balances.school_id,'hr.applications.view')
   or exists(select 1 from people.staff s where s.id=hr_leave_balances.staff_id and s.school_id=hr_leave_balances.school_id and s.user_id=auth.uid()));
drop policy if exists hr_leave_transactions_select on public.hr_leave_transactions;
create policy hr_leave_transactions_select on public.hr_leave_transactions for select to authenticated
 using (private.has_school_permission(hr_leave_transactions.school_id,'hr.manage.manage')
   or private.has_school_permission(hr_leave_transactions.school_id,'hr.applications.view')
   or exists(select 1 from people.staff s where s.id=hr_leave_transactions.staff_id and s.school_id=hr_leave_transactions.school_id and s.user_id=auth.uid()));

create or replace function public.initialize_hr_leave_balances(p_school_id uuid,p_balance_year integer default extract(year from current_date)::integer)
returns integer language plpgsql security definer set search_path=public,private as $$
declare v_count integer;
begin
 if auth.uid() is null or not (private.has_school_permission(p_school_id,'hr.applications.view') or private.has_school_permission(p_school_id,'hr.manage.manage')) then
  raise exception 'You do not have permission to view HR leave balances.' using errcode='42501';
 end if;
 insert into public.hr_leave_balances(school_id,staff_id,leave_type_id,balance_year,allocated_days)
 select p_school_id,s.id,t.id,p_balance_year,t.annual_quota
 from people.staff s cross join public.hr_leave_types t
 where s.school_id=p_school_id and coalesce(s.status,'active') not in ('resigned','terminated')
   and t.school_id=p_school_id and t.is_active
 on conflict(school_id,staff_id,leave_type_id,balance_year) do nothing;
 get diagnostics v_count=row_count;
 return v_count;
end; $$;

create or replace function public.guard_hr_payroll_entry_period()
returns trigger language plpgsql set search_path=public as $$
declare v_status text; v_action text:=current_setting('app.hr_payroll_action',true);
begin
 select status into v_status from public.hr_payroll_periods where id=new.payroll_period_id and school_id=new.school_id for update;
 if not found then raise exception 'Payroll period does not belong to this school.' using errcode='23503'; end if;
 if tg_op='INSERT' then
  if v_status<>'draft' then raise exception 'Salary entries can only be added to draft payroll periods.' using errcode='55000'; end if;
  return new;
 end if;
 if old.payment_status='paid' then raise exception 'A paid salary entry cannot be modified.' using errcode='55000'; end if;
 if v_status in ('approved','locked','paid') then
  if v_action not in ('approve','pay') then raise exception 'Approved payroll entries can only be changed by the payroll workflow.' using errcode='55000'; end if;
  if new.basic_salary is distinct from old.basic_salary or new.allowances is distinct from old.allowances
    or new.bonus is distinct from old.bonus or new.deductions is distinct from old.deductions
    or new.net_salary is distinct from old.net_salary or new.staff_id is distinct from old.staff_id
    or new.payroll_period_id is distinct from old.payroll_period_id or new.school_id is distinct from old.school_id then
    raise exception 'Salary values are locked after payroll approval.' using errcode='55000';
  end if;
  if v_status='paid' then raise exception 'Paid payroll periods cannot be modified.' using errcode='55000'; end if;
 end if;
 return new;
end; $$;

create or replace function public.hr_payroll_action(p_school_id uuid,p_period_id uuid,p_action text,p_payment_reference text default null)
returns jsonb language plpgsql security definer set search_path=public,private as $$
declare v_actor uuid:=auth.uid(); v_period public.hr_payroll_periods%rowtype; v_count integer:=0;
begin
 if v_actor is null then raise exception 'Authentication is required.' using errcode='28000'; end if;
 if not private.has_school_permission(p_school_id,'hr.manage.manage') then raise exception 'You do not have permission to manage payroll.' using errcode='42501'; end if;
 select * into v_period from public.hr_payroll_periods where id=p_period_id and school_id=p_school_id for update;
 if not found then raise exception 'Payroll period not found.' using errcode='P0002'; end if;
 if p_action='approve' then
  if v_period.status<>'draft' then raise exception 'Only draft payroll periods can be approved.' using errcode='22023'; end if;
  if not exists(select 1 from public.hr_payroll_entries where school_id=p_school_id and payroll_period_id=p_period_id) then raise exception 'Add at least one salary entry before approval.' using errcode='23514'; end if;
  update public.hr_payroll_periods set status='approved',approved_by=v_actor,approved_at=now() where id=p_period_id;
  perform set_config('app.hr_payroll_action','approve',true);
  update public.hr_payroll_entries set approved_by=v_actor,approved_at=now() where school_id=p_school_id and payroll_period_id=p_period_id;
 elsif p_action='lock' then
  if v_period.status<>'approved' then raise exception 'Only approved payroll periods can be locked.' using errcode='22023'; end if;
  update public.hr_payroll_periods set status='locked',locked_at=now() where id=p_period_id;
 elsif p_action='pay' then
  if v_period.status not in ('approved','locked') then raise exception 'Approve payroll before posting payments.' using errcode='22023'; end if;
  perform set_config('app.hr_payroll_action','pay',true);
  update public.hr_payroll_entries set payment_status='paid',payment_reference=nullif(btrim(p_payment_reference),''),paid_at=now()
   where school_id=p_school_id and payroll_period_id=p_period_id and payment_status<>'paid';
  get diagnostics v_count=row_count;
  if exists(select 1 from public.hr_payroll_entries where school_id=p_school_id and payroll_period_id=p_period_id and payment_status<>'paid') then raise exception 'Some salary entries could not be marked paid.' using errcode='23514'; end if;
  update public.hr_payroll_periods set status='paid' where id=p_period_id;
 else raise exception 'Unsupported payroll action.' using errcode='22023';
 end if;
 return jsonb_build_object('period_id',p_period_id,'status',case when p_action='pay' then 'paid' when p_action='lock' then 'locked' else 'approved' end,'updated_entries',v_count);
end; $$;
revoke all on function public.hr_payroll_action(uuid,uuid,text,text) from public;
grant execute on function public.hr_payroll_action(uuid,uuid,text,text) to authenticated;
commit;
