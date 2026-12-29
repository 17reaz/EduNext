-- Issue #88: enforce active student and class/section consistency for enrollments.
create or replace function private.validate_student_enrollment_integrity()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_student_status text;
  v_section_class_id uuid;
begin
  select s.status into v_student_status
  from people.students s
  where s.school_id = new.school_id and s.id = new.student_id
  for share;
  if not found then
    raise exception 'Student does not belong to this school' using errcode = '23503';
  end if;
  if lower(coalesce(v_student_status, '')) <> 'active' then
    raise exception 'Only active students can be enrolled' using errcode = '23514';
  end if;

  perform 1 from academics.academic_sessions a
  where a.school_id = new.school_id and a.id = new.session_id
  for share;
  if not found then
    raise exception 'Academic session does not belong to this school' using errcode = '23503';
  end if;

  perform 1 from academics.classes c
  where c.school_id = new.school_id and c.id = new.class_id
  for share;
  if not found then
    raise exception 'Class does not belong to this school' using errcode = '23503';
  end if;

  if new.section_id is not null then
    select s.class_id into v_section_class_id
    from academics.sections s
    where s.school_id = new.school_id and s.id = new.section_id
    for share;
    if not found then
      raise exception 'Section does not belong to this school' using errcode = '23503';
    end if;
    if v_section_class_id <> new.class_id then
      raise exception 'Selected section does not belong to the selected class' using errcode = '23514';
    end if;
  end if;

  return new;
end
$function$;

drop trigger if exists student_enrollments_validate_integrity on people.student_enrollments;
create trigger student_enrollments_validate_integrity
before insert or update of school_id, student_id, session_id, class_id, section_id
on people.student_enrollments
for each row
execute function private.validate_student_enrollment_integrity();

revoke all on function private.validate_student_enrollment_integrity() from public, anon, authenticated;
