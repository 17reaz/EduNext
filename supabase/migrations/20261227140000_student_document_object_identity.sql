create or replace function public.register_student_document(
 p_school_id uuid,
 p_student_id uuid,
 p_document_type text,
 p_file_name text,
 p_storage_path text,
 p_mime_type text default null,
 p_file_size bigint default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
 v_id uuid;
 v_object storage.objects%rowtype;
 v_actual_mime text;
 v_actual_size bigint;
begin
 if auth.uid() is null then
  raise exception 'Authentication required' using errcode='42501';
 end if;

 if not private.has_school_permission(p_school_id,'students.update') then
  raise exception 'You do not have permission to upload student documents' using errcode='42501';
 end if;

 if not exists (
  select 1 from people.students
  where school_id=p_school_id and id=p_student_id
 ) then
  raise exception 'Student not found' using errcode='P0002';
 end if;

 if p_storage_path is null
   or p_storage_path not like p_school_id::text||'/'||p_student_id::text||'/documents/%'
   or p_file_name is null or pg_catalog.btrim(p_file_name)=''
   or p_document_type is null or pg_catalog.btrim(p_document_type)=''
 then
  raise exception 'Invalid student document details' using errcode='22023';
 end if;

 select o.* into v_object
 from storage.objects o
 where o.bucket_id='student-files'
   and o.name=p_storage_path
   and o.owner_id=auth.uid()::text
 for share;

 if not found then
  raise exception 'Uploaded file was not found in the student-files bucket or is not owned by the current user'
   using errcode='P0002';
 end if;

 v_actual_mime := pg_catalog.lower(coalesce(v_object.metadata->>'mimetype',''));
 v_actual_size := nullif(v_object.metadata->>'size','')::bigint;

 if v_actual_mime not in ('image/jpeg','image/png','image/webp','application/pdf') then
  raise exception 'Uploaded file type is not allowed' using errcode='22023';
 end if;

 if p_mime_type is null or pg_catalog.lower(p_mime_type) <> v_actual_mime then
  raise exception 'Supplied MIME type does not match the uploaded file' using errcode='22023';
 end if;

 if p_file_size is null or v_actual_size is null or p_file_size <> v_actual_size then
  raise exception 'Supplied file size does not match the uploaded file' using errcode='22023';
 end if;

 insert into people.student_documents(
  school_id,student_id,document_type,file_name,storage_path,mime_type,file_size,uploaded_by
 )
 values(
  p_school_id,p_student_id,pg_catalog.btrim(p_document_type),
  pg_catalog.btrim(p_file_name),p_storage_path,v_actual_mime,v_actual_size,auth.uid()
 )
 returning id into v_id;

 return v_id;
end;
$$;

revoke all on function public.register_student_document(uuid,uuid,text,text,text,text,bigint) from public,anon;
grant execute on function public.register_student_document(uuid,uuid,text,text,text,text,bigint) to authenticated;
