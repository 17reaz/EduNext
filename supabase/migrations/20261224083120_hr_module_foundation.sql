-- HR foundation for EduNex: employee profiles, attendance, leave, payroll and schedules.
create table if not exists public.hr_employee_profiles (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 staff_id uuid not null, email text, date_of_birth date, gender text, national_id text, department text,
 employment_type text not null default 'permanent' check(employment_type in ('permanent','contract','part_time','temporary','intern')),
 employment_status text not null default 'active' check(employment_status in ('active','probation','on_leave','suspended','resigned','terminated')),
 confirmation_date date, contract_end_date date, emergency_contact_name text, emergency_contact_phone text,
 present_address text, permanent_address text, bank_name text, bank_account_name text, bank_account_number text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(school_id,id), unique(school_id,staff_id), foreign key(school_id,staff_id) references people.staff(school_id,id) on delete cascade
);
create table if not exists public.hr_employee_attendance (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 staff_id uuid not null, attendance_date date not null default current_date, check_in time, check_out time,
 status text not null default 'present' check(status in ('present','absent','late','half_day','on_leave','holiday')),
 remarks text, recorded_by uuid default auth.uid(), created_at timestamptz not null default now(),
 unique(school_id,staff_id,attendance_date), foreign key(school_id,staff_id) references people.staff(school_id,id) on delete cascade
);
create table if not exists public.hr_leave_types (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 name text not null, annual_quota numeric(6,2) not null default 0 check(annual_quota>=0), is_paid boolean not null default true,
 is_active boolean not null default true, created_at timestamptz not null default now(), unique(school_id,id), unique(school_id,name)
);
create table if not exists public.hr_leave_applications (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 staff_id uuid not null, leave_type_id uuid not null, start_date date not null, end_date date not null,
 days numeric(6,2) not null check(days>0), reason text not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
 reviewed_by uuid, reviewed_at timestamptz, review_note text, created_at timestamptz not null default now(),
 check(end_date>=start_date), foreign key(school_id,staff_id) references people.staff(school_id,id) on delete cascade,
 foreign key(school_id,leave_type_id) references public.hr_leave_types(school_id,id)
);
create table if not exists public.hr_payroll_periods (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 period_name text not null, period_start date not null, period_end date not null, payment_date date,
 status text not null default 'draft' check(status in ('draft','processing','approved','paid','cancelled')),
 created_by uuid default auth.uid(), created_at timestamptz not null default now(),
 unique(school_id,id), unique(school_id,period_name), check(period_end>=period_start)
);
create table if not exists public.hr_payroll_entries (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 payroll_period_id uuid not null, staff_id uuid not null, basic_salary numeric(12,2) not null default 0 check(basic_salary>=0),
 allowances numeric(12,2) not null default 0 check(allowances>=0), deductions numeric(12,2) not null default 0 check(deductions>=0),
 bonus numeric(12,2) not null default 0 check(bonus>=0),
 net_salary numeric(12,2) generated always as (basic_salary+allowances+bonus-deductions) stored,
 payment_status text not null default 'pending' check(payment_status in ('pending','paid','on_hold')),
 payment_reference text, paid_at timestamptz, created_at timestamptz not null default now(),
 unique(school_id,payroll_period_id,staff_id),
 foreign key(school_id,payroll_period_id) references public.hr_payroll_periods(school_id,id) on delete cascade,
 foreign key(school_id,staff_id) references people.staff(school_id,id) on delete cascade
);
create table if not exists public.hr_work_schedules (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 name text not null, starts_at time not null, ends_at time not null, break_minutes integer not null default 0 check(break_minutes>=0),
 working_days smallint[] not null default array[0,1,2,3,4]::smallint[], is_default boolean not null default false,
 is_active boolean not null default true, created_at timestamptz not null default now(),
 unique(school_id,id), unique(school_id,name), check(ends_at>starts_at)
);
create table if not exists public.hr_schedule_overrides (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 staff_id uuid not null, override_date date not null, starts_at time, ends_at time, reason text not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected')), approved_by uuid,
 approved_at timestamptz, created_at timestamptz not null default now(),
 foreign key(school_id,staff_id) references people.staff(school_id,id) on delete cascade,
 check(ends_at is null or starts_at is null or ends_at>starts_at)
);
create table if not exists public.hr_profile_update_requests (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 staff_id uuid not null, requested_changes jsonb not null default '{}'::jsonb, reason text,
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 reviewed_by uuid, reviewed_at timestamptz, created_at timestamptz not null default now(),
 foreign key(school_id,staff_id) references people.staff(school_id,id) on delete cascade
);
create index if not exists hr_attendance_school_date_idx on public.hr_employee_attendance(school_id,attendance_date desc);
create index if not exists hr_leave_school_status_idx on public.hr_leave_applications(school_id,status,start_date);
create index if not exists hr_payroll_school_period_idx on public.hr_payroll_entries(school_id,payroll_period_id);
create index if not exists hr_schedule_override_idx on public.hr_schedule_overrides(school_id,override_date,status);

