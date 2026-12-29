-- Complete admission lifecycle: validation, session integrity, scoring, paper files,
-- transactional applicant conversion, receipt allocation and auditable reversals.

alter table admission.applicants
  add constraint admission_applicant_name_length check (char_length(btrim(full_name)) between 2 and 160) not valid,
  add constraint admission_applicant_fee_nonnegative check (application_fee >= 0) not valid,
  add constraint admission_applicant_gender_check check (gender is null or lower(btrim(gender)) in ('male','female','other')) not valid,
  add constraint admission_applicant_dob_past check (date_of_birth is null or date_of_birth < current_date) not valid,
  add constraint admission_applicant_contact_length check (
    (applicant_phone is null or char_length(btrim(applicant_phone)) between 7 and 24)
    and (guardian_phone is null or char_length(btrim(guardian_phone)) between 7 and 24)
    and (applicant_email is null or char_length(btrim(applicant_email)) <= 254)
  ) not valid;
do $$ begin
  if not exists(select 1 from pg_constraint where conname='admission_applicants_session_fk') then
    alter table admission.applicants add constraint admission_applicants_session_fk
      foreign key(school_id,applied_session_id) references academics.academic_sessions(school_id,id) not valid;
  end if;
end $$;

alter table admission.assessments
  add constraint admission_assessment_title_nonblank check (char_length(btrim(title)) between 2 and 160) not valid,
  add constraint admission_assessment_completed_score check (
    (status <> 'completed' or obtained_marks is not null)
    and (obtained_marks is null or (obtained_marks >= 0 and obtained_marks <= total_marks))
  ) not valid,
  add constraint admission_assessment_scheduled_date check (status <> 'scheduled' or assessment_date is not null) not valid;

alter table admission.question_papers
  add constraint admission_paper_title_nonblank check (char_length(btrim(title)) between 2 and 180) not valid,
  add constraint admission_paper_published_file check (status <> 'published' or nullif(btrim(storage_path),'') is not null) not valid;
do $$ begin
  if not exists(select 1 from pg_constraint where conname='admission_papers_session_fk') then
    alter table admission.question_papers add constraint admission_papers_session_fk
      foreign key(school_id,academic_session_id) references academics.academic_sessions(school_id,id) not valid;
  end if;
end $$;

alter table admission.collections
  add column if not exists reversal_reason text,
  add column if not exists reversed_at timestamptz,
  add column if not exists reversed_by uuid references auth.users(id),
  add constraint admission_collection_reversal_metadata check (
    (payment_status='paid' and reversal_reason is null and reversed_at is null and reversed_by is null)
    or (payment_status in ('refunded','void') and char_length(btrim(coalesce(reversal_reason,''))) between 5 and 500 and reversed_at is not null and reversed_by is not null)
  ) not valid;

create or replace function admission.validate_applicant_payload()
returns trigger language plpgsql set search_path='' as $$
begin
  new.full_name := pg_catalog.btrim(new.full_name);
  if char_length(new.full_name) not between 2 and 160 then raise exception 'Applicant name must be 2–160 characters.'; end if;
  if new.application_fee < 0 then raise exception 'Application fee cannot be negative.'; end if;
  if new.date_of_birth is not null and new.date_of_birth >= current_date then raise exception 'Date of birth must be in the past.'; end if;
  if new.gender is not null then
    new.gender := pg_catalog.initcap(pg_catalog.lower(pg_catalog.btrim(new.gender)));
    if new.gender not in ('Male','Female','Other') then raise exception 'Select a supported gender.'; end if;
  end if;
  if new.applicant_email is not null then
    new.applicant_email := pg_catalog.lower(pg_catalog.btrim(new.applicant_email));
    if char_length(new.applicant_email)>254 or new.applicant_email !~ '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$' then
      raise exception 'Enter a valid applicant email address.';
    end if;
  end if;
  if new.applicant_phone is not null then
    new.applicant_phone := pg_catalog.regexp_replace(pg_catalog.btrim(new.applicant_phone),'[[:space:]-]','','g');
    if new.applicant_phone !~ '^\+?[0-9]{7,15}$' then raise exception 'Enter a valid applicant phone number.'; end if;
  end if;
  if new.guardian_phone is not null then
    new.guardian_phone := pg_catalog.regexp_replace(pg_catalog.btrim(new.guardian_phone),'[[:space:]-]','','g');
    if new.guardian_phone !~ '^\+?[0-9]{7,15}$' then raise exception 'Enter a valid guardian phone number.'; end if;
  end if;
  if new.applied_class_id is not null and not exists(
    select 1 from academics.classes c where c.school_id=new.school_id and c.id=new.applied_class_id
  ) then raise exception 'Selected class does not belong to this school.'; end if;
  if new.applied_session_id is not null and not exists(
    select 1 from academics.academic_sessions s where s.school_id=new.school_id and s.id=new.applied_session_id
  ) then raise exception 'Selected academic session does not belong to this school.'; end if;
  return new;
