-- Public, tenant-scoped application portal for students, teachers, staff and alumni.
create table if not exists public.application_portal_settings (
  school_id uuid primary key references core.schools(id) on delete cascade,
  is_published boolean not null default false,
  student_enabled boolean not null default true,
  teacher_enabled boolean not null default true,
  staff_enabled boolean not null default true,
  alumni_enabled boolean not null default true,
  welcome_message text,
  instructions text,
  form_fields jsonb not null default '{}'::jsonb check (jsonb_typeof(form_fields) = 'object'),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.application_submissions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  application_type text not null check (application_type in ('student','teacher','staff','alumni')),
  application_no text not null,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 160),
  email text,
  phone text,
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  status text not null default 'submitted' check (status in ('submitted','under_review','shortlisted','more_information_required','approved','rejected','withdrawn')),
  admission_applicant_id uuid,
  review_note text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, application_no),
  foreign key (school_id, admission_applicant_id) references admission.applicants(school_id,id)
);
create index if not exists application_submissions_school_type_created_idx
  on public.application_submissions(school_id, application_type, created_at desc);
create index if not exists application_submissions_school_status_idx
  on public.application_submissions(school_id, status, created_at desc);
create index if not exists application_submissions_contact_idx
  on public.application_submissions(school_id, lower(email), phone);

alter table public.application_portal_settings enable row level security;
alter table public.application_submissions enable row level security;
grant select, insert, update, delete on public.application_portal_settings to authenticated;
grant select, update on public.application_submissions to authenticated;
drop policy if exists application_portal_settings_school_manage on public.application_portal_settings;
create policy application_portal_settings_school_manage on public.application_portal_settings
  for all to authenticated using (
    private.has_school_permission(school_id,'applications.settings.view')
    or private.has_school_permission(school_id,'applications.manage.manage')
  ) with check (
    private.has_school_permission(school_id,'applications.settings.view')
    or private.has_school_permission(school_id,'applications.manage.manage')
  );
drop policy if exists application_submissions_school_read on public.application_submissions;
create policy application_submissions_school_read on public.application_submissions
  for select to authenticated using (
    private.has_school_permission(school_id,'applications.view.view')
    or private.has_school_permission(school_id,'applications.manage.manage')
  );
drop policy if exists application_submissions_school_update on public.application_submissions;
create policy application_submissions_school_update on public.application_submissions
  for update to authenticated using (
    private.has_school_permission(school_id,'applications.manage.manage')
  ) with check (
    private.has_school_permission(school_id,'applications.manage.manage')
  );

insert into identity.permissions(permission_key,description) values
 ('applications.view.view','View public applications'),
 ('applications.manage.manage','Review and manage public applications'),
 ('applications.settings.view','Manage public application portal settings')
on conflict(permission_key) do update set description=excluded.description;
insert into identity.role_permissions(role_id,permission_id)
select r.id,p.id from identity.roles r cross join identity.permissions p
where p.permission_key like 'applications.%'
and (r.name in ('Owner','Admin','Principal','Admission Officer','HR Manager'))
on conflict do nothing;

create or replace function public.get_public_application_portal(p_school_slug text)
returns jsonb language plpgsql stable security definer set search_path='' as $function$
declare v_school core.schools%rowtype; v_settings public.application_portal_settings%rowtype;
begin
  select * into v_school from core.schools where slug=lower(btrim(p_school_slug)) and status <> 'suspended';
  if not found then return null; end if;
  select * into v_settings from public.application_portal_settings where school_id=v_school.id;
  return jsonb_build_object(
    'school_id',v_school.id,'school_name',v_school.name,'slug',v_school.slug,
    'logo_url',v_school.logo_url,'address',v_school.address,'phone',v_school.phone,
    'is_published',coalesce(v_settings.is_published,false),
    'student_enabled',coalesce(v_settings.student_enabled,true),
    'teacher_enabled',coalesce(v_settings.teacher_enabled,true),
    'staff_enabled',coalesce(v_settings.staff_enabled,true),
    'alumni_enabled',coalesce(v_settings.alumni_enabled,true),
    'welcome_message',v_settings.welcome_message,'instructions',v_settings.instructions,
    'form_fields',coalesce(v_settings.form_fields,'{}'::jsonb),
    'classes',(select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name) order by c.numeric_level),'[]'::jsonb)
      from academics.classes c where c.school_id=v_school.id)
  );
end; $function$;
revoke all on function public.get_public_application_portal(text) from public;
grant execute on function public.get_public_application_portal(text) to anon,authenticated;

