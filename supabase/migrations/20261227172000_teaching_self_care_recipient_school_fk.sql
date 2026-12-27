do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'message_recipients_school_id_fkey'
      and conrelid = 'communications.message_recipients'::regclass
  ) then
    alter table communications.message_recipients
      add constraint message_recipients_school_id_fkey
      foreign key (school_id) references core.schools(id) on delete cascade;
  end if;
end
$$;

revoke update on communications.message_recipients from authenticated;
grant update (read_at) on communications.message_recipients to authenticated;

create or replace function public.get_school_staff_directory(p_school_id uuid)
returns table (id uuid, user_id uuid, employee_code text, full_name text, designation text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not private.is_school_member(p_school_id) then raise exception 'School membership required'; end if;
  if not exists (select 1 from people.staff s where s.school_id=p_school_id and s.user_id=auth.uid() and s.status='active') then raise exception 'An active employee account is required'; end if;
  return query select s.id,s.user_id,s.employee_code,s.full_name,s.designation from people.staff s where s.school_id=p_school_id and s.status='active' order by s.full_name;
end;
$$;
revoke all on function public.get_school_staff_directory(uuid) from public, anon;
grant execute on function public.get_school_staff_directory(uuid) to authenticated;

drop policy if exists teacher_own_routines_select on academics.class_routines;
create policy teacher_own_routines_select on academics.class_routines
for select to authenticated using (exists (select 1 from people.staff s where s.id=class_routines.staff_id and s.school_id=class_routines.school_id and s.user_id=auth.uid()));

drop policy if exists teacher_own_assignments_select on academics.teacher_assignments;
create policy teacher_own_assignments_select on academics.teacher_assignments
for select to authenticated using (exists (select 1 from people.staff s where s.id=teacher_assignments.staff_id and s.school_id=teacher_assignments.school_id and s.user_id=auth.uid()));

drop policy if exists teacher_own_lesson_plans_select on academics.lesson_plans;
create policy teacher_own_lesson_plans_select on academics.lesson_plans
for select to authenticated using (exists (select 1 from people.staff s where s.id=lesson_plans.staff_id and s.school_id=lesson_plans.school_id and s.user_id=auth.uid()));
