-- Issue #77: expose only an explicit student profile projection and gate sensitive fields.
insert into identity.permissions(permission_key, description)
values ('students.profile.sensitive.view', 'View emergency contacts and internal student notes')
on conflict (permission_key) do update set description = excluded.description;

insert into identity.role_permissions(role_id, permission_id)
select r.id, p.id
from identity.roles r
join identity.permissions p on p.permission_key = 'students.profile.sensitive.view'
where r.is_system = true and r.name = 'Owner'
on conflict do nothing;

create or replace function public.get_school_student_profile(p_school_id uuid, p_student_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_result jsonb;
  v_can_sensitive boolean;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'students.view') then
    raise exception 'You do not have permission to view this student' using errcode = '42501';
  end if;
  v_can_sensitive := private.has_school_permission(p_school_id, 'students.profile.sensitive.view');

  select jsonb_build_object(
    'student', jsonb_build_object(
      'id', s.id,
      'student_code', s.student_code,
      'first_name', s.first_name,
      'last_name', s.last_name,
      'date_of_birth', s.date_of_birth,
      'gender', s.gender,
      'admission_date', s.admission_date,
      'status', s.status,
      'phone', s.phone,
      'email', s.email,
      'blood_group', s.blood_group,
      'photo_path', s.photo_path,
      'present_address', s.present_address,
      'permanent_address', s.permanent_address,
      'emergency_contact_name', case when v_can_sensitive then s.emergency_contact_name else null end,
      'emergency_contact_phone', case when v_can_sensitive then s.emergency_contact_phone else null end,
      'previous_school', s.previous_school,
      'notes', case when v_can_sensitive then s.notes else null end,
      'class_name', ce.class_name,
      'section_name', ce.section_name
    ),
    'guardians', coalesce((
      select jsonb_agg(jsonb_build_object(
        'full_name', g.full_name,
        'phone', g.phone,
        'email', g.email,
        'occupation', case when v_can_sensitive then g.occupation else null end,
        'relationship', sg.relationship,
        'is_primary', sg.is_primary
      ) order by sg.is_primary desc nulls last)
      from people.student_guardians sg
      join people.guardians g on g.school_id = sg.school_id and g.id = sg.guardian_id
      where sg.school_id = s.school_id and sg.student_id = s.id
    ), '[]'::jsonb),
    'documents', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'document_type', d.document_type, 'file_name', d.file_name,
        'storage_path', d.storage_path, 'mime_type', d.mime_type,
        'file_size', d.file_size, 'created_at', d.created_at
      ) order by d.created_at desc)
      from people.student_documents d
      where d.school_id = s.school_id and d.student_id = s.id
    ), '[]'::jsonb),
    'enrollments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'roll_number', e.roll_number, 'status', e.enrollment_status,
        'enrolled_at', e.enrolled_at, 'session_id', e.session_id,
        'class_name', c.name, 'section_name', sec.name
      ) order by e.enrolled_at desc)
      from people.student_enrollments e
      left join academics.classes c on c.school_id = e.school_id and c.id = e.class_id
      left join academics.sections sec on sec.school_id = e.school_id and sec.id = e.section_id
      where e.school_id = s.school_id and e.student_id = s.id
    ), '[]'::jsonb)
  )
  into v_result
  from people.students s
  left join lateral (
    select cl.name as class_name, se.name as section_name
    from people.student_enrollments en
    join academics.classes cl on cl.school_id = en.school_id and cl.id = en.class_id
    left join academics.sections se on se.school_id = en.school_id and se.id = en.section_id
    where en.school_id = s.school_id and en.student_id = s.id and en.enrollment_status = 'active'
    order by en.enrolled_at desc nulls last
    limit 1
  ) ce on true
  where s.school_id = p_school_id and s.id = p_student_id;

  if v_result is null then raise exception 'Student not found' using errcode = 'P0002'; end if;
  return v_result;
end
$function$;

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

revoke all on function public.get_school_student_profile(uuid,uuid) from public, anon;
grant execute on function public.get_school_student_profile(uuid,uuid) to authenticated;
revoke all on function public.save_school_student(uuid,uuid,jsonb,jsonb) from public, anon;
grant execute on function public.save_school_student(uuid,uuid,jsonb,jsonb) to authenticated;
