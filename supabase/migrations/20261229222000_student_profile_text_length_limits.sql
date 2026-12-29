-- Issue #265: bound free-text student profile fields at the privileged RPC boundary.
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
  v_existing boolean := false;
  v_settings jsonb := '{}'::jsonb;
  v_prefix text;
  v_student_code text;
  v_require_guardian boolean := false;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_student_id is not null then
    select exists(select 1 from people.students where school_id = p_school_id and id = p_student_id)
    into v_existing;
    if not v_existing and exists(select 1 from people.students where id = p_student_id) then
      raise exception 'Student not found in this school' using errcode = 'P0002';
    end if;
  end if;
  v_permission := case when v_existing then 'students.update' else 'students.create' end;
  if not private.has_school_permission(p_school_id, v_permission) then
    raise exception 'You do not have permission to save this student' using errcode = '42501';
  end if;
  select coalesce(settings, '{}'::jsonb) into v_settings from people.student_module_settings where school_id = p_school_id;
  if p_profile is null or jsonb_typeof(p_profile) <> 'object' then
    raise exception 'Student profile must be an object' using errcode = '22023';
  end if;
  if char_length(coalesce(p_profile->>'present_address','')) > 500
    or char_length(coalesce(p_profile->>'permanent_address','')) > 500
    or char_length(coalesce(p_profile->>'emergency_contact_name','')) > 120
    or char_length(coalesce(p_profile->>'emergency_contact_phone','')) > 32
    or char_length(coalesce(p_profile->>'previous_school','')) > 160
    or char_length(coalesce(p_profile->>'notes','')) > 4000
    or char_length(coalesce(p_profile->>'email','')) > 254
    or char_length(coalesce(p_profile->>'phone','')) > 32 then
    raise exception 'Student address, emergency contact, previous school, notes or contact fields exceed the allowed length' using errcode = '22023';
  end if;
  if nullif(btrim(coalesce(p_profile->>'first_name','')), '') is null then
    raise exception 'First name is required' using errcode = '22023';
  end if;
  v_student_code := nullif(upper(btrim(coalesce(p_profile->>'student_code',''))), '');
  if not v_existing then
    v_prefix := upper(regexp_replace(btrim(coalesce(v_settings->>'student_code_prefix','STU')), '[^A-Z0-9-]', '', 'g'));
    v_prefix := regexp_replace(coalesce(v_prefix, 'STU'), '-+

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
  v_require_guardian := coalesce((v_settings->>'require_guardian')::boolean, false);
  if v_require_guardian and not exists (
    select 1 from jsonb_array_elements(p_guardians) as guardian_item(value)
    where nullif(btrim(coalesce(value->>'full_name','')), '') is not null
  ) then
    raise exception 'At least one guardian is required by this school student setting' using errcode = '23514';
  end if;
  select count(*) into v_primary_count
  from jsonb_array_elements(p_guardians) as guardian_item(value)
  where coalesce((value->>'is_primary')::boolean, false);
  if v_primary_count > 1 then
    raise exception 'Only one primary guardian is allowed per student' using errcode = '22023';
  end if;

  if not v_existing then
    insert into people.students(
      id, school_id, student_code, first_name, last_name, date_of_birth, gender,
      admission_date, status, phone, email, blood_group, present_address,
      permanent_address, emergency_contact_name, emergency_contact_phone,
      previous_school, notes, photo_path
    )
    values (
      coalesce(p_student_id, gen_random_uuid()), p_school_id, v_student_code, btrim(p_profile->>'first_name'),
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
      emergency_contact_name = case when p_profile ? 'emergency_contact_name' then nullif(btrim(coalesce(p_profile->>'emergency_contact_name','')), '') else emergency_contact_name end,
      emergency_contact_phone = case when p_profile ? 'emergency_contact_phone' then nullif(btrim(coalesce(p_profile->>'emergency_contact_phone','')), '') else emergency_contact_phone end,
      previous_school = nullif(btrim(coalesce(p_profile->>'previous_school','')), ''),
      notes = case when p_profile ? 'notes' then nullif(btrim(coalesce(p_profile->>'notes','')), '') else notes end,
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
          occupation = case when v_guardian ? 'occupation' then nullif(btrim(coalesce(v_guardian->>'occupation','')), '') else occupation end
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
