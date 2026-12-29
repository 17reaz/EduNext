-- Batch #184-#195: HR payroll/schedule integrity, student RPC bounds,
-- guardian lifecycle and custom role updates.

-- #184: prevent negative generated payroll net salary at the database boundary.
ALTER TABLE public.hr_payroll_entries
  ADD CONSTRAINT hr_payroll_entries_net_salary_nonnegative
  CHECK (net_salary >= 0) NOT VALID;

-- #185: working days must be unique weekday indexes (Sunday=0 through Saturday=6).
CREATE OR REPLACE FUNCTION public.is_valid_hr_working_days(p_days smallint[])
RETURNS boolean
LANGUAGE sql IMMUTABLE STRICT SET search_path=''
AS $fn$
  SELECT cardinality(p_days) BETWEEN 1 AND 7
    AND p_days <@ ARRAY[0,1,2,3,4,5,6]::smallint[]
    AND cardinality(p_days) = (SELECT count(DISTINCT day) FROM unnest(p_days) AS days(day));
$fn$;
ALTER TABLE public.hr_work_schedules
  ADD CONSTRAINT hr_work_schedules_working_days_valid
  CHECK (public.is_valid_hr_working_days(working_days)) NOT VALID;

-- #186/#193/#194: reject blank audit reasons and payroll period names.
ALTER TABLE public.hr_leave_applications
  ADD CONSTRAINT hr_leave_applications_reason_nonblank
  CHECK (length(btrim(reason)) BETWEEN 1 AND 2000) NOT VALID;
ALTER TABLE public.hr_schedule_overrides
  ADD CONSTRAINT hr_schedule_overrides_reason_nonblank
  CHECK (length(btrim(reason)) BETWEEN 1 AND 2000) NOT VALID;
ALTER TABLE public.hr_payroll_periods
  ADD CONSTRAINT hr_payroll_periods_name_nonblank
  CHECK (length(btrim(period_name)) BETWEEN 1 AND 120) NOT VALID;

