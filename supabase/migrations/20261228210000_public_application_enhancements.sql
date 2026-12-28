-- Public application portal completion: secure uploads, alumni directory/events, visual form metadata and notifications.
alter table public.application_submissions add column if not exists upload_token_hash text;
alter table public.application_submissions add column if not exists upload_token_expires_at timestamptz;
alter table public.application_portal_settings add column if not exists notification_email text;
alter table public.application_portal_settings add column if not exists notification_phone text;
alter table public.application_portal_settings add column if not exists max_documents_per_application smallint not null default 8 check (max_documents_per_application between 1 and 12);
alter table public.application_portal_settings add column if not exists allowed_document_types text[] not null default array['cv','certificate','photo','other']::text[];

do $block$ begin
 if not exists(select 1 from pg_constraint where conname='application_submissions_school_id_id_key' and conrelid='public.application_submissions'::regclass) then
  alter table public.application_submissions add constraint application_submissions_school_id_id_key unique(school_id,id);
 end if;
end $block$;

create table if not exists public.application_documents (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references core.schools(id) on delete cascade,
 submission_id uuid not null,
 document_type text not null check (document_type in ('cv','certificate','photo','other')),
 file_name text not null,
 mime_type text not null,
 size_bytes bigint not null check (size_bytes between 1 and 10485760),
 storage_path text not null unique,
 uploaded_at timestamptz not null default now(),
 foreign key (school_id,submission_id) references public.application_submissions(school_id,id) on delete cascade
);
create index if not exists application_documents_submission_idx on public.application_documents(school_id,submission_id,uploaded_at);
alter table public.application_documents enable row level security;
grant select,delete on public.application_documents to authenticated;
drop policy if exists application_documents_school_read on public.application_documents;
create policy application_documents_school_read on public.application_documents for select to authenticated
 using (private.has_school_permission(school_id,'applications.view.view') or private.has_school_permission(school_id,'applications.manage.manage'));
