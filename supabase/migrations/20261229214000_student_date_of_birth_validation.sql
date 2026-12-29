-- Issue #285: prevent future birth dates through every student write path.
create or replace function private.validate_student_date_of_birth()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.date_of_birth is not null and new.date_of_birth > current_date then
    raise exception 'Student date of birth cannot be in the future' using errcode = '22023';
  end if;
  return new;
end
$function$;

drop trigger if exists students_validate_date_of_birth on people.students;
create trigger students_validate_date_of_birth
before insert or update of date_of_birth
on people.students
for each row execute function private.validate_student_date_of_birth();

revoke all on function private.validate_student_date_of_birth() from public, anon, authenticated;