alter table public.hr_employee_profiles enable row level security;
alter table public.hr_employee_attendance enable row level security;
alter table public.hr_leave_types enable row level security;
alter table public.hr_leave_applications enable row level security;
alter table public.hr_payroll_periods enable row level security;
alter table public.hr_payroll_entries enable row level security;
alter table public.hr_work_schedules enable row level security;
alter table public.hr_schedule_overrides enable row level security;
alter table public.hr_profile_update_requests enable row level security;
grant select,insert,update,delete on public.hr_employee_profiles,public.hr_employee_attendance,public.hr_leave_types,public.hr_leave_applications,public.hr_payroll_periods,public.hr_payroll_entries,public.hr_work_schedules,public.hr_schedule_overrides,public.hr_profile_update_requests to authenticated;

create policy hr_employee_profiles_select on public.hr_employee_profiles for select to authenticated using(private.has_school_permission(school_id,'hr.employees.view') or exists(select 1 from people.staff s where s.school_id=hr_employee_profiles.school_id and s.id=hr_employee_profiles.staff_id and s.user_id=(select auth.uid())));
create policy hr_employee_profiles_manage on public.hr_employee_profiles for all to authenticated using(private.has_school_permission(school_id,'hr.manage.manage') or private.has_school_permission(school_id,'hr.update.update')) with check(private.has_school_permission(school_id,'hr.manage.manage') or private.has_school_permission(school_id,'hr.update.update'));
create policy hr_attendance_select on public.hr_employee_attendance for select to authenticated using(private.has_school_permission(school_id,'hr.attendance.view') or exists(select 1 from people.staff s where s.school_id=hr_employee_attendance.school_id and s.id=hr_employee_attendance.staff_id and s.user_id=(select auth.uid())));
create policy hr_attendance_manage on public.hr_employee_attendance for all to authenticated using(private.has_school_permission(school_id,'hr.manage.manage') or private.has_school_permission(school_id,'hr.attendance.view')) with check(private.has_school_permission(school_id,'hr.manage.manage') or private.has_school_permission(school_id,'hr.attendance.view'));
create policy hr_leave_types_select on public.hr_leave_types for select to authenticated using(private.is_school_member(school_id));
create policy hr_leave_types_manage on public.hr_leave_types for all to authenticated using(private.has_school_permission(school_id,'hr.manage.manage')) with check(private.has_school_permission(school_id,'hr.manage.manage'));
create policy hr_leave_applications_select on public.hr_leave_applications for select to authenticated using(private.has_school_permission(school_id,'hr.applications.view') or exists(select 1 from people.staff s where s.school_id=hr_leave_applications.school_id and s.id=hr_leave_applications.staff_id and s.user_id=(select auth.uid())));
create policy hr_leave_applications_insert on public.hr_leave_applications for insert to authenticated with check(private.has_school_permission(school_id,'hr.manage.manage') or exists(select 1 from people.staff s where s.school_id=hr_leave_applications.school_id and s.id=hr_leave_applications.staff_id and s.user_id=(select auth.uid())));
create policy hr_leave_applications_update on public.hr_leave_applications for update to authenticated using(private.has_school_permission(school_id,'hr.manage.manage')) with check(private.has_school_permission(school_id,'hr.manage.manage'));
create policy hr_payroll_periods_select on public.hr_payroll_periods for select to authenticated using(private.has_school_permission(school_id,'hr.payroll.view'));
create policy hr_payroll_periods_manage on public.hr_payroll_periods for all to authenticated using(private.has_school_permission(school_id,'hr.manage.manage')) with check(private.has_school_permission(school_id,'hr.manage.manage'));
create policy hr_payroll_entries_select on public.hr_payroll_entries for select to authenticated using(private.has_school_permission(school_id,'hr.payroll.view') or exists(select 1 from people.staff s where s.school_id=hr_payroll_entries.school_id and s.id=hr_payroll_entries.staff_id and s.user_id=(select auth.uid())));
create policy hr_payroll_entries_manage on public.hr_payroll_entries for all to authenticated using(private.has_school_permission(school_id,'hr.manage.manage')) with check(private.has_school_permission(school_id,'hr.manage.manage'));
create policy hr_work_schedules_select on public.hr_work_schedules for select to authenticated using(private.is_school_member(school_id));
create policy hr_work_schedules_manage on public.hr_work_schedules for all to authenticated using(private.has_school_permission(school_id,'hr.manage.manage')) with check(private.has_school_permission(school_id,'hr.manage.manage'));
create policy hr_schedule_overrides_select on public.hr_schedule_overrides for select to authenticated using(private.has_school_permission(school_id,'hr.schedule_override.view') or exists(select 1 from people.staff s where s.school_id=hr_schedule_overrides.school_id and s.id=hr_schedule_overrides.staff_id and s.user_id=(select auth.uid())));
create policy hr_schedule_overrides_insert on public.hr_schedule_overrides for insert to authenticated with check(private.has_school_permission(school_id,'hr.manage.manage') or exists(select 1 from people.staff s where s.school_id=hr_schedule_overrides.school_id and s.id=hr_schedule_overrides.staff_id and s.user_id=(select auth.uid())));
create policy hr_schedule_overrides_update on public.hr_schedule_overrides for update to authenticated using(private.has_school_permission(school_id,'hr.manage.manage')) with check(private.has_school_permission(school_id,'hr.manage.manage'));
create policy hr_profile_requests_select on public.hr_profile_update_requests for select to authenticated using(private.has_school_permission(school_id,'hr.profile_update_requests.view') or exists(select 1 from people.staff s where s.school_id=hr_profile_update_requests.school_id and s.id=hr_profile_update_requests.staff_id and s.user_id=(select auth.uid())));
create policy hr_profile_requests_insert on public.hr_profile_update_requests for insert to authenticated with check(exists(select 1 from people.staff s where s.school_id=hr_profile_update_requests.school_id and s.id=hr_profile_update_requests.staff_id and s.user_id=(select auth.uid())));
create policy hr_profile_requests_update on public.hr_profile_update_requests for update to authenticated using(private.has_school_permission(school_id,'hr.manage.manage')) with check(private.has_school_permission(school_id,'hr.manage.manage'));