end $$;
drop trigger if exists admission_validate_applicant_before_write on admission.applicants;
create trigger admission_validate_applicant_before_write before insert or update on admission.applicants
for each row execute function admission.validate_applicant_payload();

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
revoke all on function admission.create_school_applicant(uuid,jsonb) from public,anon;
grant execute on function admission.create_school_applicant(uuid,jsonb) to authenticated;

create or replace function admission.review_applicant(
  p_school_id uuid,p_applicant_id uuid,p_status text,p_student_code text default null,
  p_section_id uuid default null,p_roll_number text default null
) returns uuid language plpgsql security definer set search_path='' as $$
declare v_app admission.applicants%rowtype; v_student_id uuid; v_class_id uuid; v_guardian_id uuid;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id,'admission.update.update')
    and not private.has_school_permission(p_school_id,'admission.manage.manage') then
    raise exception 'You do not have permission to review admission applications.';
  end if;
  if p_status not in ('submitted','under_review','assessment_scheduled','waitlisted','accepted','rejected','withdrawn','enrolled') then
    raise exception 'Unsupported admission status.';
  end if;
  select * into v_app from admission.applicants where id=p_applicant_id and school_id=p_school_id for update;
  if not found then raise exception 'Applicant not found in this school.'; end if;
  if v_app.converted_student_id is not null and p_status<>'enrolled' then
    raise exception 'An enrolled applicant cannot be moved back to the application pipeline.';
  end if;
  if p_status='enrolled' then
    if v_app.converted_student_id is not null then return v_app.converted_student_id; end if;
    if v_app.status not in ('accepted','waitlisted') then raise exception 'Accept the applicant before enrollment.'; end if;
    if v_app.applied_class_id is null or v_app.applied_session_id is null or p_section_id is null then
      raise exception 'Class, academic session and section are required for enrollment.';
    end if;
    select class_id into v_class_id from academics.sections where id=p_section_id and school_id=p_school_id;
    if v_class_id is null or v_class_id<>v_app.applied_class_id then raise exception 'Selected section does not belong to the applicant class.'; end if;
    if nullif(pg_catalog.btrim(coalesce(p_student_code,'')),'') is null then raise exception 'Student ID is required.'; end if;
    insert into people.students(school_id,student_code,first_name,date_of_birth,gender,admission_date,status,phone,email,present_address,previous_school)
    values(p_school_id,pg_catalog.btrim(p_student_code),v_app.full_name,v_app.date_of_birth,v_app.gender,current_date,'active',
      v_app.applicant_phone,v_app.applicant_email,v_app.present_address,v_app.previous_school)
    returning id into v_student_id;
    insert into people.student_enrollments(school_id,student_id,session_id,class_id,section_id,roll_number,enrollment_status,enrolled_at)
    values(p_school_id,v_student_id,v_app.applied_session_id,v_app.applied_class_id,p_section_id,
      nullif(pg_catalog.btrim(coalesce(p_roll_number,'')),''),'active',now());
    if nullif(pg_catalog.btrim(coalesce(v_app.guardian_name,'')),'') is not null then
      insert into people.guardians(school_id,full_name,phone)
      values(p_school_id,pg_catalog.btrim(v_app.guardian_name),nullif(pg_catalog.btrim(coalesce(v_app.guardian_phone,'')),''))
      returning id into v_guardian_id;
      insert into people.student_guardians(school_id,student_id,guardian_id,relationship,is_primary)
      values(p_school_id,v_student_id,v_guardian_id,'Guardian',true);
    end if;
    update admission.applicants set status='enrolled',converted_student_id=v_student_id,reviewed_at=now(),reviewed_by=auth.uid()
      where id=p_applicant_id and school_id=p_school_id;
    return v_student_id;
  end if;
  update admission.applicants set status=p_status,reviewed_at=now(),reviewed_by=auth.uid()
    where id=p_applicant_id and school_id=p_school_id;
  return null;
