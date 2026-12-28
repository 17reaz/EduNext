-- Annual leave rollover: carry forward unused days once per staff/leave type/year.
begin;
create unique index if not exists hr_leave_carry_forward_once_idx
 on public.hr_leave_transactions(school_id,staff_id,leave_type_id,balance_year,transaction_type)
 where transaction_type='carry_forward';

create or replace function public.rollover_hr_leave_balances(
 p_school_id uuid,p_from_year integer,p_to_year integer,p_max_carry_forward numeric default 5
) returns integer language plpgsql security definer set search_path=public,private as $$
declare v_actor uuid:=auth.uid(); v_count integer:=0; v_row record; v_days numeric(8,2);
begin
 if v_actor is null then raise exception 'Authentication is required.' using errcode='28000'; end if;
 if not private.has_school_permission(p_school_id,'hr.manage.manage') then raise exception 'You do not have permission to roll over leave balances.' using errcode='42501'; end if;
 if p_to_year<>p_from_year+1 or p_max_carry_forward<0 then raise exception 'Choose consecutive years and a non-negative carry-forward cap.' using errcode='22023'; end if;
 for v_row in
  select b.staff_id,b.leave_type_id,b.allocated_days,b.carried_forward_days,b.used_days,t.annual_quota
  from public.hr_leave_balances b join public.hr_leave_types t on t.id=b.leave_type_id and t.school_id=b.school_id
  where b.school_id=p_school_id and b.balance_year=p_from_year and t.is_active
  for update of b
 loop
  v_days:=least(greatest(v_row.allocated_days+v_row.carried_forward_days-v_row.used_days,0),p_max_carry_forward);
  insert into public.hr_leave_balances(school_id,staff_id,leave_type_id,balance_year,allocated_days)
   values(p_school_id,v_row.staff_id,v_row.leave_type_id,p_to_year,v_row.annual_quota)
   on conflict(school_id,staff_id,leave_type_id,balance_year) do nothing;
  insert into public.hr_leave_transactions(school_id,staff_id,leave_type_id,balance_year,transaction_type,days,note,created_by)
   values(p_school_id,v_row.staff_id,v_row.leave_type_id,p_to_year,'carry_forward',v_days,'Year-end carry forward from '||p_from_year,v_actor)
   on conflict do nothing;
  if found then
   update public.hr_leave_balances set carried_forward_days=v_days,updated_at=now()
    where school_id=p_school_id and staff_id=v_row.staff_id and leave_type_id=v_row.leave_type_id and balance_year=p_to_year;
   v_count:=v_count+1;
  end if;
 end loop;
 return v_count;
end; $$;
revoke all on function public.rollover_hr_leave_balances(uuid,integer,integer,numeric) from public;
grant execute on function public.rollover_hr_leave_balances(uuid,integer,integer,numeric) to authenticated;
commit;
