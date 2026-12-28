create or replace function public.initialize_hr_leave_balances(p_school_id uuid,p_balance_year integer default extract(year from current_date)::integer)
returns integer language plpgsql security definer set search_path=public,private as $$
declare v_count integer;
begin
 if auth.uid() is null or not private.has_school_permission(p_school_id,'hr.applications.view') then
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
revoke all on function public.initialize_hr_leave_balances(uuid,integer) from public;
grant execute on function public.initialize_hr_leave_balances(uuid,integer) to authenticated;
