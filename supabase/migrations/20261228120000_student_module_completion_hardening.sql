-- Student module hardening: normalize and validate profiles, keep guardian links clean,
-- enforce enrollment integrity, and make private-file replacement/deletion auditable.

update people.students
set email = nullif(lower(btrim(email)), ''),
    phone = nullif(btrim(phone), ''),
    status = case lower(btrim(coalesce(status, 'active')))
      when 'active' then 'active'
      when 'inactive' then 'inactive'
      when 'transferred' then 'transferred'
      when 'graduated' then 'graduated'
      else 'inactive'
    end,
    gender = case lower(btrim(coalesce(gender, '')))
      when 'male' then 'male' when 'm' then 'male'
      when 'female' then 'female' when 'f' then 'female'
      when 'other' then 'other'
      else null
    end,
    blood_group = case upper(replace(btrim(coalesce(blood_group, '')), ' ', ''))
      when 'A+' then 'A+' when 'A-' then 'A-'
      when 'B+' then 'B+' when 'B-' then 'B-'
      when 'AB+' then 'AB+' when 'AB-' then 'AB-'
      when 'O+' then 'O+' when 'O-' then 'O-'
      else null
    end,
    date_of_birth = case when date_of_birth > current_date then null else date_of_birth end,
    admission_date = case
      when date_of_birth is not null and admission_date < date_of_birth then null
      else admission_date
    end;

-- Older RPC versions accepted arbitrary email text. Clear invalid legacy values
-- before validating the new format constraint so this migration remains replayable.
update people.students
set email = null
where email is not null
  and email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}
set full_name = btrim(full_name),
    email = nullif(lower(btrim(email)), ''),
    phone = nullif(btrim(phone), ''),
    occupation = nullif(btrim(occupation), '');

-- Preserve one primary guardian per student before adding the uniqueness guarantee.
with ranked as (
  select ctid,
         row_number() over (
           partition by school_id, student_id
           order by is_primary desc nulls last, guardian_id
         ) as position
  from people.student_guardians
)
update people.student_guardians sg
set is_primary = false
from ranked r
where sg.ctid = r.ctid and r.position > 1 and coalesce(sg.is_primary, false);

create unique index if not exists student_guardians_one_primary_per_student
  on people.student_guardians (school_id, student_id)
  where is_primary is true;

create index if not exists students_school_name_search_idx
  on people.students (school_id, lower(first_name), lower(coalesce(last_name, '')));
