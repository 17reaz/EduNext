create or replace function public.search_school_students(
  p_school_id uuid,
  p_search text default '',
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  id uuid,
  student_code text,
  first_name text,
  last_name text,
  date_of_birth date,
  gender text,
  admission_date date,
  status text,
  phone text,
  email text,
  blood_group text,
  photo_path text,
  present_address text,
  permanent_address text,
  guardian_name text,
  guardian_phone text,
  class_name text,
  section_name text
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_search text := nullif(pg_catalog.btrim(coalesce(p_search, '')), '');
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'students.view') then
    raise exception 'You do not have permission to view students';
  end if;

  return query
  select
    s.id, s.student_code, s.first_name, s.last_name, s.date_of_birth,
    s.gender, s.admission_date, s.status, s.phone, s.email, s.blood_group,
    s.photo_path, s.present_address, s.permanent_address,
    g.full_name, g.phone, ce.class_name, ce.section_name
  from people.students s
  left join lateral (
    select gd.full_name, gd.phone
    from people.student_guardians sg
    join people.guardians gd
      on gd.school_id = sg.school_id and gd.id = sg.guardian_id
    where sg.school_id = s.school_id and sg.student_id = s.id
    order by sg.is_primary desc nulls last, gd.full_name
    limit 1
  ) g on true
  left join lateral (
    select cl.name as class_name, se.name as section_name
    from people.student_enrollments en
    join academics.classes cl
      on cl.school_id = en.school_id and cl.id = en.class_id
    left join academics.sections se
      on se.school_id = en.school_id and se.id = en.section_id
    where en.school_id = s.school_id
      and en.student_id = s.id
      and en.enrollment_status = 'active'
    order by en.enrolled_at desc nulls last
    limit 1
  ) ce on true
  where s.school_id = p_school_id
    and (
      v_search is null
      or s.student_code ilike '%' || v_search || '%'
      or s.first_name ilike '%' || v_search || '%'
      or coalesce(s.last_name, '') ilike '%' || v_search || '%'
      or coalesce(s.phone, '') ilike '%' || v_search || '%'
      or coalesce(s.email, '') ilike '%' || v_search || '%'
      or coalesce(g.full_name, '') ilike '%' || v_search || '%'
      or coalesce(g.phone, '') ilike '%' || v_search || '%'
      or coalesce(ce.class_name, '') ilike '%' || v_search || '%'
      or coalesce(ce.section_name, '') ilike '%' || v_search || '%'
    )
  order by s.created_at desc
  limit v_limit
  offset v_offset;
end;
$function$;

revoke all on function public.search_school_students(uuid, text, integer, integer) from public;
grant execute on function public.search_school_students(uuid, text, integer, integer) to authenticated;
