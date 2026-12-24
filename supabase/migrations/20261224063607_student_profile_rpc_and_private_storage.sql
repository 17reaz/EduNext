create or replace function public.get_school_students(p_school_id uuid)
returns table (
  id uuid, student_code text, first_name text, last_name text,
  date_of_birth date, gender text, admission_date date, status text,
  phone text, email text, blood_group text, photo_path text,
  present_address text, permanent_address text,
  guardian_name text, guardian_phone text, class_name text, section_name text
)
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'students.view') then
    raise exception 'You do not have permission to view students';
  end if;
  return query
  select s.id, s.student_code, s.first_name, s.last_name, s.date_of_birth,
    s.gender, s.admission_date, s.status, s.phone, s.email, s.blood_group,
    s.photo_path, s.present_address, s.permanent_address,
    g.full_name, g.phone, ce.class_name, ce.section_name
  from people.students s
  left join lateral (
    select gd.full_name, gd.phone from people.student_guardians sg
    join people.guardians gd on gd.school_id=sg.school_id and gd.id=sg.guardian_id
    where sg.school_id=s.school_id and sg.student_id=s.id
    order by sg.is_primary desc nulls last, gd.full_name limit 1
  ) g on true
  left join lateral (
    select cl.name as class_name, se.name as section_name
    from people.student_enrollments en
    join academics.classes cl on cl.school_id=en.school_id and cl.id=en.class_id
    left join academics.sections se on se.school_id=en.school_id and se.id=en.section_id
    where en.school_id=s.school_id and en.student_id=s.id and en.enrollment_status='active'
    order by en.enrolled_at desc nulls last limit 1
  ) ce on true
  where s.school_id=p_school_id order by s.created_at desc;
end;
$$;

create or replace function public.save_school_student(
  p_school_id uuid, p_student_id uuid, p_profile jsonb, p_guardians jsonb default '[]'::jsonb
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_guardian jsonb; v_guardian_id uuid; v_permission text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  v_permission := case when p_student_id is null then 'students.create' else 'students.update' end;
  if not private.has_school_permission(p_school_id,v_permission) then raise exception 'You do not have permission to save this student'; end if;
  if nullif(pg_catalog.btrim(coalesce(p_profile->>'student_code','')),'') is null
    or nullif(pg_catalog.btrim(coalesce(p_profile->>'first_name','')),'') is null then
    raise exception 'Student ID and first name are required';
  end if;
  if p_student_id is null then
    insert into people.students(school_id,student_code,first_name,last_name,date_of_birth,gender,admission_date,status,phone,email,blood_group,present_address,permanent_address,emergency_contact_name,emergency_contact_phone,previous_school,notes,photo_path)
    values(p_school_id,pg_catalog.btrim(p_profile->>'student_code'),pg_catalog.btrim(p_profile->>'first_name'),
      nullif(pg_catalog.btrim(coalesce(p_profile->>'last_name','')),''),nullif(p_profile->>'date_of_birth','')::date,
      nullif(p_profile->>'gender',''),nullif(p_profile->>'admission_date','')::date,coalesce(nullif(p_profile->>'status',''),'active'),
      nullif(p_profile->>'phone',''),nullif(p_profile->>'email',''),nullif(p_profile->>'blood_group',''),
      nullif(p_profile->>'present_address',''),nullif(p_profile->>'permanent_address',''),
      nullif(p_profile->>'emergency_contact_name',''),nullif(p_profile->>'emergency_contact_phone',''),
      nullif(p_profile->>'previous_school',''),nullif(p_profile->>'notes',''),nullif(p_profile->>'photo_path',''))
    returning id into v_id;
  else
    update people.students set student_code=pg_catalog.btrim(p_profile->>'student_code'),
      first_name=pg_catalog.btrim(p_profile->>'first_name'),
      last_name=nullif(pg_catalog.btrim(coalesce(p_profile->>'last_name','')),''),
      date_of_birth=nullif(p_profile->>'date_of_birth','')::date,gender=nullif(p_profile->>'gender',''),
      admission_date=nullif(p_profile->>'admission_date','')::date,status=coalesce(nullif(p_profile->>'status',''),'active'),
      phone=nullif(p_profile->>'phone',''),email=nullif(p_profile->>'email',''),blood_group=nullif(p_profile->>'blood_group',''),
      present_address=nullif(p_profile->>'present_address',''),permanent_address=nullif(p_profile->>'permanent_address',''),
      emergency_contact_name=nullif(p_profile->>'emergency_contact_name',''),emergency_contact_phone=nullif(p_profile->>'emergency_contact_phone',''),
      previous_school=nullif(p_profile->>'previous_school',''),notes=nullif(p_profile->>'notes',''),
      photo_path=coalesce(nullif(p_profile->>'photo_path',''),photo_path)
    where id=p_student_id and school_id=p_school_id returning id into v_id;
    if v_id is null then raise exception 'Student not found in this school'; end if;
  end if;
  delete from people.student_guardians where school_id=p_school_id and student_id=v_id;
  if jsonb_typeof(coalesce(p_guardians,'[]'::jsonb))='array' then
    for v_guardian in select value from jsonb_array_elements(coalesce(p_guardians,'[]'::jsonb)) loop
      if nullif(pg_catalog.btrim(coalesce(v_guardian->>'full_name','')),'') is not null then
        insert into people.guardians(school_id,full_name,phone,email,occupation)
        values(p_school_id,pg_catalog.btrim(v_guardian->>'full_name'),nullif(v_guardian->>'phone',''),
          nullif(v_guardian->>'email',''),nullif(v_guardian->>'occupation','')) returning id into v_guardian_id;
        insert into people.student_guardians(school_id,student_id,guardian_id,relationship,is_primary)
        values(p_school_id,v_id,v_guardian_id,nullif(v_guardian->>'relationship',''),coalesce((v_guardian->>'is_primary')::boolean,false));
      end if;
    end loop;
  end if;
  return v_id;
exception when unique_violation then raise exception 'This student ID is already used in this school';
end;
$$;

create or replace function public.get_school_student_profile(p_school_id uuid,p_student_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_result jsonb;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id,'students.view') then raise exception 'You do not have permission to view this student'; end if;
  select jsonb_build_object('student',to_jsonb(s)||jsonb_build_object('class_name',ce.class_name,'section_name',ce.section_name),
    'guardians',coalesce((select jsonb_agg(jsonb_build_object('full_name',g.full_name,'phone',g.phone,'email',g.email,'occupation',g.occupation,'relationship',sg.relationship,'is_primary',sg.is_primary) order by sg.is_primary desc nulls last)
      from people.student_guardians sg join people.guardians g on g.school_id=sg.school_id and g.id=sg.guardian_id where sg.school_id=s.school_id and sg.student_id=s.id),'[]'::jsonb),
    'documents',coalesce((select jsonb_agg(to_jsonb(d) order by d.created_at desc) from people.student_documents d where d.school_id=s.school_id and d.student_id=s.id),'[]'::jsonb),
    'enrollments',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'roll_number',e.roll_number,'status',e.enrollment_status,'enrolled_at',e.enrolled_at,'session_id',e.session_id,'class_name',c.name,'section_name',sec.name) order by e.enrolled_at desc)
      from people.student_enrollments e left join academics.classes c on c.school_id=e.school_id and c.id=e.class_id
      left join academics.sections sec on sec.school_id=e.school_id and sec.id=e.section_id where e.school_id=s.school_id and e.student_id=s.id),'[]'::jsonb))
  into v_result from people.students s
  left join lateral (select cl.name as class_name,se.name as section_name from people.student_enrollments en
    join academics.classes cl on cl.school_id=en.school_id and cl.id=en.class_id
    left join academics.sections se on se.school_id=en.school_id and se.id=en.section_id
    where en.school_id=s.school_id and en.student_id=s.id and en.enrollment_status='active'
    order by en.enrolled_at desc nulls last limit 1) ce on true
  where s.school_id=p_school_id and s.id=p_student_id;
  if v_result is null then raise exception 'Student not found'; end if;
  return v_result;