create or replace function public.submit_public_application(
  p_school_slug text,p_application_type text,p_payload jsonb,p_honeypot text default ''
) returns jsonb language plpgsql security definer set search_path='' as $function$
declare
  v_school core.schools%rowtype; v_settings public.application_portal_settings%rowtype;
  v_name text; v_email text; v_phone text; v_no text; v_id uuid;
  v_student_id uuid; v_session uuid; v_fee numeric:=0; v_year text:=to_char(current_date,'YYYY');
begin
  if coalesce(p_honeypot,'') <> '' then raise exception 'Unable to process this application.'; end if;
  if jsonb_typeof(p_payload) <> 'object' or pg_catalog.octet_length(p_payload::text)>32768 then raise exception 'Invalid application details.'; end if;
  if p_application_type not in ('student','teacher','staff','alumni') then raise exception 'Unsupported application type.'; end if;
  select * into v_school from core.schools where slug=lower(btrim(p_school_slug)) and status <> 'suspended';
  if not found then raise exception 'School not found.'; end if;
  select * into v_settings from public.application_portal_settings where school_id=v_school.id;
  if not coalesce(v_settings.is_published,false) then raise exception 'This school is not accepting public applications yet.'; end if;
  if p_application_type='student' and not coalesce((select admission_open from admission.school_settings where school_id=v_school.id),true) then raise exception 'Student admissions are currently closed.'; end if;
  if (p_application_type='student' and not coalesce(v_settings.student_enabled,true))
    or (p_application_type='teacher' and not coalesce(v_settings.teacher_enabled,true))
    or (p_application_type='staff' and not coalesce(v_settings.staff_enabled,true))
    or (p_application_type='alumni' and not coalesce(v_settings.alumni_enabled,true)) then
    raise exception 'This application type is currently closed.';
  end if;

  v_name:=btrim(coalesce(p_payload->>'full_name',''));
  v_email:=nullif(lower(btrim(coalesce(p_payload->>'email',p_payload->>'applicant_email',''))),'');
  v_phone:=nullif(regexp_replace(btrim(coalesce(p_payload->>'phone',p_payload->>'applicant_phone','')),'[[:space:]-]','','g'),'');
  if char_length(v_name) not between 2 and 160 then raise exception 'Enter your full name (2–160 characters).'; end if;
  if v_email is null and v_phone is null then raise exception 'Provide at least one email address or phone number.'; end if;
  if v_email is not null and (char_length(v_email)>254 or v_email !~ '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$') then raise exception 'Enter a valid email address.'; end if;
  if v_phone is not null and v_phone !~ '^\+?[0-9]{7,15}$' then raise exception 'Enter a valid phone number.'; end if;
  if exists(select 1 from public.application_submissions s where s.school_id=v_school.id
    and s.application_type=p_application_type and s.created_at>now()-interval '60 seconds'
    and ((v_email is not null and lower(s.email)=v_email) or (v_phone is not null and s.phone=v_phone))) then
    raise exception 'A recent application was already received. Please wait before trying again.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(case when p_application_type='student' then v_school.id::text||':'||v_year else v_school.id::text||':'||p_application_type||':'||v_year end,0));
  if p_application_type='student' then
      select academic_session_id,application_fee into v_session,v_fee
      from admission.school_settings where school_id=v_school.id;
    v_no:='APP-'||v_year||'-'||lpad((coalesce((select max(split_part(applicant_no,'-',3)::bigint)
      from admission.applicants where school_id=v_school.id and applicant_no like 'APP-'||v_year||'-%'),0)+1)::text,5,'0');
    insert into admission.applicants(school_id,applicant_no,full_name,date_of_birth,gender,guardian_name,guardian_phone,
      applicant_phone,applicant_email,father_name,mother_name,present_address,previous_school,applied_class_id,
      applied_session_id,application_fee,remarks,status)
    values(v_school.id,v_no,v_name,nullif(p_payload->>'date_of_birth','')::date,
      nullif(initcap(lower(btrim(coalesce(p_payload->>'gender','')))),''),nullif(btrim(p_payload->>'guardian_name'),''),
      nullif(regexp_replace(btrim(coalesce(p_payload->>'guardian_phone','')),'[[:space:]-]','','g'),''),
      v_phone,v_email,nullif(btrim(p_payload->>'father_name'),''),nullif(btrim(p_payload->>'mother_name'),''),
      nullif(btrim(p_payload->>'present_address'),''),nullif(btrim(p_payload->>'previous_school'),''),
      nullif(p_payload->>'applied_class_id','')::uuid,v_session,v_fee,nullif(btrim(p_payload->>'message'),''),'submitted')
    returning id into v_student_id;
  else
    v_no:='PUB-'||upper(substr(p_application_type,1,3))||'-'||v_year||'-'||lpad((coalesce((select max(split_part(application_no,'-',4)::bigint)
      from public.application_submissions where school_id=v_school.id and application_type=p_application_type
      and application_no like 'PUB-'||upper(substr(p_application_type,1,3))||'-'||v_year||'-%'),0)+1)::text,5,'0');
  end if;

  insert into public.application_submissions(school_id,application_type,application_no,full_name,email,phone,payload,admission_applicant_id)
  values(v_school.id,p_application_type,v_no,v_name,v_email,v_phone,p_payload,v_student_id)
  returning id into v_id;
  return jsonb_build_object('id',v_id,'application_no',v_no);
