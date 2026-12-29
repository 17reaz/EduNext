-- Issue #266: repair invalid legacy student/guardian emails on already-deployed databases.
update people.students
set email = null
where email is not null
  and email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$';

update people.guardians
set email = null
where email is not null
  and email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$';

do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'students_email_format_check'
      and conrelid = 'people.students'::regclass
      and not convalidated
  ) then
    alter table people.students validate constraint students_email_format_check;
  end if;
  if exists (
    select 1 from pg_constraint
    where conname = 'guardians_email_format_check'
      and conrelid = 'people.guardians'::regclass
      and not convalidated
  ) then
    alter table people.guardians validate constraint guardians_email_format_check;
  end if;
end
$$;
