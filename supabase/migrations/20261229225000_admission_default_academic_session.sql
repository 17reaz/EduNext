-- Issue #260: apply the configured academic session when applicant payload omits one.
create or replace function admission.create_school_applicant(p_school_id uuid,p_payload jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_number text; v_year text:=pg_catalog.to_char(current_date,'YYYY'); v_open boolean; v_default_session uuid; v_session_id uuid;
begin
  if auth.uid() is null or not private.is_school_member(p_school_id) then raise exception 'Active school membership required.'; end if;
  if not (private.has_school_permission(p_school_id,'admission.create.create') or private.has_school_permission(p_school_id,'admission.manage.manage')) then
    raise exception 'You do not have permission to create applicants.';
  end if;
  select coalesce(admission_open,true),academic_session_id into v_open,v_default_session from admission.school_settings where school_id=p_school_id;
  if not coalesce(v_open,true) then raise exception 'Admissions are currently closed by this school.'; end if;
  if nullif(pg_catalog.btrim(coalesce(p_payload->>'full_name','')),'') is null then raise exception 'Applicant name is required.'; end if;
  v_session_id := coalesce(nullif(p_payload->>'applied_session_id','')::uuid, v_default_session);
  if v_session_id is not null and not exists (select 1 from academics.academic_sessions s where s.school_id=p_school_id and s.id=v_session_id) then
    raise exception 'Selected academic session does not belong to this school.' using errcode='23503';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_school_id::text||':'||v_year,0));
  select 'APP-'||v_year||'-'||pg_catalog.lpad((coalesce(max(pg_catalog.split_part(applicant_no,'-',3)::bigint),0)+1)::text,5,'0')
    into v_number from admission.applicants where school_id=p_school_id and applicant_no like 'APP-'||v_year||'-%';
  insert into admission.applicants(school_id,applicant_no,full_name,date_of_birth,gender,guardian_name,guardian_phone,
    applicant_phone,applicant_email,father_name,mother_name,present_address,previous_school,applied_class_id,
    applied_session_id,application_fee,remarks,status)
  values(p_school_id,v_number,p_payload->>'full_name',nullif(p_payload->>'date_of_birth','')::date,
    nullif(p_payload->>'gender',''),nullif(p_payload->>'guardian_name',''),nullif(p_payload->>'guardian_phone',''),
    nullif(p_payload->>'applicant_phone',''),nullif(p_payload->>'applicant_email',''),nullif(p_payload->>'father_name',''),
    nullif(p_payload->>'mother_name',''),nullif(p_payload->>'present_address',''),nullif(p_payload->>'previous_school',''),
    nullif(p_payload->>'applied_class_id','')::uuid,v_session_id,
    coalesce(nullif(p_payload->>'application_fee','')::numeric,0),nullif(p_payload->>'remarks',''),'submitted')
  returning id into v_id;
  return v_id;
end $$;