insert into identity.permissions(permission_key,description) values
('hr.employees.view','View employee directory and employment profiles'),('hr.attendance.view','View and manage employee attendance'),
('hr.applications.view','View and review employee leave applications'),('hr.payroll.view','View employee payroll and payslips'),
('hr.schedule_override.view','View and review employee schedule overrides'),('hr.profile_update_requests.view','Review employee profile update requests'),
('hr.data_checks.view','View HR data quality checks'),('hr.reports.view','View HR reports and analytics'),('hr.settings.view','View HR settings'),
('hr.manage.manage','Manage HR records, approvals, payroll and settings'),('hr.create.create','Create HR records'),('hr.update.update','Update HR records'),
('hr.delete.delete','Delete HR records'),('hr.export.export','Export HR reports and employee data')
on conflict(permission_key) do update set description=excluded.description;
insert into identity.role_permissions(role_id,permission_id)
select r.id,p.id from identity.roles r cross join identity.permissions p where p.permission_key like 'hr.%'
and (r.name in ('Owner','Admin','Principal','HR Manager')
or (r.name='Accountant' and p.permission_key in ('hr.payroll.view','hr.reports.view','hr.employees.view'))
or (r.name='Teacher' and p.permission_key in ('hr.attendance.view','hr.applications.view','hr.schedule_override.view','hr.employees.view')))
on conflict do nothing;
insert into identity.role_permissions(role_id,permission_id)
select r.id,p.id from identity.roles r cross join identity.permissions p
where r.name in ('Owner','Admin','HR Manager') and p.permission_key in ('staff.view','staff.create','staff.invite')
on conflict do nothing;

create or replace function public.get_hr_overview(p_school_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_result jsonb;
begin
 if auth.uid() is null or not private.has_school_permission(p_school_id,'hr.employees.view') then raise exception 'You do not have permission to view HR'; end if;
 select jsonb_build_object(
 'employees',(select count(*) from people.staff s where s.school_id=p_school_id and coalesce(s.status,'active') not in ('resigned','terminated')),
 'active_employees',(select count(*) from people.staff s where s.school_id=p_school_id and coalesce(s.status,'active')='active'),
 'present_today',(select count(*) from public.hr_employee_attendance a where a.school_id=p_school_id and a.attendance_date=current_date and a.status in ('present','late','half_day')),
 'pending_leaves',(select count(*) from public.hr_leave_applications l where l.school_id=p_school_id and l.status='pending'),
 'pending_profile_requests',(select count(*) from public.hr_profile_update_requests r where r.school_id=p_school_id and r.status='pending'),
 'current_payroll',(select coalesce(sum(e.net_salary),0) from public.hr_payroll_entries e join public.hr_payroll_periods p on p.id=e.payroll_period_id and p.school_id=e.school_id where e.school_id=p_school_id and p.status in ('approved','paid'))
 ) into v_result; return v_result;
end; $$;
revoke all on function public.get_hr_overview(uuid) from public,anon;
grant execute on function public.get_hr_overview(uuid) to authenticated;
