-- Batch #211-#225: alumni identity, admission integrity, SMS reconciliation
-- and curriculum scheduling safeguards.

-- #211: linked alumni records always use the authoritative student name.
alter table alumni.records
  add constraint alumni_records_full_name_nonblank
  check (char_length(btrim(full_name)) between 2 and 240) not valid;

create or replace function alumni.sync_record_student_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_student_name text;
begin
  if new.student_id is not null then
    select nullif(btrim(concat_ws(' ', nullif(btrim(s.first_name), ''), nullif(btrim(s.last_name), ''))), '')
      into v_student_name
    from people.students s
    where s.school_id = new.school_id and s.id = new.student_id;
    if v_student_name is null then
      raise exception 'Linked student was not found or has no usable name in this school' using errcode = '23503';
    end if;
    new.full_name := v_student_name;
  else
    new.full_name := btrim(coalesce(new.full_name, ''));
    if char_length(new.full_name) not between 2 and 150 then
      raise exception 'Alumni name must contain 2–240 characters' using errcode = '22023';
    end if;
  end if;
  return new;
end;
$function$;
drop trigger if exists alumni_record_sync_student_name on alumni.records;
create trigger alumni_record_sync_student_name
before insert or update of school_id, student_id, full_name on alumni.records
for each row execute function alumni.sync_record_student_name();

create or replace function alumni.refresh_linked_student_names()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.first_name is distinct from old.first_name or new.last_name is distinct from old.last_name then
    update alumni.records
    set full_name = concat_ws(' ', nullif(btrim(new.first_name), ''), nullif(btrim(new.last_name), ''))
    where school_id = new.school_id and student_id = new.id;
  end if;
  return new;
end;
$function$;
drop trigger if exists students_refresh_alumni_names on people.students;
create trigger students_refresh_alumni_names
after update of first_name, last_name on people.students
for each row execute function alumni.refresh_linked_student_names();

-- #217: converted student references must belong to the applicant's school.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'admission_applicants_converted_student_fk'
      and conrelid = 'admission.applicants'::regclass
  ) then
    alter table admission.applicants
      add constraint admission_applicants_converted_student_fk
      foreign key (school_id, converted_student_id)
      references people.students(school_id, id) not valid;
  end if;
end
$$;

-- #218: question-paper subjects must be mapped to the selected class.
create or replace function admission.guard_question_paper_class_subject()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.subject_id is not null then
    if new.applied_class_id is null or not exists (
      select 1 from academics.class_subjects cs
      where cs.school_id = new.school_id
        and cs.class_id = new.applied_class_id
        and cs.subject_id = new.subject_id
    ) then
      raise exception 'Selected subject is not mapped to the selected class' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$function$;
drop trigger if exists admission_question_paper_class_subject_guard on admission.question_papers;
create trigger admission_question_paper_class_subject_guard
before insert or update of school_id, applied_class_id, subject_id on admission.question_papers
for each row execute function admission.guard_question_paper_class_subject();

-- #219: collection timestamps are assigned by the database and cannot be future-dated.
create or replace function admission.guard_collection_paid_at()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.paid_at is null then
    new.paid_at := now();
  elsif new.paid_at > now() then
    raise exception 'Collection payment time cannot be in the future' using errcode = '22023';
  end if;
  return new;
end;
$function$;
drop trigger if exists admission_collection_paid_at_guard on admission.collections;
create trigger admission_collection_paid_at_guard
before insert or update of paid_at on admission.collections
for each row execute function admission.guard_collection_paid_at();

-- #221: reconcile abandoned SMS reservations every five minutes, even when no
-- further send requests arrive. The job runs with the database owner context.
create extension if not exists pg_cron with schema pg_catalog;
create or replace function public.sms_reconcile_stale_processing_cron()
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_count integer;
begin
  update public.sms_delivery_logs
  set status = 'review',
      provider_response = coalesce(provider_response, 'No gateway outcome recorded; moved to manual review after timeout window')
  where status = 'processing'
    and created_at < now() - interval '15 minutes';
  get diagnostics v_count = row_count;
  return v_count;
