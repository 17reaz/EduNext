-- Batch #196-#210: validate HR profile requests, student and admission dates,
-- email logs, payroll dates, question-paper sessions, messages and resource titles.

-- #196: profile-change requests must be a non-empty object containing only supported
-- scalar values. The approval RPC performs the same field-specific validation.
create or replace function private.is_valid_hr_profile_update_changes(p_changes jsonb)
returns boolean
language sql immutable strict
set search_path = ''
as $function$
  select case
    when jsonb_typeof(p_changes) <> 'object' then false
    else p_changes <> '{}'::jsonb
      and not exists (
        select 1
        from jsonb_each(p_changes) as item(key, value)
        where item.key not in (
          'email','date_of_birth','gender','national_id',
          'emergency_contact_name','emergency_contact_phone',
          'present_address','permanent_address',
          'bank_name','bank_account_name','bank_account_number'
        )
        or jsonb_typeof(item.value) not in ('string','null')
      )
  end;
$function$;
alter table public.hr_profile_update_requests
  add constraint hr_profile_update_requested_changes_valid
  check (private.is_valid_hr_profile_update_changes(requested_changes)) not valid;

-- #197: keep student birth/admission chronology valid for direct writes as well
-- as the save_school_student RPC.
alter table people.students
  add constraint students_admission_not_before_birth
  check (date_of_birth is null or admission_date is null or admission_date >= date_of_birth) not valid;

create or replace function private.guard_student_birth_date()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.date_of_birth is not null and new.date_of_birth > current_date then
    raise exception 'Student date of birth cannot be in the future' using errcode = '22023';
  end if;
  if new.date_of_birth is not null and new.admission_date is not null and new.admission_date < new.date_of_birth then
    raise exception 'Student admission date cannot be earlier than date of birth' using errcode = '22023';
  end if;
  return new;
end;
$function$;
drop trigger if exists students_guard_birth_date on people.students;
create trigger students_guard_birth_date
before insert or update of date_of_birth, admission_date on people.students
for each row execute function private.guard_student_birth_date();

-- #198: enforce the documented eight blood-group values for direct table writes.
alter table people.students
  add constraint students_blood_group_supported
  check (blood_group is null or upper(replace(btrim(blood_group), ' ', '')) in ('A+','A-','B+','B-','AB+','AB-','O+','O-')) not valid;

-- #199: protect email delivery history from malformed or oversized direct inserts.
alter table communications.email_logs
  add constraint email_logs_recipient_email_valid
    check (char_length(btrim(recipient_email)) between 3 and 254
      and btrim(recipient_email) ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') not valid,
  add constraint email_logs_subject_bounds
    check (char_length(btrim(subject)) between 1 and 300) not valid,
  add constraint email_logs_provider_message_id_bounds
    check (provider_message_id is null or char_length(btrim(provider_message_id)) between 1 and 255) not valid,
  add constraint email_logs_error_message_bounds
    check (error_message is null or char_length(error_message) <= 2000) not valid;

-- #202: payment dates are only valid after approval and cannot predate the payroll period.
alter table public.hr_payroll_periods
  add constraint hr_payroll_payment_date_status_and_range
  check (payment_date is null or (status in ('approved','locked','paid') and payment_date >= period_start)) not valid;

-- #204: reject future or implausibly old applicant birth dates for school admission.
create or replace function admission.guard_applicant_birth_date()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.date_of_birth is not null and (
    new.date_of_birth > current_date
    or new.date_of_birth < (current_date - interval '30 years')::date
  ) then
    raise exception 'Applicant date of birth must be within the past 30 years' using errcode = '22023';
  end if;
  return new;
end;
$function$;
drop trigger if exists admission_applicant_birth_date_guard on admission.applicants;
create trigger admission_applicant_birth_date_guard
before insert or update of date_of_birth on admission.applicants
for each row execute function admission.guard_applicant_birth_date();

-- #208: a question paper's exam date must fall within its selected academic session.
create or replace function admission.guard_question_paper_session_date()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_start date;
  v_end date;
begin
  if new.academic_session_id is null or new.exam_date is null then
    return new;
  end if;
  select s.start_date, s.end_date into v_start, v_end
  from academics.academic_sessions s
  where s.school_id = new.school_id and s.id = new.academic_session_id;
  if not found then
    raise exception 'Academic session does not belong to this school' using errcode = '23503';
  end if;
  if (v_start is not null and new.exam_date < v_start)
    or (v_end is not null and new.exam_date > v_end) then
    raise exception 'Question paper exam date must fall within the selected academic session' using errcode = '22023';
  end if;
  return new;
end;
$function$;
drop trigger if exists admission_question_paper_session_date_guard on admission.question_papers;
create trigger admission_question_paper_session_date_guard
before insert or update of school_id, academic_session_id, exam_date on admission.question_papers
for each row execute function admission.guard_question_paper_session_date();

-- #209: subject and message body must be meaningful and bounded.
alter table communications.messages
  add constraint communications_message_subject_nonblank
    check (char_length(btrim(subject)) between 1 and 300) not valid,
  add constraint communications_message_body_nonblank
    check (char_length(btrim(body)) between 1 and 20000) not valid;

-- #210: resource titles must be nonblank and bounded.
alter table resources.documents
  add constraint resource_document_title_nonblank
  check (char_length(btrim(title)) between 1 and 200) not valid;

revoke all on function private.is_valid_hr_profile_update_changes(jsonb) from public, anon, authenticated;
revoke all on function private.guard_student_birth_date() from public, anon, authenticated;
revoke all on function admission.guard_applicant_birth_date() from public, anon, authenticated;
revoke all on function admission.guard_question_paper_session_date() from public, anon, authenticated;

-- Assign the actual payment date when the payroll workflow posts payment.
-- Draft periods never retain a payment date supplied by a form.
create or replace function private.set_hr_payroll_payment_date()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.status = 'paid' and old.status is distinct from 'paid' then
    if current_date < new.period_start then
      raise exception 'Payroll cannot be paid before the payroll period starts' using errcode = '22023';
    end if;
    new.payment_date := current_date;
  elsif new.status in ('draft','processing','cancelled') then
    new.payment_date := null;
  end if;
  return new;
end;
$function$;
drop trigger if exists hr_payroll_assign_payment_date on public.hr_payroll_periods;
create trigger hr_payroll_assign_payment_date
before update of status on public.hr_payroll_periods
for each row execute function private.set_hr_payroll_payment_date();
revoke all on function private.set_hr_payroll_payment_date() from public, anon, authenticated;