exception when unique_violation then raise exception 'Student ID or enrollment already exists; verify the student record and try again.';
end $$;
revoke all on function admission.review_applicant(uuid,uuid,text,text,uuid,text) from public,anon;
grant execute on function admission.review_applicant(uuid,uuid,text,text,uuid,text) to authenticated;

create or replace function admission.record_collection(
  p_school_id uuid,p_applicant_id uuid,p_amount numeric,p_payment_method text,
  p_transaction_reference text default null,p_notes text default null
) returns table(collection_id uuid,receipt_no text) language plpgsql security definer set search_path='' as $$
declare v_receipt text; v_id uuid; v_year text:=pg_catalog.to_char(current_date,'YYYY');
begin
  if auth.uid() is null or not (private.has_school_permission(p_school_id,'admission.create.create')
    or private.has_school_permission(p_school_id,'admission.manage.manage')) then raise exception 'Collection permission required.'; end if;
  if p_amount is null or p_amount<=0 then raise exception 'Payment amount must be greater than zero.'; end if;
  if p_payment_method not in ('cash','bank','bkash','nagad','rocket','card','other') then raise exception 'Unsupported payment method.'; end if;
  if not exists(select 1 from admission.applicants where id=p_applicant_id and school_id=p_school_id) then raise exception 'Applicant not found.'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_school_id::text||':ADM:'||v_year,0));
  select 'ADM-'||v_year||'-'||pg_catalog.lpad((coalesce(max(pg_catalog.split_part(receipt_no,'-',3)::bigint),0)+1)::text,7,'0')
    into v_receipt from admission.collections where school_id=p_school_id and receipt_no like 'ADM-'||v_year||'-%';
  insert into admission.collections(school_id,applicant_id,receipt_no,amount,payment_method,transaction_reference,notes,collected_by)
  values(p_school_id,p_applicant_id,v_receipt,p_amount,p_payment_method,nullif(pg_catalog.btrim(coalesce(p_transaction_reference,'')),''),
    nullif(pg_catalog.btrim(coalesce(p_notes,'')),''),auth.uid()) returning id into v_id;
  return query select v_id,v_receipt;
end $$;
revoke all on function admission.record_collection(uuid,uuid,numeric,text,text,text) from public,anon;
grant execute on function admission.record_collection(uuid,uuid,numeric,text,text,text) to authenticated;

create or replace function admission.reverse_collection(
  p_school_id uuid,p_collection_id uuid,p_action text,p_reason text
) returns void language plpgsql security definer set search_path='' as $$
declare v_status text;
begin
  if auth.uid() is null or not (private.has_school_permission(p_school_id,'admission.update.update')
    or private.has_school_permission(p_school_id,'admission.manage.manage')) then raise exception 'Collection reversal permission required.'; end if;
  if p_action not in ('refunded','void') then raise exception 'Reversal action must be refunded or void.'; end if;
  if char_length(pg_catalog.btrim(coalesce(p_reason,''))) not between 5 and 500 then raise exception 'Provide a reversal reason (5–500 characters).'; end if;
  select payment_status into v_status from admission.collections where id=p_collection_id and school_id=p_school_id for update;
  if not found then raise exception 'Collection not found.'; end if;
  if v_status<>'paid' then raise exception 'Only paid collections can be reversed.'; end if;
  update admission.collections set payment_status=p_action,reversal_reason=pg_catalog.btrim(p_reason),reversed_at=now(),reversed_by=auth.uid()
    where id=p_collection_id and school_id=p_school_id;
end $$;
revoke all on function admission.reverse_collection(uuid,uuid,text,text) from public,anon;
grant execute on function admission.reverse_collection(uuid,uuid,text,text) to authenticated;
revoke insert, update, delete on admission.collections from authenticated;