create index if not exists students_school_code_search_idx
  on people.students (school_id, lower(student_code));

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'students_status_allowed_check') then
    alter table people.students add constraint students_status_allowed_check
      check (status in ('active','inactive','transferred','graduated')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'students_gender_allowed_check') then
    alter table people.students add constraint students_gender_allowed_check
      check (gender is null or gender in ('male','female','other')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'students_blood_group_allowed_check') then
    alter table people.students add constraint students_blood_group_allowed_check
      check (blood_group is null or blood_group in ('A+','A-','B+','B-','AB+','AB-','O+','O-')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'students_admission_after_birth_check') then
    alter table people.students add constraint students_admission_after_birth_check
      check (date_of_birth is null or admission_date is null or admission_date >= date_of_birth) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'students_email_format_check') then
    alter table people.students add constraint students_email_format_check
      check (email is null or email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$') not valid;
  end if;
end $$;

alter table people.students validate constraint students_status_allowed_check;
alter table people.students validate constraint students_gender_allowed_check;
alter table people.students validate constraint students_blood_group_allowed_check;
alter table people.students validate constraint students_admission_after_birth_check;
alter table people.students validate constraint students_email_format_check;

create or replace function public.save_school_student(
  p_school_id uuid,
  p_student_id uuid,
  p_profile jsonb,
  p_guardians jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_guardian jsonb;
  v_guardian_id uuid;
  v_permission text;
  v_email text;
  v_status text;
  v_gender text;
  v_blood_group text;
  v_dob date;
  v_admission_date date;
  v_phone text;
  v_primary_count integer := 0;
  v_old_guardian_ids uuid[];
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  v_permission := case when p_student_id is null then 'students.create' else 'students.update' end;
  if not private.has_school_permission(p_school_id, v_permission) then
    raise exception 'You do not have permission to save this student' using errcode = '42501';
  end if;
  if p_profile is null or jsonb_typeof(p_profile) <> 'object' then
    raise exception 'Student profile must be an object' using errcode = '22023';
  end if;
  if nullif(btrim(coalesce(p_profile->>'student_code','')), '') is null
     or nullif(btrim(coalesce(p_profile->>'first_name','')), '') is null then
    raise exception 'Student ID and first name are required' using errcode = '22023';
  end if;
  if length(btrim(p_profile->>'student_code')) > 50
     or length(btrim(p_profile->>'first_name')) > 100
     or length(btrim(coalesce(p_profile->>'last_name',''))) > 100 then
    raise exception 'Student ID and name fields exceed the allowed length' using errcode = '22023';
  end if;

  v_email := nullif(lower(btrim(coalesce(p_profile->>'email',''))), '');
  if v_email is not null and (length(v_email) > 254 or v_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$') then
    raise exception 'Enter a valid student email address' using errcode = '22023';
  end if;
  v_phone := nullif(btrim(coalesce(p_profile->>'phone','')), '');
  if v_phone is not null and length(v_phone) > 30 then
    raise exception 'Student phone number is too long' using errcode = '22023';
  end if;

  v_status := lower(coalesce(nullif(btrim(p_profile->>'status'), ''), 'active'));
  if v_status not in ('active','inactive','transferred','graduated') then
    raise exception 'Invalid student status' using errcode = '22023';
  end if;
  v_gender := nullif(lower(btrim(coalesce(p_profile->>'gender',''))), '');
  if v_gender not in ('male','female','other') then
    if v_gender is not null then raise exception 'Invalid student gender' using errcode = '22023'; end if;
  end if;
  v_blood_group := nullif(upper(replace(btrim(coalesce(p_profile->>'blood_group','')), ' ', '')), '');
  if v_blood_group not in ('A+','A-','B+','B-','AB+','AB-','O+','O-') then
    if v_blood_group is not null then raise exception 'Invalid blood group' using errcode = '22023'; end if;
  end if;

  v_dob := nullif(p_profile->>'date_of_birth','')::date;
  v_admission_date := nullif(p_profile->>'admission_date','')::date;
  if v_dob is not null and v_dob > current_date then
    raise exception 'Date of birth cannot be in the future' using errcode = '22023';
  end if;
  if v_dob is not null and v_admission_date is not null and v_admission_date < v_dob then
    raise exception 'Admission date cannot be earlier than date of birth' using errcode = '22023';
  end if;

  if p_guardians is null or jsonb_typeof(p_guardians) <> 'array' then
    raise exception 'Guardians must be supplied as a list' using errcode = '22023';
  end if;
  select count(*) into v_primary_count
  from jsonb_array_elements(p_guardians) as guardian_item(value)
  where coalesce((value->>'is_primary')::boolean, false);
  if v_primary_count > 1 then
    raise exception 'Only one primary guardian is allowed per student' using errcode = '22023';
  end if;

  if p_student_id is null then
    insert into people.students(
      school_id, student_code, first_name, last_name, date_of_birth, gender,
      admission_date, status, phone, email, blood_group, present_address,
      permanent_address, emergency_contact_name, emergency_contact_phone,
      previous_school, notes, photo_path
    )
    values (
      p_school_id, btrim(p_profile->>'student_code'), btrim(p_profile->>'first_name'),
      nullif(btrim(coalesce(p_profile->>'last_name','')), ''), v_dob, v_gender,
      v_admission_date, v_status, v_phone, v_email, v_blood_group,
      nullif(btrim(coalesce(p_profile->>'present_address','')), ''),
      nullif(btrim(coalesce(p_profile->>'permanent_address','')), ''),
      nullif(btrim(coalesce(p_profile->>'emergency_contact_name','')), ''),
      nullif(btrim(coalesce(p_profile->>'emergency_contact_phone','')), ''),
      nullif(btrim(coalesce(p_profile->>'previous_school','')), ''),
      nullif(btrim(coalesce(p_profile->>'notes','')), ''),
      nullif(btrim(coalesce(p_profile->>'photo_path','')), '')
    )
    returning id into v_id;
  else
    select array_agg(guardian_id) into v_old_guardian_ids
    from people.student_guardians
    where school_id = p_school_id and student_id = p_student_id;

    update people.students set
      student_code = btrim(p_profile->>'student_code'),
      first_name = btrim(p_profile->>'first_name'),
      last_name = nullif(btrim(coalesce(p_profile->>'last_name','')), ''),
      date_of_birth = v_dob, gender = v_gender, admission_date = v_admission_date,
      status = v_status, phone = v_phone, email = v_email, blood_group = v_blood_group,
      present_address = nullif(btrim(coalesce(p_profile->>'present_address','')), ''),
      permanent_address = nullif(btrim(coalesce(p_profile->>'permanent_address','')), ''),
      emergency_contact_name = nullif(btrim(coalesce(p_profile->>'emergency_contact_name','')), ''),
      emergency_contact_phone = nullif(btrim(coalesce(p_profile->>'emergency_contact_phone','')), ''),
      previous_school = nullif(btrim(coalesce(p_profile->>'previous_school','')), ''),
      notes = nullif(btrim(coalesce(p_profile->>'notes','')), ''),
      photo_path = coalesce(nullif(btrim(coalesce(p_profile->>'photo_path','')), ''), photo_path)
    where school_id = p_school_id and id = p_student_id
    returning id into v_id;
    if v_id is null then raise exception 'Student not found in this school' using errcode = 'P0002'; end if;
    delete from people.student_guardians where school_id = p_school_id and student_id = v_id;
  end if;

  for v_guardian in select value from jsonb_array_elements(p_guardians)
  loop
    if nullif(btrim(coalesce(v_guardian->>'full_name','')), '') is not null then
      if length(btrim(v_guardian->>'full_name')) > 150
         or length(btrim(coalesce(v_guardian->>'phone',''))) > 30
         or length(btrim(coalesce(v_guardian->>'email',''))) > 254 then
        raise exception 'Guardian details exceed the allowed length' using errcode = '22023';
      end if;
      if nullif(btrim(coalesce(v_guardian->>'email','')), '') is not null
         and btrim(v_guardian->>'email') !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' then
        raise exception 'Enter a valid guardian email address' using errcode = '22023';
      end if;

      v_email := nullif(lower(btrim(coalesce(v_guardian->>'email',''))), '');
      v_phone := nullif(btrim(coalesce(v_guardian->>'phone','')), '');
      v_guardian_id := null;

      select g.id into v_guardian_id
      from people.guardians g
      where g.school_id = p_school_id
        and (
          (v_email is not null and lower(g.email) = v_email)
          or (v_phone is not null and regexp_replace(coalesce(g.phone,''), '[^0-9]', '', 'g') = regexp_replace(v_phone, '[^0-9]', '', 'g'))
          or (v_email is null and v_phone is null and lower(g.full_name) = lower(btrim(v_guardian->>'full_name')))
        )
      order by case when v_email is not null and lower(g.email) = v_email then 0
                    when v_phone is not null and regexp_replace(coalesce(g.phone,''), '[^0-9]', '', 'g') = regexp_replace(v_phone, '[^0-9]', '', 'g') then 1
                    else 2 end
      limit 1
      for update;

      if v_guardian_id is null then
        insert into people.guardians(school_id, full_name, phone, email, occupation)
        values (
          p_school_id, btrim(v_guardian->>'full_name'), v_phone, v_email,
          nullif(btrim(coalesce(v_guardian->>'occupation','')), '')
        ) returning id into v_guardian_id;
      else
        update people.guardians set
          full_name = btrim(v_guardian->>'full_name'),
          phone = coalesce(v_phone, phone),
          email = coalesce(v_email, email),
          occupation = nullif(btrim(coalesce(v_guardian->>'occupation','')), '')
        where school_id = p_school_id and id = v_guardian_id;
      end if;

      insert into people.student_guardians(school_id, student_id, guardian_id, relationship, is_primary)
      values (
        p_school_id, v_id, v_guardian_id,
        nullif(btrim(coalesce(v_guardian->>'relationship','')), ''),
        coalesce((v_guardian->>'is_primary')::boolean, false)
      );
    end if;
  end loop;

  delete from people.guardians g
  where g.school_id = p_school_id
    and not exists (
      select 1 from people.student_guardians sg
      where sg.school_id = g.school_id and sg.guardian_id = g.id
    );

  return v_id;
exception
  when unique_violation then
    raise exception 'This student ID or guardian relationship is already in use' using errcode = '23505';
end;
$$;

revoke all on function public.save_school_student(uuid,uuid,jsonb,jsonb) from public, anon;
grant execute on function public.save_school_student(uuid,uuid,jsonb,jsonb) to authenticated;

create or replace function public.set_school_student_photo(
  p_school_id uuid,
  p_student_id uuid,
  p_photo_path text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'students.update') then
    raise exception 'You do not have permission to update student photos' using errcode = '42501';
  end if;
  if p_photo_path is null
     or p_photo_path not like p_school_id::text || '/' || p_student_id::text || '/profile/%' then
    raise exception 'Invalid student photo path' using errcode = '22023';
  end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'student-files' and name = p_photo_path
      and owner_id = auth.uid()::text
  ) then
    raise exception 'Uploaded student photo was not found or is not owned by the current user' using errcode = 'P0002';
  end if;

  perform 1 from people.students
  where school_id = p_school_id and id = p_student_id
  for update;
  if not found then raise exception 'Student not found' using errcode = 'P0002'; end if;

  update people.students set photo_path = p_photo_path
  where school_id = p_school_id and id = p_student_id;
end;
$$;
revoke all on function public.set_school_student_photo(uuid,uuid,text) from public, anon;
grant execute on function public.set_school_student_photo(uuid,uuid,text) to authenticated;

create or replace function public.delete_student_document(
  p_school_id uuid,
  p_student_id uuid,
  p_document_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_path text;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'students.update') then
    raise exception 'You do not have permission to delete student documents' using errcode = '42501';
  end if;
  select storage_path into v_path
  from people.student_documents
  where school_id = p_school_id and student_id = p_student_id and id = p_document_id
  for update;
  if not found then raise exception 'Student document not found' using errcode = 'P0002'; end if;

-- The client removes the object through the Storage API; this RPC removes its metadata.
  delete from people.student_documents
  where school_id = p_school_id and student_id = p_student_id and id = p_document_id;
end;
$$;
revoke all on function public.delete_student_document(uuid,uuid,uuid) from public, anon;
grant execute on function public.delete_student_document(uuid,uuid,uuid) to authenticated;


-- Guard class enrollment at the database boundary, not only in the UI.
create or replace function private.validate_student_enrollment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if coalesce(new.enrollment_status, 'active') = 'active' then
    perform pg_advisory_xact_lock(
      hashtextextended(new.school_id::text || ':' || new.student_id::text || ':' || new.session_id::text, 0)
    );

    if not exists (
      select 1 from people.students s
      where s.school_id = new.school_id and s.id = new.student_id and s.status = 'active'
    ) then
      raise exception 'Only active students can be enrolled' using errcode = '23514';
    end if;
    if not exists (
      select 1 from academics.academic_sessions a
      where a.school_id = new.school_id and a.id = new.session_id
    ) then
      raise exception 'Academic session does not belong to this school' using errcode = '23503';
    end if;
    if not exists (
      select 1 from academics.classes c
      where c.school_id = new.school_id and c.id = new.class_id
    ) then
      raise exception 'Class does not belong to this school' using errcode = '23503';
    end if;
    if not exists (
      select 1 from academics.sections sec
      where sec.school_id = new.school_id and sec.id = new.section_id and sec.class_id = new.class_id
    ) then
      raise exception 'Section does not belong to the selected class and school' using errcode = '23503';
    end if;
    if exists (
      select 1 from people.student_enrollments e
      where e.school_id = new.school_id
        and e.student_id = new.student_id
        and e.session_id = new.session_id
        and e.enrollment_status = 'active'
        and e.id <> new.id
    ) then
      raise exception 'Student already has an active enrollment in this academic session' using errcode = '23505';
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists student_enrollments_integrity_guard on people.student_enrollments;
create trigger student_enrollments_integrity_guard
before insert or update of school_id, student_id, session_id, class_id, section_id, enrollment_status
on people.student_enrollments
for each row execute function private.validate_student_enrollment();

-- A converted applicant may only reference a student in the same school.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'admission' and table_name = 'applicants'
      and column_name = 'converted_student_id'
  ) then
    update admission.applicants a
    set converted_student_id = null
    where a.converted_student_id is not null
      and not exists (
        select 1 from people.students s
        where s.school_id = a.school_id and s.id = a.converted_student_id
      );

    if not exists (
      select 1 from pg_constraint
      where conname = 'admission_applicants_converted_student_fk'
    ) then
      alter table admission.applicants
        add constraint admission_applicants_converted_student_fk
        foreign key (school_id, converted_student_id)
        references people.students (school_id, id)
        on delete restrict not valid;
    end if;
    alter table admission.applicants
      validate constraint admission_applicants_converted_student_fk;
  end if;
end $$;
;

update people.guardians
set full_name = btrim(full_name),
    email = nullif(lower(btrim(email)), ''),
    phone = nullif(btrim(phone), ''),
    occupation = nullif(btrim(occupation), '');

-- Preserve one primary guardian per student before adding the uniqueness guarantee.
with ranked as (
  select ctid,
         row_number() over (
           partition by school_id, student_id
           order by is_primary desc nulls last, guardian_id
         ) as position
  from people.student_guardians
)
update people.student_guardians sg
set is_primary = false
from ranked r
where sg.ctid = r.ctid and r.position > 1 and coalesce(sg.is_primary, false);

create unique index if not exists student_guardians_one_primary_per_student
  on people.student_guardians (school_id, student_id)
  where is_primary is true;

create index if not exists students_school_name_search_idx
  on people.students (school_id, lower(first_name), lower(coalesce(last_name, '')));
create index if not exists students_school_code_search_idx
  on people.students (school_id, lower(student_code));

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'students_status_allowed_check') then
    alter table people.students add constraint students_status_allowed_check
      check (status in ('active','inactive','transferred','graduated')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'students_gender_allowed_check') then
    alter table people.students add constraint students_gender_allowed_check
      check (gender is null or gender in ('male','female','other')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'students_blood_group_allowed_check') then
    alter table people.students add constraint students_blood_group_allowed_check
      check (blood_group is null or blood_group in ('A+','A-','B+','B-','AB+','AB-','O+','O-')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'students_admission_after_birth_check') then
    alter table people.students add constraint students_admission_after_birth_check
      check (date_of_birth is null or admission_date is null or admission_date >= date_of_birth) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'students_email_format_check') then
    alter table people.students add constraint students_email_format_check
      check (email is null or email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$') not valid;
  end if;
end $$;

alter table people.students validate constraint students_status_allowed_check;
alter table people.students validate constraint students_gender_allowed_check;
alter table people.students validate constraint students_blood_group_allowed_check;
alter table people.students validate constraint students_admission_after_birth_check;
alter table people.students validate constraint students_email_format_check;

create or replace function public.save_school_student(
  p_school_id uuid,
  p_student_id uuid,
  p_profile jsonb,
  p_guardians jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_guardian jsonb;
  v_guardian_id uuid;
  v_permission text;
  v_email text;
  v_status text;
  v_gender text;
  v_blood_group text;
  v_dob date;
  v_admission_date date;
  v_phone text;
  v_primary_count integer := 0;
  v_old_guardian_ids uuid[];
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  v_permission := case when p_student_id is null then 'students.create' else 'students.update' end;
  if not private.has_school_permission(p_school_id, v_permission) then
    raise exception 'You do not have permission to save this student' using errcode = '42501';
  end if;
  if p_profile is null or jsonb_typeof(p_profile) <> 'object' then
    raise exception 'Student profile must be an object' using errcode = '22023';
  end if;
  if nullif(btrim(coalesce(p_profile->>'student_code','')), '') is null
     or nullif(btrim(coalesce(p_profile->>'first_name','')), '') is null then
    raise exception 'Student ID and first name are required' using errcode = '22023';
  end if;
  if length(btrim(p_profile->>'student_code')) > 50
     or length(btrim(p_profile->>'first_name')) > 100
     or length(btrim(coalesce(p_profile->>'last_name',''))) > 100 then
    raise exception 'Student ID and name fields exceed the allowed length' using errcode = '22023';
  end if;

  v_email := nullif(lower(btrim(coalesce(p_profile->>'email',''))), '');
  if v_email is not null and (length(v_email) > 254 or v_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$') then
    raise exception 'Enter a valid student email address' using errcode = '22023';
  end if;
  v_phone := nullif(btrim(coalesce(p_profile->>'phone','')), '');
  if v_phone is not null and length(v_phone) > 30 then
    raise exception 'Student phone number is too long' using errcode = '22023';
  end if;

  v_status := lower(coalesce(nullif(btrim(p_profile->>'status'), ''), 'active'));
  if v_status not in ('active','inactive','transferred','graduated') then
    raise exception 'Invalid student status' using errcode = '22023';
  end if;
  v_gender := nullif(lower(btrim(coalesce(p_profile->>'gender',''))), '');
  if v_gender not in ('male','female','other') then
    if v_gender is not null then raise exception 'Invalid student gender' using errcode = '22023'; end if;
  end if;
  v_blood_group := nullif(upper(replace(btrim(coalesce(p_profile->>'blood_group','')), ' ', '')), '');
  if v_blood_group not in ('A+','A-','B+','B-','AB+','AB-','O+','O-') then
    if v_blood_group is not null then raise exception 'Invalid blood group' using errcode = '22023'; end if;
  end if;

  v_dob := nullif(p_profile->>'date_of_birth','')::date;
  v_admission_date := nullif(p_profile->>'admission_date','')::date;
  if v_dob is not null and v_dob > current_date then
    raise exception 'Date of birth cannot be in the future' using errcode = '22023';
  end if;
  if v_dob is not null and v_admission_date is not null and v_admission_date < v_dob then
    raise exception 'Admission date cannot be earlier than date of birth' using errcode = '22023';
  end if;

  if p_guardians is null or jsonb_typeof(p_guardians) <> 'array' then
    raise exception 'Guardians must be supplied as a list' using errcode = '22023';
  end if;
  select count(*) into v_primary_count
  from jsonb_array_elements(p_guardians) as guardian_item(value)
  where coalesce((value->>'is_primary')::boolean, false);
  if v_primary_count > 1 then
    raise exception 'Only one primary guardian is allowed per student' using errcode = '22023';
  end if;

  if p_student_id is null then
    insert into people.students(
      school_id, student_code, first_name, last_name, date_of_birth, gender,
      admission_date, status, phone, email, blood_group, present_address,
      permanent_address, emergency_contact_name, emergency_contact_phone,
      previous_school, notes, photo_path
    )
    values (
      p_school_id, btrim(p_profile->>'student_code'), btrim(p_profile->>'first_name'),
      nullif(btrim(coalesce(p_profile->>'last_name','')), ''), v_dob, v_gender,
      v_admission_date, v_status, v_phone, v_email, v_blood_group,
      nullif(btrim(coalesce(p_profile->>'present_address','')), ''),
      nullif(btrim(coalesce(p_profile->>'permanent_address','')), ''),
      nullif(btrim(coalesce(p_profile->>'emergency_contact_name','')), ''),
      nullif(btrim(coalesce(p_profile->>'emergency_contact_phone','')), ''),
      nullif(btrim(coalesce(p_profile->>'previous_school','')), ''),
      nullif(btrim(coalesce(p_profile->>'notes','')), ''),
      nullif(btrim(coalesce(p_profile->>'photo_path','')), '')
    )
    returning id into v_id;
  else
    select array_agg(guardian_id) into v_old_guardian_ids
    from people.student_guardians
    where school_id = p_school_id and student_id = p_student_id;

    update people.students set
      student_code = btrim(p_profile->>'student_code'),
      first_name = btrim(p_profile->>'first_name'),
      last_name = nullif(btrim(coalesce(p_profile->>'last_name','')), ''),
      date_of_birth = v_dob, gender = v_gender, admission_date = v_admission_date,
      status = v_status, phone = v_phone, email = v_email, blood_group = v_blood_group,
      present_address = nullif(btrim(coalesce(p_profile->>'present_address','')), ''),
      permanent_address = nullif(btrim(coalesce(p_profile->>'permanent_address','')), ''),
      emergency_contact_name = nullif(btrim(coalesce(p_profile->>'emergency_contact_name','')), ''),
      emergency_contact_phone = nullif(btrim(coalesce(p_profile->>'emergency_contact_phone','')), ''),
      previous_school = nullif(btrim(coalesce(p_profile->>'previous_school','')), ''),
      notes = nullif(btrim(coalesce(p_profile->>'notes','')), ''),
      photo_path = coalesce(nullif(btrim(coalesce(p_profile->>'photo_path','')), ''), photo_path)
    where school_id = p_school_id and id = p_student_id
    returning id into v_id;
    if v_id is null then raise exception 'Student not found in this school' using errcode = 'P0002'; end if;
    delete from people.student_guardians where school_id = p_school_id and student_id = v_id;
  end if;

  for v_guardian in select value from jsonb_array_elements(p_guardians)
  loop
    if nullif(btrim(coalesce(v_guardian->>'full_name','')), '') is not null then
      if length(btrim(v_guardian->>'full_name')) > 150
         or length(btrim(coalesce(v_guardian->>'phone',''))) > 30
         or length(btrim(coalesce(v_guardian->>'email',''))) > 254 then
        raise exception 'Guardian details exceed the allowed length' using errcode = '22023';
      end if;
      if nullif(btrim(coalesce(v_guardian->>'email','')), '') is not null
         and btrim(v_guardian->>'email') !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' then
        raise exception 'Enter a valid guardian email address' using errcode = '22023';
      end if;

      v_email := nullif(lower(btrim(coalesce(v_guardian->>'email',''))), '');
      v_phone := nullif(btrim(coalesce(v_guardian->>'phone','')), '');
      v_guardian_id := null;

      select g.id into v_guardian_id
      from people.guardians g
      where g.school_id = p_school_id
        and (
          (v_email is not null and lower(g.email) = v_email)
          or (v_phone is not null and regexp_replace(coalesce(g.phone,''), '[^0-9]', '', 'g') = regexp_replace(v_phone, '[^0-9]', '', 'g'))
          or (v_email is null and v_phone is null and lower(g.full_name) = lower(btrim(v_guardian->>'full_name')))
        )
      order by case when v_email is not null and lower(g.email) = v_email then 0
                    when v_phone is not null and regexp_replace(coalesce(g.phone,''), '[^0-9]', '', 'g') = regexp_replace(v_phone, '[^0-9]', '', 'g') then 1
                    else 2 end
      limit 1
      for update;

      if v_guardian_id is null then
        insert into people.guardians(school_id, full_name, phone, email, occupation)
        values (
          p_school_id, btrim(v_guardian->>'full_name'), v_phone, v_email,
          nullif(btrim(coalesce(v_guardian->>'occupation','')), '')
        ) returning id into v_guardian_id;
      else
        update people.guardians set
          full_name = btrim(v_guardian->>'full_name'),
          phone = coalesce(v_phone, phone),
          email = coalesce(v_email, email),
          occupation = nullif(btrim(coalesce(v_guardian->>'occupation','')), '')
        where school_id = p_school_id and id = v_guardian_id;
      end if;

      insert into people.student_guardians(school_id, student_id, guardian_id, relationship, is_primary)
      values (
        p_school_id, v_id, v_guardian_id,
        nullif(btrim(coalesce(v_guardian->>'relationship','')), ''),
        coalesce((v_guardian->>'is_primary')::boolean, false)
      );
    end if;
  end loop;

  delete from people.guardians g
  where g.school_id = p_school_id
    and not exists (
      select 1 from people.student_guardians sg
      where sg.school_id = g.school_id and sg.guardian_id = g.id
    );

  return v_id;
exception
  when unique_violation then
    raise exception 'This student ID or guardian relationship is already in use' using errcode = '23505';
end;
$$;

revoke all on function public.save_school_student(uuid,uuid,jsonb,jsonb) from public, anon;
grant execute on function public.save_school_student(uuid,uuid,jsonb,jsonb) to authenticated;

create or replace function public.set_school_student_photo(
  p_school_id uuid,
  p_student_id uuid,
  p_photo_path text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'students.update') then
    raise exception 'You do not have permission to update student photos' using errcode = '42501';
  end if;
  if p_photo_path is null
     or p_photo_path not like p_school_id::text || '/' || p_student_id::text || '/profile/%' then
    raise exception 'Invalid student photo path' using errcode = '22023';
  end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'student-files' and name = p_photo_path
      and owner_id = auth.uid()::text
  ) then
    raise exception 'Uploaded student photo was not found or is not owned by the current user' using errcode = 'P0002';
  end if;

  perform 1 from people.students
  where school_id = p_school_id and id = p_student_id
  for update;
  if not found then raise exception 'Student not found' using errcode = 'P0002'; end if;

  update people.students set photo_path = p_photo_path
  where school_id = p_school_id and id = p_student_id;
end;
$$;
revoke all on function public.set_school_student_photo(uuid,uuid,text) from public, anon;
grant execute on function public.set_school_student_photo(uuid,uuid,text) to authenticated;

create or replace function public.delete_student_document(
  p_school_id uuid,
  p_student_id uuid,
  p_document_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_path text;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'students.update') then
    raise exception 'You do not have permission to delete student documents' using errcode = '42501';
  end if;
  select storage_path into v_path
  from people.student_documents
  where school_id = p_school_id and student_id = p_student_id and id = p_document_id
  for update;
  if not found then raise exception 'Student document not found' using errcode = 'P0002'; end if;

-- The client removes the object through the Storage API; this RPC removes its metadata.
  delete from people.student_documents
  where school_id = p_school_id and student_id = p_student_id and id = p_document_id;
end;
$$;
revoke all on function public.delete_student_document(uuid,uuid,uuid) from public, anon;
grant execute on function public.delete_student_document(uuid,uuid,uuid) to authenticated;


-- Guard class enrollment at the database boundary, not only in the UI.
create or replace function private.validate_student_enrollment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if coalesce(new.enrollment_status, 'active') = 'active' then
    perform pg_advisory_xact_lock(
      hashtextextended(new.school_id::text || ':' || new.student_id::text || ':' || new.session_id::text, 0)
    );

    if not exists (
      select 1 from people.students s
      where s.school_id = new.school_id and s.id = new.student_id and s.status = 'active'
    ) then
      raise exception 'Only active students can be enrolled' using errcode = '23514';
    end if;
    if not exists (
      select 1 from academics.academic_sessions a
      where a.school_id = new.school_id and a.id = new.session_id
    ) then
      raise exception 'Academic session does not belong to this school' using errcode = '23503';
    end if;
    if not exists (
      select 1 from academics.classes c
      where c.school_id = new.school_id and c.id = new.class_id
    ) then
      raise exception 'Class does not belong to this school' using errcode = '23503';
    end if;
    if not exists (
      select 1 from academics.sections sec
      where sec.school_id = new.school_id and sec.id = new.section_id and sec.class_id = new.class_id
    ) then
      raise exception 'Section does not belong to the selected class and school' using errcode = '23503';
    end if;
    if exists (
      select 1 from people.student_enrollments e
      where e.school_id = new.school_id
        and e.student_id = new.student_id
        and e.session_id = new.session_id
        and e.enrollment_status = 'active'
        and e.id <> new.id
    ) then
      raise exception 'Student already has an active enrollment in this academic session' using errcode = '23505';
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists student_enrollments_integrity_guard on people.student_enrollments;
create trigger student_enrollments_integrity_guard
before insert or update of school_id, student_id, session_id, class_id, section_id, enrollment_status
on people.student_enrollments
for each row execute function private.validate_student_enrollment();

-- A converted applicant may only reference a student in the same school.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'admission' and table_name = 'applicants'
      and column_name = 'converted_student_id'
  ) then
    update admission.applicants a
    set converted_student_id = null
    where a.converted_student_id is not null
      and not exists (
        select 1 from people.students s
        where s.school_id = a.school_id and s.id = a.converted_student_id
      );

    if not exists (
      select 1 from pg_constraint
      where conname = 'admission_applicants_converted_student_fk'
    ) then
      alter table admission.applicants
        add constraint admission_applicants_converted_student_fk
        foreign key (school_id, converted_student_id)
        references people.students (school_id, id)
        on delete restrict not valid;
    end if;
    alter table admission.applicants
      validate constraint admission_applicants_converted_student_fk;
  end if;
end $$;
