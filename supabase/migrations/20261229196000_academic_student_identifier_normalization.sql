-- Issues #84, #85 and #87: normalize and uniquely constrain academic/student identifiers.
create or replace function private.normalize_academic_section_name()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.name := btrim(regexp_replace(coalesce(new.name, ''), '[[:space:]]+', ' ', 'g'));
  if new.name = '' or char_length(new.name) > 80 then
    raise exception 'Section name must contain 1 to 80 characters' using errcode = '22023';
  end if;
  return new;
end
$function$;

create or replace function private.normalize_academic_subject_code()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.code := nullif(upper(btrim(coalesce(new.code, ''))), '');
  if new.code is not null and char_length(new.code) > 32 then
    raise exception 'Subject code must not exceed 32 characters' using errcode = '22023';
  end if;
  return new;
end
$function$;

create or replace function private.normalize_student_email()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.email := nullif(lower(btrim(coalesce(new.email, ''))), '');
  if new.email is not null and (
    char_length(new.email) > 254
    or new.email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ) then
    raise exception 'Student email must be a valid address of at most 254 characters' using errcode = '22023';
  end if;
  return new;
end
$function$;

drop trigger if exists academic_sections_normalize_name on academics.sections;
create trigger academic_sections_normalize_name
before insert or update of name on academics.sections
for each row execute function private.normalize_academic_section_name();

drop trigger if exists academic_subjects_normalize_code on academics.subjects;
create trigger academic_subjects_normalize_code
before insert or update of code on academics.subjects
for each row execute function private.normalize_academic_subject_code();

drop trigger if exists students_normalize_email on people.students;
create trigger students_normalize_email
before insert or update of email on people.students
for each row execute function private.normalize_student_email();

update academics.sections
set name = btrim(regexp_replace(name, '[[:space:]]+', ' ', 'g'))
where name is distinct from btrim(regexp_replace(name, '[[:space:]]+', ' ', 'g'));

update academics.subjects
set code = nullif(upper(btrim(code)), '')
where code is not null and code is distinct from nullif(upper(btrim(code)), '');

update people.students
set email = nullif(lower(btrim(email)), '')
where email is not null and email is distinct from nullif(lower(btrim(email)), '');

create unique index if not exists academic_sections_school_class_name_ci_uidx
  on academics.sections (school_id, class_id, lower(btrim(name)));
create unique index if not exists academic_subjects_school_code_ci_uidx
  on academics.subjects (school_id, upper(code)) where code is not null;

alter table people.students
  add constraint students_email_format_and_length
  check (email is null or (
    char_length(email) <= 254
    and email = lower(btrim(email))
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  )) not valid;

revoke all on function private.normalize_academic_section_name() from public, anon, authenticated;
revoke all on function private.normalize_academic_subject_code() from public, anon, authenticated;
revoke all on function private.normalize_student_email() from public, anon, authenticated;