end; $function$;
revoke all on function public.submit_public_application(text,text,jsonb,text) from public;
grant execute on function public.submit_public_application(text,text,jsonb,text) to anon,authenticated;

create or replace function public.track_public_application(p_school_slug text,p_application_no text,p_contact text)
returns jsonb language plpgsql stable security definer set search_path='' as $function$
declare v_result jsonb;
begin
  select jsonb_build_object('application_no',s.application_no,'application_type',s.application_type,
    'full_name',s.full_name,'status',case when s.admission_applicant_id is not null then a.status else s.status end,
    'submitted_at',s.created_at)
  into v_result
  from public.application_submissions s join core.schools c on c.id=s.school_id
  left join admission.applicants a on a.school_id=s.school_id and a.id=s.admission_applicant_id
  where c.slug=lower(btrim(p_school_slug)) and s.application_no=upper(btrim(p_application_no))
    and (lower(coalesce(s.email,''))=lower(btrim(p_contact)) or s.phone=regexp_replace(btrim(p_contact),'[[:space:]-]','','g'));
  return v_result;
end; $function$;
revoke all on function public.track_public_application(text,text,text) from public;
grant execute on function public.track_public_application(text,text,text) to anon,authenticated;

create or replace function public.sync_admission_status_to_public_application()
returns trigger language plpgsql security definer set search_path='' as $function$
begin
  if new.status is distinct from old.status then
    update public.application_submissions set status=case new.status
      when 'submitted' then 'submitted'
      when 'under_review' then 'under_review'
      when 'assessment_scheduled' then 'under_review'
      when 'waitlisted' then 'shortlisted'
      when 'accepted' then 'approved'
      when 'enrolled' then 'approved'
      when 'rejected' then 'rejected'
      when 'withdrawn' then 'withdrawn'
      else status end,
      updated_at=now()
    where admission_applicant_id=new.id and school_id=new.school_id;
  end if;
  return new;
end; $function$;
revoke all on function public.sync_admission_status_to_public_application() from public,anon,authenticated;
drop trigger if exists admission_status_sync_public_application on admission.applicants;
create trigger admission_status_sync_public_application
after update of status on admission.applicants
for each row execute function public.sync_admission_status_to_public_application();

create or replace function public.review_public_application(
  p_school_id uuid,p_submission_id uuid,p_status text,p_review_note text default null
) returns void language plpgsql security definer set search_path='' as $function$
declare v_submission public.application_submissions%rowtype;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id,'applications.manage.manage') then
    raise exception 'You do not have permission to review public applications.';
  end if;
  if p_status not in ('under_review','shortlisted','more_information_required','approved','rejected','withdrawn') then
    raise exception 'Unsupported application status.';
  end if;
  select * into v_submission from public.application_submissions
    where id=p_submission_id and school_id=p_school_id for update;
  if not found then raise exception 'Application not found in this school.'; end if;
  update public.application_submissions set status=p_status,review_note=nullif(btrim(p_review_note),''),
    reviewed_by=auth.uid(),reviewed_at=now(),updated_at=now()
    where id=p_submission_id and school_id=p_school_id;
  if v_submission.admission_applicant_id is not null then
    update admission.applicants set status=case p_status
      when 'under_review' then 'under_review' when 'shortlisted' then 'waitlisted'
      when 'approved' then 'accepted' when 'rejected' then 'rejected'
      when 'withdrawn' then 'withdrawn' else status end,
      remarks=coalesce(nullif(btrim(p_review_note),''),remarks),reviewed_by=auth.uid(),reviewed_at=now()
    where id=v_submission.admission_applicant_id and school_id=p_school_id;
  end if;
end; $function$;
revoke all on function public.review_public_application(uuid,uuid,text,text) from public,anon;
grant execute on function public.review_public_application(uuid,uuid,text,text) to authenticated;