drop policy if exists application_documents_school_delete on public.application_documents;
create policy application_documents_school_delete on public.application_documents for delete to authenticated
 using (private.has_school_permission(school_id,'applications.manage.manage'));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('application-documents','application-documents',false,10485760,array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists application_documents_storage_read on storage.objects;
create policy application_documents_storage_read on storage.objects for select to authenticated
 using (bucket_id='application-documents' and private.has_school_permission(((storage.foldername(name))[1])::uuid,'applications.view.view'));
drop policy if exists application_documents_storage_delete on storage.objects;
create policy application_documents_storage_delete on storage.objects for delete to authenticated
 using (bucket_id='application-documents' and private.has_school_permission(((storage.foldername(name))[1])::uuid,'applications.manage.manage'));

create or replace function public.validate_public_application_upload(p_submission_id uuid,p_upload_token text)
returns jsonb language plpgsql security definer set search_path='' as $function$
declare v_submission public.application_submissions%rowtype; v_max smallint;
begin
 select * into v_submission from public.application_submissions where id=p_submission_id;
 if not found or v_submission.upload_token_expires_at<now()
   or v_submission.upload_token_hash is null
   or v_submission.upload_token_hash<>encode(pg_catalog.sha256(convert_to(coalesce(p_upload_token,''),'UTF8')),'hex') then
   raise exception 'Upload link is invalid or expired.';
 end if;
 select max_documents_per_application into v_max from public.application_portal_settings where school_id=v_submission.school_id;
 if (select count(*) from public.application_documents where school_id=v_submission.school_id and submission_id=v_submission.id)>=coalesce(v_max,8) then
   raise exception 'Maximum document count reached.';
 end if;
 return jsonb_build_object('school_id',v_submission.school_id,'application_type',v_submission.application_type,'application_no',v_submission.application_no);
end; $function$;
revoke all on function public.validate_public_application_upload(uuid,text) from public,anon,authenticated;
grant execute on function public.validate_public_application_upload(uuid,text) to service_role;

create table if not exists public.application_notification_logs (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references core.schools(id) on delete cascade,
 submission_id uuid not null,
 event_type text not null check (event_type in ('application_submitted','application_reviewed')),
 channel text not null check (channel in ('email','sms')),
 recipient text not null,
 status text not null check (status in ('sent','failed','skipped')),
 provider_message_id text,
 error_message text,
 created_at timestamptz not null default now(),
 foreign key (school_id,submission_id) references public.application_submissions(school_id,id) on delete cascade
);
alter table public.application_notification_logs enable row level security;
grant select on public.application_notification_logs to authenticated;
drop policy if exists application_notification_logs_read on public.application_notification_logs;
create policy application_notification_logs_read on public.application_notification_logs for select to authenticated
 using (private.has_school_permission(school_id,'applications.view.view') or private.has_school_permission(school_id,'applications.manage.manage'));

create or replace function public.get_application_notification_context(p_submission_id uuid,p_upload_token text default null)
returns jsonb language plpgsql stable security definer set search_path='' as $function$
declare v_s public.application_submissions%rowtype; v_cfg public.application_portal_settings%rowtype;
begin
 select * into v_s from public.application_submissions where id=p_submission_id;
 if not found then raise exception 'Application not found.'; end if;
 if auth.uid() is null then
   if p_upload_token is null or v_s.upload_token_hash is null or v_s.upload_token_expires_at<now()
    or v_s.upload_token_hash<>encode(pg_catalog.sha256(convert_to(p_upload_token,'UTF8')),'hex') then
    raise exception 'Notification request is not authorized.';
   end if;
 elsif not private.has_school_permission(v_s.school_id,'applications.manage.manage') then
   raise exception 'You do not have permission to send application notifications.';
 end if;
 select * into v_cfg from public.application_portal_settings where school_id=v_s.school_id;
 return jsonb_build_object('school_id',v_s.school_id,'application_no',v_s.application_no,'application_type',v_s.application_type,
 'full_name',v_s.full_name,'email',v_s.email,'phone',v_s.phone,'status',case when v_s.admission_applicant_id is not null then (select a.status from admission.applicants a where a.id=v_s.admission_applicant_id and a.school_id=v_s.school_id) else v_s.status end,
 'notification_email',v_cfg.notification_email,'notification_phone',v_cfg.notification_phone,'school_name',(select s.name from core.schools s where s.id=v_s.school_id));
end; $function$;
revoke all on function public.get_application_notification_context(uuid,text) from public;
grant execute on function public.get_application_notification_context(uuid,text) to anon,authenticated;

alter table alumni.records add column if not exists batch_name text;
alter table alumni.records add column if not exists current_occupation text;
alter table alumni.records add column if not exists city text;
alter table alumni.records add column if not exists profile_visibility boolean not null default false;
alter table alumni.records add column if not exists profile_photo_path text;
alter table alumni.records add column if not exists updated_at timestamptz not null default now();
create index if not exists alumni_public_directory_idx on alumni.records(school_id,graduation_year,full_name) where profile_visibility=true;

do $block$ begin
 if not exists(select 1 from pg_constraint where conname='alumni_records_school_id_id_key' and conrelid='alumni.records'::regclass) then
  alter table alumni.records add constraint alumni_records_school_id_id_key unique(school_id,id);
 end if;
end $block$;

create table if not exists alumni.events (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references core.schools(id) on delete cascade,
 title text not null check(char_length(btrim(title)) between 3 and 180),
 slug text not null,
 description text,
 event_type text not null default 'reunion' check(event_type in ('reunion','meetup','career','networking','other')),
 starts_at timestamptz not null,
 ends_at timestamptz,
 venue text,
 capacity integer check(capacity is null or capacity>0),
 registration_deadline timestamptz,
 status text not null default 'draft' check(status in ('draft','published','cancelled','completed')),
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(school_id,slug),
 unique(school_id,id),
 check(ends_at is null or ends_at>=starts_at)
);
create index if not exists alumni_events_school_start_idx on alumni.events(school_id,starts_at desc);
create table if not exists alumni.event_registrations (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references core.schools(id) on delete cascade,
 event_id uuid not null,
 alumni_id uuid,
 full_name text not null,
 email text,
 phone text,
 notes text,
 status text not null default 'registered' check(status in ('registered','cancelled','attended','no_show')),
 created_at timestamptz not null default now(),
 foreign key(school_id,event_id) references alumni.events(school_id,id) on delete cascade,
 foreign key(school_id,alumni_id) references alumni.records(school_id,id) on delete set null,
 unique(event_id,email)
);
create index if not exists alumni_event_registrations_idx on alumni.event_registrations(school_id,event_id,created_at desc);
alter table alumni.events enable row level security;
alter table alumni.event_registrations enable row level security;
grant select,insert,update,delete on alumni.events,alumni.event_registrations to authenticated;
drop policy if exists alumni_events_manage on alumni.events;
create policy alumni_events_manage on alumni.events for all to authenticated
 using(private.has_school_permission(school_id,'alumni.events.manage'))
 with check(private.has_school_permission(school_id,'alumni.events.manage'));
drop policy if exists alumni_event_registrations_manage on alumni.event_registrations;
create policy alumni_event_registrations_manage on alumni.event_registrations for all to authenticated
 using(private.has_school_permission(school_id,'alumni.events.manage'))
 with check(private.has_school_permission(school_id,'alumni.events.manage'));
insert into identity.permissions(permission_key,description) values
 ('alumni.directory.view','View alumni directory'),('alumni.events.manage','Manage alumni reunions and events')
on conflict(permission_key) do update set description=excluded.description;
insert into identity.role_permissions(role_id,permission_id)
select r.id,p.id from identity.roles r cross join identity.permissions p
where p.permission_key in ('alumni.directory.view','alumni.events.manage')
and r.name in ('Owner','Admin','Principal','Alumni Coordinator')
on conflict do nothing;

create or replace function public.get_public_alumni_hub(p_school_slug text)
returns jsonb language plpgsql stable security definer set search_path='' as $function$
declare v_school core.schools%rowtype;
begin
 select * into v_school from core.schools where slug=lower(btrim(p_school_slug)) and status<>'suspended';
 if not found then return null; end if;
 return jsonb_build_object('school_name',v_school.name,
  'alumni',(select coalesce(jsonb_agg(jsonb_build_object('full_name',a.full_name,'graduation_year',a.graduation_year,'batch_name',a.batch_name,'current_occupation',a.current_occupation,'city',a.city,'profile_photo_path',a.profile_photo_path) order by a.graduation_year desc,a.full_name),'[]'::jsonb) from alumni.records a where a.school_id=v_school.id and a.profile_visibility=true),
  'events',(select coalesce(jsonb_agg(jsonb_build_object('title',e.title,'slug',e.slug,'description',e.description,'event_type',e.event_type,'starts_at',e.starts_at,'ends_at',e.ends_at,'venue',e.venue,'registration_deadline',e.registration_deadline) order by e.starts_at),'[]'::jsonb) from alumni.events e where e.school_id=v_school.id and e.status='published' and e.starts_at>now()-interval '1 day'));
end; $function$;
revoke all on function public.get_public_alumni_hub(text) from public;
grant execute on function public.get_public_alumni_hub(text) to anon,authenticated;

create or replace function public.register_public_alumni_event(p_school_slug text,p_event_slug text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $function$
declare v_school core.schools%rowtype; v_event alumni.events%rowtype; v_id uuid; v_name text; v_email text; v_phone text;
begin
 if jsonb_typeof(p_payload)<>'object' or pg_catalog.octet_length(p_payload::text)>4096 then raise exception 'Invalid registration details.'; end if;
 select * into v_school from core.schools where slug=lower(btrim(p_school_slug)) and status<>'suspended';
 if not found then raise exception 'School not found.'; end if;
 select * into v_event from alumni.events where school_id=v_school.id and slug=lower(btrim(p_event_slug)) and status='published' for update;
 if not found or v_event.starts_at<now() or (v_event.registration_deadline is not null and v_event.registration_deadline<now()) then raise exception 'Registration is closed.'; end if;
 v_name:=btrim(coalesce(p_payload->>'full_name','')); v_email:=nullif(lower(btrim(p_payload->>'email')),''); v_phone:=nullif(regexp_replace(coalesce(p_payload->>'phone',''),'[[:space:]-]','','g'),'');
 if char_length(v_name)<2 or (v_email is null and v_phone is null) then raise exception 'Enter your name and at least one contact method.'; end if;
 if v_email is not null and (char_length(v_email)>254 or v_email !~ '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$') then raise exception 'Enter a valid email address.'; end if;
 if v_phone is not null and v_phone !~ '^\\+?[0-9]{7,15}$' then raise exception 'Enter a valid phone number.'; end if;
 if v_event.capacity is not null and (select count(*) from alumni.event_registrations where event_id=v_event.id and status='registered')>=v_event.capacity then raise exception 'This event has reached its capacity.'; end if;
 insert into alumni.event_registrations(school_id,event_id,full_name,email,phone,notes)
 values(v_school.id,v_event.id,v_name,v_email,v_phone,nullif(btrim(p_payload->>'notes'),'')) returning id into v_id;
 return jsonb_build_object('registration_id',v_id,'event_title',v_event.title);
exception when unique_violation then raise exception 'You are already registered for this event.';
end; $function$;
revoke all on function public.register_public_alumni_event(text,text,jsonb) from public;
grant execute on function public.register_public_alumni_event(text,text,jsonb) to anon,authenticated;

create or replace function public.submit_public_application(
  p_school_slug text,p_application_type text,p_payload jsonb,p_honeypot text default ''
) returns jsonb language plpgsql security definer set search_path='' as $function$
declare
  v_school core.schools%rowtype; v_settings public.application_portal_settings%rowtype;
  v_name text; v_email text; v_phone text; v_no text; v_id uuid;
  v_student_id uuid; v_session uuid; v_fee numeric:=0; v_year text:=to_char(current_date,'YYYY'); v_upload_token text;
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

  if jsonb_typeof(v_settings.form_fields->p_application_type)='array' and exists (
    select 1 from jsonb_array_elements(v_settings.form_fields->p_application_type) f
    where f->>'required'='true' and coalesce(f->>'enabled','true')<>'false'
      and coalesce(f->>'key','') ~ '^[a-z][a-z0-9_]{1,39}$'
      and nullif(btrim(coalesce(p_payload->>(f->>'key'),'')),'') is null
  ) then raise exception 'Complete all required custom fields.'; end if;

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

  v_upload_token:=encode(extensions.gen_random_bytes(32),'hex');
  insert into public.application_submissions(school_id,application_type,application_no,full_name,email,phone,payload,admission_applicant_id,upload_token_hash,upload_token_expires_at)
  values(v_school.id,p_application_type,v_no,v_name,v_email,v_phone,p_payload,v_student_id,encode(pg_catalog.sha256(convert_to(v_upload_token,'UTF8')),'hex'),now()+interval '48 hours')
  returning id into v_id;
  return jsonb_build_object('id',v_id,'application_no',v_no,'upload_token',v_upload_token);
end; $function$;
revoke all on function public.submit_public_application(text,text,jsonb,text) from public;
grant execute on function public.submit_public_application(text,text,jsonb,text) to anon,authenticated;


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
  if v_submission.application_type='alumni' and p_status='approved' then
    insert into alumni.records(school_id,full_name,graduation_year,email,phone,batch_name,current_occupation,city,profile_visibility)
    values(p_school_id,v_submission.full_name,
      case when v_submission.payload->>'passing_year' ~ '^[0-9]{4}$' then (v_submission.payload->>'passing_year')::smallint else null end,v_submission.email,v_submission.phone,
      nullif(btrim(v_submission.payload->>'batch_name'),''),nullif(btrim(v_submission.payload->>'position'),''),
      nullif(btrim(v_submission.payload->>'city'),''),coalesce(v_submission.payload->>'public_profile' in ('true','1','yes'),false))
    on conflict do nothing;
  end if;
end; $function$;
revoke all on function public.review_public_application(uuid,uuid,text,text) from public,anon;
grant execute on function public.review_public_application(uuid,uuid,text,text) to authenticated;

      and nullif(btrim(coalesce(p_payload->>(f->>'key'),'')),'') is null
  ) then raise exception 'Complete all required custom fields.'; end if;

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

  v_upload_token:=encode(extensions.gen_random_bytes(32),'hex');
  insert into public.application_submissions(school_id,application_type,application_no,full_name,email,phone,payload,admission_applicant_id,upload_token_hash,upload_token_expires_at)
  values(v_school.id,p_application_type,v_no,v_name,v_email,v_phone,p_payload,v_student_id,encode(pg_catalog.sha256(convert_to(v_upload_token,'UTF8')),'hex'),now()+interval '48 hours')
  returning id into v_id;
  return jsonb_build_object('id',v_id,'application_no',v_no,'upload_token',v_upload_token);
end; $function$;
revoke all on function public.submit_public_application(text,text,jsonb,text) from public;
grant execute on function public.submit_public_application(text,text,jsonb,text) to anon,authenticated;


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
  if v_submission.application_type='alumni' and p_status='approved' then
    insert into alumni.records(school_id,full_name,graduation_year,email,phone,batch_name,current_occupation,city,profile_visibility)
    values(p_school_id,v_submission.full_name,
      case when v_submission.payload->>'passing_year' ~ '^[0-9]{4}$' then (v_submission.payload->>'passing_year')::smallint else null end,v_submission.email,v_submission.phone,
      nullif(btrim(v_submission.payload->>'batch_name'),''),nullif(btrim(v_submission.payload->>'position'),''),
      nullif(btrim(v_submission.payload->>'city'),''),coalesce(v_submission.payload->>'public_profile' in ('true','1','yes'),false))
    on conflict do nothing;
  end if;
end; $function$;
revoke all on function public.review_public_application(uuid,uuid,text,text) from public,anon;
grant execute on function public.review_public_application(uuid,uuid,text,text) to authenticated;
