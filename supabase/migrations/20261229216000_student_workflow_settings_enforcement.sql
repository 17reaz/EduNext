-- Issue #283: make persisted student workflow settings effective.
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
$$;, '');
    if v_prefix = '' then v_prefix := 'STU'; end if;
    if v_student_code is null then
      v_student_code := to_char(current_date,'YYYYMM') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
    end if;
    if left(v_student_code, char_length(v_prefix) + 1) <> v_prefix || '-' then
      v_student_code := v_prefix || '-' || v_student_code;
    end if;
  elsif v_student_code is null then
    raise exception 'Student ID is required' using errcode = '22023';
  end if;
  if char_length(v_student_code) > 50
     or char_length(btrim(p_profile->>'first_name')) > 100
     or char_length(btrim(coalesce(p_profile->>'last_name',''))) > 100 then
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

  if not v_existing then
    insert into people.students(
      id, school_id, student_code, first_name, last_name, date_of_birth, gender,
      admission_date, status, phone, email, blood_group, present_address,
      permanent_address, emergency_contact_name, emergency_contact_phone,
      previous_school, notes, photo_path
    )
    values (
      coalesce(p_student_id, gen_random_uuid()), p_school_id, btrim(p_profile->>'student_code'), btrim(p_profile->>'first_name'),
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

create or replace function private.guard_student_workflow_state()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_status_field text := tg_argv[0]; v_actor_field text := tg_argv[1]; v_time_field text := tg_argv[2];
  v_requester_field text := tg_argv[3]; v_note_field text := tg_argv[4]; v_default_status text := tg_argv[5];
  v_allowed_states text[] := string_to_array(tg_argv[6], ',');
  v_old jsonb; v_new jsonb; v_patch jsonb := '{}'::jsonb; v_status text; v_auto_verify boolean := false;
begin
  v_new := to_jsonb(new);
  if tg_op = 'INSERT' then
    if tg_table_name = 'student_sibling_links' then
      select coalesce((settings->>'allow_sibling_self_link')::boolean, false) into v_auto_verify
      from people.student_module_settings where school_id = new.school_id;
      if v_auto_verify then
        v_patch := jsonb_build_object(v_status_field, 'verified', v_actor_field, auth.uid(), v_time_field, now());
      else
        v_patch := jsonb_build_object(v_status_field, v_default_status, v_actor_field, null, v_time_field, null);
      end if;
    else
      v_patch := jsonb_build_object(v_status_field, v_default_status, v_actor_field, null, v_time_field, null);
    end if;
    if v_requester_field <> '' then v_patch := v_patch || jsonb_build_object(v_requester_field, auth.uid()); end if;
    if v_note_field <> '' then v_patch := v_patch || jsonb_build_object(v_note_field, null); end if;
    new := jsonb_populate_record(new, v_patch);
    return new;
  end if;
  v_old := to_jsonb(old);
  if current_setting('app.student_workflow_action', true) <> 'review' then
    v_patch := jsonb_build_object(v_status_field, v_old -> v_status_field, v_actor_field, v_old -> v_actor_field, v_time_field, v_old -> v_time_field);
    if v_requester_field <> '' then v_patch := v_patch || jsonb_build_object(v_requester_field, v_old -> v_requester_field); end if;
    if v_note_field <> '' then v_patch := v_patch || jsonb_build_object(v_note_field, v_old -> v_note_field); end if;
    new := jsonb_populate_record(new, v_patch);
    return new;
  end if;
  v_status := v_new ->> v_status_field;
  if v_status is distinct from v_old ->> v_status_field then
    if not (v_status = any(v_allowed_states)) then raise exception 'Unsupported student workflow state: %', v_status using errcode = '22023'; end if;
    v_patch := jsonb_build_object(v_actor_field, auth.uid(), v_time_field, now());
  else
    v_patch := jsonb_build_object(v_actor_field, v_old -> v_actor_field, v_time_field, v_old -> v_time_field);
  end if;
  if v_requester_field <> '' then v_patch := v_patch || jsonb_build_object(v_requester_field, v_old -> v_requester_field); end if;
  new := jsonb_populate_record(new, v_patch);
  return new;
end
$function$;

create or replace function private.apply_student_diary_default_visibility()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare v_default_visibility text;
begin
  if nullif(btrim(coalesce(new.visibility,'')), '') is null then
    select settings->>'default_diary_visibility' into v_default_visibility
    from people.student_module_settings where school_id = new.school_id;
    if v_default_visibility not in ('staff','student','parent') then v_default_visibility := 'staff'; end if;
    new.visibility := coalesce(v_default_visibility, 'staff');
  end if;
  return new;
end
$function$;

drop trigger if exists student_diary_default_visibility on people.student_diary_entries;
create trigger student_diary_default_visibility before insert on people.student_diary_entries
for each row execute function private.apply_student_diary_default_visibility();
revoke all on function private.apply_student_diary_default_visibility() from public, anon, authenticated;

update people.student_module_settings set settings = settings - 'require_enrollment' where settings ? 'require_enrollment';

revoke all on function public.save_school_student(uuid,uuid,jsonb,jsonb) from public, anon;
grant execute on function public.save_school_student(uuid,uuid,jsonb,jsonb) to authenticated;
revoke all on function private.guard_student_workflow_state() from public, anon, authenticated;


-- Enforce required guardian links at transaction commit so the atomic student+guardian RPC can succeed.
create or replace function private.enforce_required_student_guardian()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_school_id uuid;
  v_student_id uuid;
  v_required boolean;
begin
  if tg_table_name = 'students' then
    if tg_op = 'DELETE' then v_school_id := old.school_id; v_student_id := old.id;
    else v_school_id := new.school_id; v_student_id := new.id; end if;
  else
    if tg_op = 'DELETE' then v_school_id := old.school_id; v_student_id := old.student_id;
    else v_school_id := new.school_id; v_student_id := new.student_id; end if;
  end if;

  if not exists (select 1 from people.students where school_id = v_school_id and id = v_student_id) then
    return null;
  end if;
  select coalesce((settings->>'require_guardian')::boolean, false) into v_required
  from people.student_module_settings where school_id = v_school_id;
  if v_required and not exists (
    select 1 from people.student_guardians
    where school_id = v_school_id and student_id = v_student_id
  ) then
    raise exception 'At least one guardian is required by this school student setting' using errcode = '23514';
  end if;
  return null;
end
$function$;

drop trigger if exists students_require_guardian_deferred on people.students;
create constraint trigger students_require_guardian_deferred
after insert or update on people.students
deferrable initially deferred
for each row execute function private.enforce_required_student_guardian();

drop trigger if exists student_guardians_require_guardian_deferred on people.student_guardians;
create constraint trigger student_guardians_require_guardian_deferred
after insert or update or delete on people.student_guardians
deferrable initially deferred
for each row execute function private.enforce_required_student_guardian();

create or replace function private.validate_student_module_settings()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if coalesce((new.settings->>'require_guardian')::boolean, false) and exists (
    select 1 from people.students s
    where s.school_id = new.school_id
      and not exists (
        select 1 from people.student_guardians sg
        where sg.school_id = s.school_id and sg.student_id = s.id
      )
  ) then
    raise exception 'Cannot require guardians until every existing student has at least one guardian' using errcode = '23514';
  end if;
  if new.settings ? 'default_diary_visibility'
    and new.settings->>'default_diary_visibility' not in ('staff','student','parent') then
    raise exception 'Default diary visibility must be staff, student or parent' using errcode = '22023';
  end if;
  return new;
end
$function$;

drop trigger if exists student_module_settings_validate on people.student_module_settings;
create trigger student_module_settings_validate
before insert or update of settings on people.student_module_settings
for each row execute function private.validate_student_module_settings();

create or replace function private.apply_student_code_prefix()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_prefix text;
begin
  select upper(regexp_replace(btrim(coalesce(settings->>'student_code_prefix','STU')), '[^A-Z0-9-]', '', 'g'))
  into v_prefix
  from people.student_module_settings where school_id = new.school_id;
  v_prefix := regexp_replace(coalesce(v_prefix, 'STU'), '-+$', '');
  if v_prefix = '' then v_prefix := 'STU'; end if;
  if nullif(btrim(coalesce(new.student_code,'')), '') is null then
    new.student_code := to_char(current_date,'YYYYMM') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
  end if;
  new.student_code := upper(btrim(new.student_code));
  if left(new.student_code, char_length(v_prefix) + 1) <> v_prefix || '-' then
    new.student_code := v_prefix || '-' || upper(btrim(new.student_code));
  end if;
  if char_length(new.student_code) > 50 then
    raise exception 'Student ID exceeds the 50-character limit after applying the school prefix' using errcode = '22023';
  end if;
  return new;
end
$function$;

drop trigger if exists students_apply_school_code_prefix on people.students;
create trigger students_apply_school_code_prefix
before insert on people.students
for each row execute function private.apply_student_code_prefix();

revoke all on function private.enforce_required_student_guardian() from public, anon, authenticated;
revoke all on function private.validate_student_module_settings() from public, anon, authenticated;
revoke all on function private.apply_student_code_prefix() from public, anon, authenticated;