-- #195: bounded and format-checked employee profile contact/identity fields.
ALTER TABLE public.hr_employee_profiles
  ADD CONSTRAINT hr_employee_profiles_national_id_bounds
    CHECK (national_id IS NULL OR (length(btrim(national_id)) BETWEEN 5 AND 32 AND national_id ~ '^[A-Za-z0-9/-]+$')) NOT VALID,
  ADD CONSTRAINT hr_employee_profiles_bank_account_bounds
    CHECK (bank_account_number IS NULL OR (length(btrim(bank_account_number)) BETWEEN 4 AND 34 AND bank_account_number ~ '^[A-Za-z0-9-]+$')) NOT VALID,
  ADD CONSTRAINT hr_employee_profiles_emergency_phone_bounds
    CHECK (emergency_contact_phone IS NULL OR (length(btrim(emergency_contact_phone)) BETWEEN 7 AND 20 AND emergency_contact_phone ~ '^[+0-9() .-]+$')) NOT VALID,
  ADD CONSTRAINT hr_employee_profiles_email_valid
    CHECK (email IS NULL OR (length(btrim(email)) BETWEEN 3 AND 254 AND btrim(email) ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$')) NOT VALID;

-- #187: the existing registration RPC already checks bucket ownership, object
-- existence and MIME/size metadata. Add explicit DB bounds and a hard 10 MiB cap.
ALTER TABLE people.student_documents
  ADD CONSTRAINT student_documents_file_name_bounds
    CHECK (length(btrim(file_name)) BETWEEN 1 AND 255) NOT VALID,
  ADD CONSTRAINT student_documents_mime_allowed
    CHECK (mime_type IN ('image/jpeg','image/png','image/webp','application/pdf')) NOT VALID,
  ADD CONSTRAINT student_documents_file_size_bounds
    CHECK (file_size BETWEEN 1 AND 10485760) NOT VALID;

CREATE OR REPLACE FUNCTION public.register_student_document(
 p_school_id uuid,p_student_id uuid,p_document_type text,p_file_name text,
 p_storage_path text,p_mime_type text DEFAULT NULL,p_file_size bigint DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE
 v_id uuid;
 v_object storage.objects%rowtype;
 v_actual_mime text;
 v_actual_size bigint;
BEGIN
 IF auth.uid() IS NULL OR NOT private.has_school_permission(p_school_id,'students.update') THEN
  RAISE EXCEPTION 'You do not have permission to upload student documents' USING errcode='42501';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM people.students WHERE school_id=p_school_id AND id=p_student_id) THEN
  RAISE EXCEPTION 'Student not found' USING errcode='P0002';
 END IF;
 IF p_storage_path IS NULL OR p_storage_path NOT LIKE p_school_id::text||'/'||p_student_id::text||'/documents/%'
   OR p_file_name IS NULL OR length(btrim(p_file_name)) NOT BETWEEN 1 AND 255
   OR p_document_type IS NULL OR length(btrim(p_document_type)) NOT BETWEEN 1 AND 60 THEN
  RAISE EXCEPTION 'Invalid student document details' USING errcode='22023';
 END IF;
 SELECT o.* INTO v_object FROM storage.objects o
 WHERE o.bucket_id='student-files' AND o.name=p_storage_path AND o.owner_id=auth.uid()::text
 FOR SHARE;
 IF NOT FOUND THEN
  RAISE EXCEPTION 'Uploaded file was not found in the student-files bucket or is not owned by the current user' USING errcode='P0002';
 END IF;
 v_actual_mime := lower(coalesce(v_object.metadata->>'mimetype',''));
 v_actual_size := nullif(v_object.metadata->>'size','')::bigint;
 IF v_actual_mime NOT IN ('image/jpeg','image/png','image/webp','application/pdf') THEN
  RAISE EXCEPTION 'Uploaded file type is not allowed' USING errcode='22023';
 END IF;
 IF p_mime_type IS NULL OR lower(p_mime_type)<>v_actual_mime THEN
  RAISE EXCEPTION 'Supplied MIME type does not match the uploaded file' USING errcode='22023';
 END IF;
 IF v_actual_size IS NULL OR v_actual_size NOT BETWEEN 1 AND 10485760 OR p_file_size IS NULL OR p_file_size<>v_actual_size THEN
  RAISE EXCEPTION 'Uploaded file size must be 1 byte to 10 MiB and match the supplied size' USING errcode='22023';
 END IF;
 INSERT INTO people.student_documents(school_id,student_id,document_type,file_name,storage_path,mime_type,file_size,uploaded_by)
 VALUES(p_school_id,p_student_id,btrim(p_document_type),btrim(p_file_name),p_storage_path,v_actual_mime,v_actual_size,auth.uid())
 RETURNING id INTO v_id;
 RETURN v_id;
END;
$fn$;
REVOKE ALL ON FUNCTION public.register_student_document(uuid,uuid,text,text,text,text,bigint) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.register_student_document(uuid,uuid,text,text,text,text,bigint) TO authenticated;

-- #188: the RPC already normalizes and validates these values; DB checks protect direct writes.
ALTER TABLE people.students
  ADD CONSTRAINT students_status_supported
    CHECK (status IN ('active','inactive','transferred','graduated')) NOT VALID,
  ADD CONSTRAINT students_gender_supported
    CHECK (gender IS NULL OR gender IN ('male','female','other')) NOT VALID;

-- #192: save the new name for custom roles while retaining system-role protection.
CREATE OR REPLACE FUNCTION public.save_school_role(
 p_school_id uuid,p_role_id uuid,p_role_name text,p_description text,p_permission_keys text[]
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE
 v_id uuid;
 v_name text:=btrim(coalesce(p_role_name,''));
 v_keys text[]:=coalesce(p_permission_keys,ARRAY[]::text[]);
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF NOT private.has_school_permission(p_school_id,'roles.manage') THEN RAISE EXCEPTION 'You do not have permission to manage school roles'; END IF;
 IF v_name='' OR length(v_name)>80 THEN RAISE EXCEPTION 'Role name is required and must be at most 80 characters'; END IF;
 IF cardinality(v_keys)<>(SELECT count(DISTINCT x) FROM unnest(v_keys) x) THEN RAISE EXCEPTION 'Duplicate permissions are not allowed'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(v_keys) x WHERE NOT EXISTS(SELECT 1 FROM identity.permissions p WHERE p.permission_key=x)) THEN
  RAISE EXCEPTION 'One or more selected permissions are invalid';
 END IF;
 IF p_role_id IS NULL THEN
  INSERT INTO identity.roles(school_id,name,description,is_system)
  VALUES(p_school_id,v_name,nullif(btrim(coalesce(p_description,'')),''),false) RETURNING id INTO v_id;
 ELSE
  SELECT r.id INTO v_id FROM identity.roles r WHERE r.id=p_role_id AND r.school_id=p_school_id FOR UPDATE;
  IF v_id IS NULL THEN RAISE EXCEPTION 'Role not found in this school'; END IF;
  IF EXISTS(SELECT 1 FROM identity.roles r WHERE r.id=v_id AND r.is_system AND r.name<>v_name) THEN
   RAISE EXCEPTION 'System role names cannot be changed';
  END IF;
  UPDATE identity.roles
  SET name=CASE WHEN is_system THEN name ELSE v_name END,
      description=nullif(btrim(coalesce(p_description,'')),'')
  WHERE id=v_id AND school_id=p_school_id;
 END IF;
 DELETE FROM identity.role_permissions WHERE role_id=v_id;
 INSERT INTO identity.role_permissions(role_id,permission_id)
 SELECT v_id,p.id FROM identity.permissions p WHERE p.permission_key=ANY(v_keys) ON CONFLICT DO NOTHING;
 RETURN v_id;
EXCEPTION WHEN unique_violation THEN
 RAISE EXCEPTION 'A role with this name already exists in this school';
END;
$fn$;
REVOKE ALL ON FUNCTION public.save_school_role(uuid,uuid,text,text,text[]) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.save_school_role(uuid,uuid,text,text,text[]) TO authenticated;
