insert into identity.permissions (permission_key, description)
values ('students.view', 'View student records'), ('students.create', 'Create student records')
on conflict (permission_key) do update set description = excluded.description;

insert into identity.role_permissions (role_id, permission_id)
select r.id, p.id
from identity.roles r
cross join identity.permissions p
where lower(r.name) = 'admin'
  and p.permission_key in ('students.view', 'students.create')
on conflict (role_id, permission_id) do nothing;

create or replace function public.get_school_students(p_school_id uuid)
returns table (id uuid, student_code text, first_name text, last_name text, date_of_birth date, gender text, admission_date date, status text)
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'students.view') then
    raise exception 'You do not have permission to view students';
  end if;
  return query
  select s.id, s.student_code, s.first_name, s.last_name, s.date_of_birth, s.gender, s.admission_date, s.status
  from people.students s where s.school_id = p_school_id order by s.created_at desc;
end;
$$;

create or replace function public.create_school_student(
  p_school_id uuid, p_student_code text, p_first_name text,
  p_last_name text default null, p_date_of_birth date default null,
  p_gender text default null, p_admission_date date default null
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare new_student_id uuid;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'students.create') then
    raise exception 'You do not have permission to create students';
  end if;
  if nullif(pg_catalog.btrim(p_student_code), '') is null or nullif(pg_catalog.btrim(p_first_name), '') is null then
    raise exception 'Student ID and first name are required';
  end if;
  insert into people.students (school_id, student_code, first_name, last_name, date_of_birth, gender, admission_date, status)
  values (p_school_id, pg_catalog.btrim(p_student_code), pg_catalog.btrim(p_first_name),
    nullif(pg_catalog.btrim(coalesce(p_last_name, '')), ''), p_date_of_birth,
    nullif(pg_catalog.btrim(coalesce(p_gender, '')), ''), p_admission_date, 'active')
  returning id into new_student_id;
  return new_student_id;
exception when unique_violation then
  raise exception 'This student ID is already used in this school';
end;
$$;

revoke all on function public.get_school_students(uuid) from public, anon;
grant execute on function public.get_school_students(uuid) to authenticated;
revoke all on function public.create_school_student(uuid,text,text,text,date,text,date) from public, anon;
grant execute on function public.create_school_student(uuid,text,text,text,date,text,date) to authenticated;