end;
$function$;
revoke all on function public.sms_reconcile_stale_processing_cron() from public, anon, authenticated;
do $schedule$
declare
  v_job_id bigint;
begin
  for v_job_id in select jobid from cron.job where jobname = 'sms-stale-reservation-reconciliation'
  loop
    perform cron.unschedule(v_job_id);
  end loop;
  perform cron.schedule(
    'sms-stale-reservation-reconciliation',
    '*/5 * * * *',
    'select public.sms_reconcile_stale_processing_cron();'
  );
end
$schedule$;

-- #224: trim optional applicant text and enforce practical database bounds.
create or replace function admission.normalize_applicant_profile_text()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.father_name := nullif(btrim(coalesce(new.father_name, '')), '');
  new.mother_name := nullif(btrim(coalesce(new.mother_name, '')), '');
  new.present_address := nullif(btrim(coalesce(new.present_address, '')), '');
  new.previous_school := nullif(btrim(coalesce(new.previous_school, '')), '');
  new.remarks := nullif(btrim(coalesce(new.remarks, '')), '');
  return new;
end;
$function$;
drop trigger if exists admission_normalize_applicant_profile_text on admission.applicants;
create trigger admission_normalize_applicant_profile_text
before insert or update of father_name, mother_name, present_address, previous_school, remarks
on admission.applicants
for each row execute function admission.normalize_applicant_profile_text();

alter table admission.applicants
  add constraint admission_applicant_parent_names_bounds
    check ((father_name is null or char_length(father_name) between 1 and 150)
       and (mother_name is null or char_length(mother_name) between 1 and 150)) not valid,
  add constraint admission_applicant_address_bounds
    check (present_address is null or char_length(present_address) between 1 and 500) not valid,
  add constraint admission_applicant_previous_school_bounds
    check (previous_school is null or char_length(previous_school) between 1 and 160) not valid,
  add constraint admission_applicant_remarks_bounds
    check (remarks is null or char_length(remarks) between 1 and 4000) not valid;

-- #225: curriculum plans can only use active frameworks and must stay within
-- their selected academic session's date window.
create or replace function academics.guard_curriculum_plan_references()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_session_start date;
  v_session_end date;
begin
  select s.start_date, s.end_date into v_session_start, v_session_end
  from academics.academic_sessions s
  where s.school_id = new.school_id and s.id = new.session_id;
  if not found then
    raise exception 'Academic session does not belong to this school' using errcode = '23503';
  end if;

  if new.framework_id is not null and not exists (
    select 1 from academics.curriculum_frameworks f
    where f.school_id = new.school_id and f.id = new.framework_id and f.is_active
  ) then
    raise exception 'Select an active curriculum framework from this school' using errcode = '23514';
  end if;

  if not exists (
    select 1 from academics.class_subjects cs
    where cs.school_id = new.school_id and cs.class_id = new.class_id and cs.subject_id = new.subject_id
  ) then
    raise exception 'Curriculum plan subject is not mapped to the selected class' using errcode = '23514';
  end if;

  if (v_session_start is not null and new.start_date is not null and new.start_date < v_session_start)
    or (v_session_end is not null and new.end_date is not null and new.end_date > v_session_end) then
    raise exception 'Curriculum plan dates must fall within the selected academic session' using errcode = '22023';
  end if;
  return new;
end;
$function$;
drop trigger if exists curriculum_plan_reference_guard on academics.curriculum_plans;
create trigger curriculum_plan_reference_guard
before insert or update of school_id, session_id, framework_id, start_date, end_date
on academics.curriculum_plans
for each row execute function academics.guard_curriculum_plan_references();

revoke all on function alumni.sync_record_student_name() from public, anon, authenticated;
revoke all on function alumni.refresh_linked_student_names() from public, anon, authenticated;
revoke all on function admission.guard_question_paper_class_subject() from public, anon, authenticated;
revoke all on function admission.guard_collection_paid_at() from public, anon, authenticated;
revoke all on function public.sms_reconcile_stale_processing_cron() from public, anon, authenticated;
revoke all on function admission.normalize_applicant_profile_text() from public, anon, authenticated;
revoke all on function academics.guard_curriculum_plan_references() from public, anon, authenticated;