end;
$$;

create or replace function public.register_student_document(p_school_id uuid,p_student_id uuid,p_document_type text,p_file_name text,p_storage_path text,p_mime_type text default null,p_file_size bigint default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id,'students.update') then raise exception 'You do not have permission to upload student documents'; end if;
  if not exists(select 1 from people.students where school_id=p_school_id and id=p_student_id) then raise exception 'Student not found'; end if;
  if p_storage_path not like p_school_id::text||'/'||p_student_id::text||'/%' then raise exception 'Invalid document storage path'; end if;
  insert into people.student_documents(school_id,student_id,document_type,file_name,storage_path,mime_type,file_size,uploaded_by)
  values(p_school_id,p_student_id,p_document_type,p_file_name,p_storage_path,p_mime_type,p_file_size,auth.uid()) returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.get_school_students(uuid) from public,anon;
grant execute on function public.get_school_students(uuid) to authenticated;
revoke all on function public.save_school_student(uuid,uuid,jsonb,jsonb) from public,anon;
grant execute on function public.save_school_student(uuid,uuid,jsonb,jsonb) to authenticated;
revoke all on function public.get_school_student_profile(uuid,uuid) from public,anon;
grant execute on function public.get_school_student_profile(uuid,uuid) to authenticated;
revoke all on function public.register_student_document(uuid,uuid,text,text,text,text,bigint) from public,anon;
grant execute on function public.register_student_document(uuid,uuid,text,text,text,text,bigint) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('student-files','student-files',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists student_files_select on storage.objects;
create policy student_files_select on storage.objects for select to authenticated
using(bucket_id='student-files' and private.has_school_permission(((storage.foldername(name))[1])::uuid,'students.view'));
drop policy if exists student_files_insert on storage.objects;
create policy student_files_insert on storage.objects for insert to authenticated
with check(bucket_id='student-files' and private.has_school_permission(((storage.foldername(name))[1])::uuid,'students.update')
  and exists(select 1 from people.students s where s.school_id=((storage.foldername(name))[1])::uuid and s.id=((storage.foldername(name))[2])::uuid));
drop policy if exists student_files_update on storage.objects;
create policy student_files_update on storage.objects for update to authenticated
using(bucket_id='student-files' and private.has_school_permission(((storage.foldername(name))[1])::uuid,'students.update'))
with check(bucket_id='student-files' and private.has_school_permission(((storage.foldername(name))[1])::uuid,'students.update'));
drop policy if exists student_files_delete on storage.objects;
create policy student_files_delete on storage.objects for delete to authenticated
using(bucket_id='student-files' and private.has_school_permission(((storage.foldername(name))[1])::uuid,'students.update'));
