-- HR phase 2: leave ledger and payroll approval/payment lifecycle.
begin;

create table if not exists public.hr_leave_balances (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null,
 staff_id uuid not null,
 leave_type_id uuid not null,
 balance_year integer not null,
 allocated_days numeric(8,2) not null default 0 check (allocated_days >= 0),
 carried_forward_days numeric(8,2) not null default 0 check (carried_forward_days >= 0),
 used_days numeric(8,2) not null default 0 check (used_days >= 0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(school_id,staff_id,leave_type_id,balance_year),
 check (used_days <= allocated_days + carried_forward_days)
);
create table if not exists public.hr_leave_transactions (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null,
 staff_id uuid not null,
 leave_type_id uuid not null,
 leave_application_id uuid,
 balance_year integer not null,
 transaction_type text not null check (transaction_type in ('allocation','carry_forward','usage','adjustment','reversal')),
 days numeric(8,2) not null check (days <> 0),
 note text,
 created_by uuid default auth.uid(),
 created_at timestamptz not null default now()
);
create index if not exists hr_leave_balances_staff_year_idx on public.hr_leave_balances(school_id,staff_id,balance_year);
create unique index if not exists hr_leave_usage_once_idx on public.hr_leave_transactions(leave_application_id) where transaction_type='usage' and leave_application_id is not null;

alter table public.hr_leave_balances enable row level security;
alter table public.hr_leave_transactions enable row level security;
drop policy if exists hr_leave_balances_select on public.hr_leave_balances;
create policy hr_leave_balances_select on public.hr_leave_balances for select to authenticated
 using (private.has_school_permission(school_id,'hr.applications.view') or exists(select 1 from people.staff s where s.id=staff_id and s.school_id=school_id and s.user_id=auth.uid()));
drop policy if exists hr_leave_balances_manage on public.hr_leave_balances;
create policy hr_leave_balances_manage on public.hr_leave_balances for all to authenticated
 using (private.has_school_permission(school_id,'hr.manage.manage'))
 with check (private.has_school_permission(school_id,'hr.manage.manage'));
drop policy if exists hr_leave_transactions_select on public.hr_leave_transactions;
create policy hr_leave_transactions_select on public.hr_leave_transactions for select to authenticated
 using (private.has_school_permission(school_id,'hr.applications.view') or exists(select 1 from people.staff s where s.id=staff_id and s.school_id=school_id and s.user_id=auth.uid()));
drop policy if exists hr_leave_transactions_insert on public.hr_leave_transactions;
create policy hr_leave_transactions_insert on public.hr_leave_transactions for insert to authenticated
 with check (private.has_school_permission(school_id,'hr.manage.manage'));

alter table public.hr_payroll_periods add column if not exists approved_by uuid;
alter table public.hr_payroll_periods add column if not exists approved_at timestamptz;
alter table public.hr_payroll_periods add column if not exists locked_at timestamptz;
alter table public.hr_payroll_entries add column if not exists approved_by uuid;
alter table public.hr_payroll_entries add column if not exists approved_at timestamptz;
alter table public.hr_payroll_entries add column if not exists payslip_number text;

create or replace function public.review_hr_request(
 p_school_id uuid,p_request_id uuid,p_request_type text,p_status text,p_review_note text default null
) returns void language plpgsql security definer set search_path=public,private as $$
declare v_actor uuid:=auth.uid(); v_updated integer; v_leave record; v_balance public.hr_leave_balances%rowtype; v_year integer;
begin
 if v_actor is null then raise exception 'Authentication is required.' using errcode='28000'; end if;
 if p_status not in ('approved','rejected') then raise exception 'Review status must be approved or rejected.' using errcode='22023'; end if;
 if not private.has_school_permission(p_school_id,'hr.manage.manage') then raise exception 'You do not have permission to review HR requests.' using errcode='42501'; end if;
 case p_request_type
 when 'hr_leave_applications' then
   select l.*,t.annual_quota into v_leave from public.hr_leave_applications l join public.hr_leave_types t on t.id=l.leave_type_id and t.school_id=l.school_id where l.id=p_request_id and l.school_id=p_school_id and l.status='pending' for update of l;
   if not found then raise exception 'Leave request not found or already reviewed.' using errcode='P0002'; end if;
   if p_status='approved' then
     if extract(year from v_leave.start_date)<>extract(year from v_leave.end_date) then raise exception 'A leave request cannot cross calendar years. Split it into separate requests.' using errcode='22023'; end if;
     v_year:=extract(year from v_leave.start_date)::integer;
     insert into public.hr_leave_balances(school_id,staff_id,leave_type_id,balance_year,allocated_days)
       values(p_school_id,v_leave.staff_id,v_leave.leave_type_id,v_year,v_leave.annual_quota)
       on conflict(school_id,staff_id,leave_type_id,balance_year) do nothing;
     select * into v_balance from public.hr_leave_balances where school_id=p_school_id and staff_id=v_leave.staff_id and leave_type_id=v_leave.leave_type_id and balance_year=v_year for update;
     if v_balance.used_days+v_leave.days>v_balance.allocated_days+v_balance.carried_forward_days then raise exception 'Insufficient leave balance. Available: % days.',(v_balance.allocated_days+v_balance.carried_forward_days-v_balance.used_days) using errcode='23514'; end if;
     update public.hr_leave_balances set used_days=used_days+v_leave.days,updated_at=now() where id=v_balance.id;
     insert into public.hr_leave_transactions(school_id,staff_id,leave_type_id,leave_application_id,balance_year,transaction_type,days,note)
       values(p_school_id,v_leave.staff_id,v_leave.leave_type_id,p_request_id,v_year,'usage',v_leave.days,'Approved leave application');
   end if;
   update public.hr_leave_applications set status=p_status,reviewed_by=v_actor,reviewed_at=now(),review_note=nullif(btrim(p_review_note),'') where id=p_request_id and school_id=p_school_id and status='pending';
 when 'hr_profile_update_requests' then
   update public.hr_profile_update_requests set status=p_status,reviewed_by=v_actor,reviewed_at=now() where id=p_request_id and school_id=p_school_id and status='pending';
 when 'hr_schedule_overrides' then
   update public.hr_schedule_overrides set status=p_status,approved_by=v_actor,approved_at=now() where id=p_request_id and school_id=p_school_id and status='pending';
 else raise exception 'Unsupported HR request type.' using errcode='22023';
 end case;
 get diagnostics v_updated=row_count;
 if v_updated<>1 then raise exception 'Request could not be reviewed.' using errcode='P0002'; end if;
end; $$;

create or replace function public.hr_payroll_action(p_school_id uuid,p_period_id uuid,p_action text,p_payment_reference text default null)
returns jsonb language plpgsql security definer set search_path=public,private as $$
declare v_actor uuid:=auth.uid(); v_period public.hr_payroll_periods%rowtype; v_count integer;
begin
 if v_actor is null then raise exception 'Authentication is required.' using errcode='28000'; end if;
 if not private.has_school_permission(p_school_id,'hr.manage.manage') then raise exception 'You do not have permission to manage payroll.' using errcode='42501'; end if;
 select * into v_period from public.hr_payroll_periods where id=p_period_id and school_id=p_school_id for update;
 if not found then raise exception 'Payroll period not found.' using errcode='P0002'; end if;
 if p_action='approve' then
   if v_period.status<>'draft' then raise exception 'Only draft payroll periods can be approved.' using errcode='22023'; end if;
   if not exists(select 1 from public.hr_payroll_entries where school_id=p_school_id and payroll_period_id=p_period_id) then raise exception 'Add at least one salary entry before approval.' using errcode='23514'; end if;
   update public.hr_payroll_periods set status='approved',approved_by=v_actor,approved_at=now() where id=p_period_id;
   update public.hr_payroll_entries set approved_by=v_actor,approved_at=now() where school_id=p_school_id and payroll_period_id=p_period_id;
 elsif p_action='lock' then
   if v_period.status<>'approved' then raise exception 'Only approved payroll periods can be locked.' using errcode='22023'; end if;
   update public.hr_payroll_periods set status='locked',locked_at=now() where id=p_period_id;
 elsif p_action='pay' then
   if v_period.status not in ('approved','locked') then raise exception 'Approve payroll before posting payments.' using errcode='22023'; end if;
   update public.hr_payroll_entries set payment_status='paid',payment_reference=nullif(btrim(p_payment_reference),''),paid_at=now()
    where school_id=p_school_id and payroll_period_id=p_period_id and payment_status<>'paid';
   get diagnostics v_count=row_count;
   if exists(select 1 from public.hr_payroll_entries where school_id=p_school_id and payroll_period_id=p_period_id and payment_status<>'paid') then raise exception 'Some salary entries could not be marked paid.' using errcode='23514'; end if;
   update public.hr_payroll_periods set status='paid' where id=p_period_id;
 else raise exception 'Unsupported payroll action.' using errcode='22023';
 end if;
 return jsonb_build_object('period_id',p_period_id,'status',case when p_action='pay' then 'paid' when p_action='lock' then 'locked' else 'approved' end,'updated_entries',coalesce(v_count,0));
end; $$;
revoke all on function public.hr_payroll_action(uuid,uuid,text,text) from public;
grant execute on function public.hr_payroll_action(uuid,uuid,text,text) to authenticated;

commit;
