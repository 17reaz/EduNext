-- Issue #62: indexed, tenant-scoped student directory search and pagination.
create index if not exists students_school_code_prefix_idx
  on people.students (school_id, lower(student_code) text_pattern_ops);
create index if not exists students_school_first_name_prefix_idx
  on people.students (school_id, lower(first_name) text_pattern_ops);
create index if not exists students_school_last_name_prefix_idx
  on people.students (school_id, lower(last_name) text_pattern_ops);
create index if not exists students_school_phone_prefix_idx
  on people.students (school_id, lower(phone) text_pattern_ops) where phone is not null;
create index if not exists guardians_school_name_prefix_idx
  on people.guardians (school_id, lower(full_name) text_pattern_ops);
create index if not exists guardians_school_phone_prefix_idx
  on people.guardians (school_id, lower(phone) text_pattern_ops) where phone is not null;
create index if not exists student_guardians_school_student_idx
  on people.student_guardians (school_id, student_id, guardian_id);

create or replace function public.search_school_students(
  p_school_id uuid,
  p_search text default null,
  p_limit integer default 50,
  p_offset integer default 0
) returns table (
  id uuid, student_code text, first_name text, last_name text,
  date_of_birth date, gender text, admission_date date, status text,
  phone text, email text, blood_group text, photo_path text,
  present_address text, permanent_address text,
  guardian_name text, guardian_phone text, class_name text, section_name text
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_term text := lower(btrim(coalesce(p_search, '')));
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'students.view') then
    raise exception 'You do not have permission to view students' using errcode = '42501';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'Page size must be between 1 and 100' using errcode = '22023';
  end if;
  if p_offset is null or p_offset < 0 or p_offset > 1000000 then
    raise exception 'Invalid student directory offset' using errcode = '22023';
  end if;
  if char_length(v_term) > 100 then
    raise exception 'Student search must not exceed 100 characters' using errcode = '22023';
  end if;

  return query
  select s.id, s.student_code, s.first_name, s.last_name, s.date_of_birth,
    s.gender, s.admission_date, s.status, s.phone, s.email, s.blood_group,
    s.photo_path, s.present_address, s.permanent_address,
    g.full_name, g.phone, ce.class_name, ce.section_name
  from people.students s
  left join lateral (
    select gd.full_name, gd.phone
    from people.student_guardians sg
    join people.guardians gd on gd.school_id = sg.school_id and gd.id = sg.guardian_id
    where sg.school_id = s.school_id and sg.student_id = s.id
    order by sg.is_primary desc nulls last, gd.full_name
    limit 1
  ) g on true
  left join lateral (
    select cl.name as class_name, se.name as section_name
    from people.student_enrollments en
    join academics.classes cl on cl.school_id = en.school_id and cl.id = en.class_id
    left join academics.sections se on se.school_id = en.school_id and se.id = en.section_id
    where en.school_id = s.school_id and en.student_id = s.id and en.enrollment_status = 'active'
    order by en.enrolled_at desc nulls last
    limit 1
  ) ce on true
  where s.school_id = p_school_id
    and (
      v_term = ''
      or lower(s.student_code) like v_term || '%'
      or lower(s.first_name) like v_term || '%'
      or lower(coalesce(s.last_name, '')) like v_term || '%'
      or lower(coalesce(s.phone, '')) like v_term || '%'
      or lower(coalesce(ce.class_name, '')) like v_term || '%'
      or exists (
        select 1
        from people.student_guardians sg
        join people.guardians gd on gd.school_id = sg.school_id and gd.id = sg.guardian_id
        where sg.school_id = s.school_id and sg.student_id = s.id
          and (
            lower(gd.full_name) like v_term || '%'
            or lower(coalesce(gd.phone, '')) like v_term || '%'
          )
      )
    )
  order by s.created_at desc, s.id desc
  limit p_limit offset p_offset;
end
$function$;

revoke all on function public.search_school_students(uuid, text, integer, integer) from public, anon;
grant execute on function public.search_school_students(uuid, text, integer, integer) to authenticated;