-- Private question-paper bucket. Object keys are <school UUID>/<paper UUID>/<filename>.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('admission-question-papers','admission-question-papers',false,10485760,array['application/pdf'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists admission_papers_storage_select on storage.objects;
create policy admission_papers_storage_select on storage.objects for select to authenticated
using(bucket_id='admission-question-papers' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and private.has_school_permission(((storage.foldername(name))[1])::uuid,'admission.question_papers.view'));
drop policy if exists admission_papers_storage_insert on storage.objects;
create policy admission_papers_storage_insert on storage.objects for insert to authenticated
with check(bucket_id='admission-question-papers' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
  and private.has_school_table_permission(((storage.foldername(name))[1])::uuid,'admission','question_papers','create')
  and exists(select 1 from admission.question_papers p where p.school_id=((storage.foldername(name))[1])::uuid and p.id=((storage.foldername(name))[2])::uuid));
drop policy if exists admission_papers_storage_delete on storage.objects;
create policy admission_papers_storage_delete on storage.objects for delete to authenticated
using(bucket_id='admission-question-papers' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and private.has_school_permission(((storage.foldername(name))[1])::uuid,'admission.question_papers.view'));

create or replace function admission.validate_question_paper_file()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.status='published' then
    if nullif(pg_catalog.btrim(new.storage_path),'') is null
      or new.storage_path not like new.school_id::text||'/'||new.id::text||'/%'
      or not exists(select 1 from storage.objects o where o.bucket_id='admission-question-papers' and o.name=new.storage_path) then
      raise exception 'A verified PDF file must be uploaded before publishing this question paper.';
    end if;
  end if;
  if new.academic_session_id is not null and new.exam_date is not null and not exists(
    select 1 from academics.academic_sessions s where s.school_id=new.school_id and s.id=new.academic_session_id
      and new.exam_date between s.start_date and s.end_date
  ) then raise exception 'Question paper date must fall within the selected academic session.'; end if;
  return new;
end $$;
drop trigger if exists admission_question_paper_file_guard on admission.question_papers;
create trigger admission_question_paper_file_guard before insert or update on admission.question_papers
for each row execute function admission.validate_question_paper_file();
revoke all on function admission.validate_question_paper_file() from public,anon,authenticated;

-- Refund/void status can only be changed by the audited RPC above.
revoke insert, update, delete on admission.collections from anon,authenticated;


-- Applicant edits and status reviews are server-controlled so reviewed_by cannot be spoofed.
create or replace function admission.update_school_applicant(p_school_id uuid,p_applicant_id uuid,p_payload jsonb)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not (private.has_school_permission(p_school_id,'admission.update.update')
    or private.has_school_permission(p_school_id,'admission.manage.manage')) then
    raise exception 'You do not have permission to update applicants.';
  end if;
  update admission.applicants set
    full_name=coalesce(p_payload->>'full_name',full_name),
    date_of_birth=nullif(p_payload->>'date_of_birth','')::date,
    gender=nullif(p_payload->>'gender',''),
    guardian_name=nullif(p_payload->>'guardian_name',''),
    guardian_phone=nullif(p_payload->>'guardian_phone',''),
    applicant_phone=nullif(p_payload->>'applicant_phone',''),
    applicant_email=nullif(p_payload->>'applicant_email',''),
    father_name=nullif(p_payload->>'father_name',''),
    mother_name=nullif(p_payload->>'mother_name',''),
    present_address=nullif(p_payload->>'present_address',''),
    previous_school=nullif(p_payload->>'previous_school',''),
    applied_class_id=nullif(p_payload->>'applied_class_id','')::uuid,
    applied_session_id=nullif(p_payload->>'applied_session_id','')::uuid,
    application_fee=coalesce(nullif(p_payload->>'application_fee','')::numeric,0),
    remarks=nullif(p_payload->>'remarks','')
  where id=p_applicant_id and school_id=p_school_id;
  if not found then raise exception 'Applicant not found in this school.'; end if;
end $$;
revoke all on function admission.update_school_applicant(uuid,uuid,jsonb) from public,anon;
grant execute on function admission.update_school_applicant(uuid,uuid,jsonb) to authenticated;
revoke insert, update on admission.applicants from authenticated;

-- A published question-paper object cannot be deleted while its record remains published.
drop policy if exists admission_papers_storage_delete on storage.objects;
create policy admission_papers_storage_delete on storage.objects for delete to authenticated
using(bucket_id='admission-question-papers'
  and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and private.has_school_table_permission(((storage.foldername(name))[1])::uuid,'admission','question_papers','delete')
  and not exists(select 1 from admission.question_papers p where p.storage_path=name and p.school_id=((storage.foldername(name))[1])::uuid and p.status='published'));
