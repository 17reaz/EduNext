-- Student submodule workspaces: prefects, diary, service applications,
-- sibling verification, profile updates and school-level settings.

create table if not exists people.student_prefects (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  student_id uuid not null,
  title text not null,
  starts_on date not null default current_date,
  ends_on date,
  status text not null default 'active' check (status in ('active','ended','revoked')),
  notes text,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_prefects_student_fk foreign key (school_id,student_id)
    references people.students(school_id,id) on delete cascade,
  constraint student_prefects_dates_check check (ends_on is null or ends_on >= starts_on)
);
create unique index if not exists student_prefects_one_active_role
  on people.student_prefects(school_id,student_id,title) where status='active';
create index if not exists student_prefects_school_status_idx
  on people.student_prefects(school_id,status,starts_on desc);

create table if not exists people.student_diary_entries (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  student_id uuid,
  entry_date date not null default current_date,
  title text not null,
  content text not null,
  category text not null default 'general',
  visibility text not null default 'staff' check (visibility in ('staff','student','parent')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_diary_student_fk foreign key (school_id,student_id)
    references people.students(school_id,id) on delete cascade
);
create index if not exists student_diary_school_date_idx
  on people.student_diary_entries(school_id,entry_date desc);

create table if not exists people.student_service_applications (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  student_id uuid not null,
  application_type text not null,
  details jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','approved','rejected','withdrawn')),
  submitted_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_service_app_student_fk foreign key (school_id,student_id)
    references people.students(school_id,id) on delete cascade,
  constraint student_service_app_details_object check (jsonb_typeof(details)='object')
);
create index if not exists student_service_app_school_status_idx
  on people.student_service_applications(school_id,status,submitted_at desc);

create table if not exists people.student_sibling_links (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  student_id uuid not null,
  sibling_student_id uuid not null,
  relationship text not null default 'Sibling',
  verification_status text not null default 'pending' check (verification_status in ('pending','verified','rejected')),
  notes text,
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  constraint student_sibling_student_fk foreign key (school_id,student_id)
    references people.students(school_id,id) on delete cascade,
  constraint student_sibling_related_fk foreign key (school_id,sibling_student_id)
    references people.students(school_id,id) on delete cascade,
  constraint student_sibling_not_self check (student_id <> sibling_student_id),
  constraint student_sibling_pair_unique unique (school_id,student_id,sibling_student_id)
);
create index if not exists student_sibling_school_status_idx
  on people.student_sibling_links(school_id,verification_status,created_at desc);

create table if not exists people.student_profile_update_requests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  student_id uuid not null,
  requested_changes jsonb not null,
  reason text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  requested_by uuid references auth.users(id) on delete set null default auth.uid(),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_profile_update_student_fk foreign key (school_id,student_id)
    references people.students(school_id,id) on delete cascade,
  constraint student_profile_update_object check (jsonb_typeof(requested_changes)='object')
);
create index if not exists student_profile_update_school_status_idx
  on people.student_profile_update_requests(school_id,status,created_at desc);

create table if not exists people.student_module_settings (
  school_id uuid primary key references core.schools(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint student_module_settings_object check (jsonb_typeof(settings)='object')
);

do $$
declare t text;
begin
  foreach t in array array[
    'student_prefects','student_diary_entries','student_service_applications',
    'student_sibling_links','student_profile_update_requests','student_module_settings'
  ] loop
    execute format('alter table people.%I enable row level security',t);
    execute format('revoke all on people.%I from anon, authenticated',t);
    execute format('grant select, insert, update, delete on people.%I to authenticated',t);
    execute format('drop policy if exists %I on people.%I',t||'_select',t);
    execute format('create policy %I on people.%I for select to authenticated using (private.has_school_permission(school_id,''students.view''))',t||'_select',t);
    execute format('drop policy if exists %I on people.%I',t||'_insert',t);
    execute format('create policy %I on people.%I for insert to authenticated with check (private.has_school_permission(school_id,''students.create'') or private.has_school_permission(school_id,''students.update''))',t||'_insert',t);
    execute format('drop policy if exists %I on people.%I',t||'_update',t);
    execute format('create policy %I on people.%I for update to authenticated using (private.has_school_permission(school_id,''students.update'')) with check (private.has_school_permission(school_id,''students.update''))',t||'_update',t);
    execute format('drop policy if exists %I on people.%I',t||'_delete',t);
    execute format('create policy %I on people.%I for delete to authenticated using (private.has_school_permission(school_id,''students.update''))',t||'_delete',t);
  end loop;
end $$;

create or replace function public.review_student_profile_update_request(
  p_school_id uuid,
  p_request_id uuid,
  p_decision text,
  p_review_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_request people.student_profile_update_requests%rowtype;
  v_changes jsonb;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id,'students.update') then
    raise exception 'You do not have permission to review student profile requests' using errcode='42501';
  end if;
  if p_decision not in ('approved','rejected') then
    raise exception 'Decision must be approved or rejected' using errcode='22023';
  end if;

  select * into v_request
  from people.student_profile_update_requests
  where school_id=p_school_id and id=p_request_id
  for update;
  if not found then raise exception 'Profile update request not found' using errcode='P0002'; end if;
  if v_request.status <> 'pending' then raise exception 'This request has already been reviewed' using errcode='23514'; end if;

  if p_decision='approved' then
    v_changes := v_request.requested_changes;
    if exists (
      select 1 from jsonb_object_keys(v_changes) as requested_key(key)
      where key not in (
        'first_name','last_name','date_of_birth','gender','phone','email',
        'present_address','permanent_address','emergency_contact_name','emergency_contact_phone'
      )
    ) then raise exception 'Request contains unsupported profile fields' using errcode='22023'; end if;
    if v_changes ? 'first_name' and nullif(btrim(v_changes->>'first_name'),'') is null then
      raise exception 'First name cannot be empty' using errcode='22023';
    end if;

    update people.students set
      first_name=coalesce(v_changes->>'first_name',first_name),
      last_name=case when v_changes ? 'last_name' then nullif(btrim(v_changes->>'last_name'),'') else last_name end,
      date_of_birth=case when v_changes ? 'date_of_birth' then nullif(v_changes->>'date_of_birth','')::date else date_of_birth end,
      gender=case when v_changes ? 'gender' then nullif(v_changes->>'gender','') else gender end,
      phone=case when v_changes ? 'phone' then nullif(btrim(v_changes->>'phone'),'') else phone end,
      email=case when v_changes ? 'email' then nullif(lower(btrim(v_changes->>'email')),'') else email end,
      present_address=case when v_changes ? 'present_address' then nullif(btrim(v_changes->>'present_address'),'') else present_address end,
      permanent_address=case when v_changes ? 'permanent_address' then nullif(btrim(v_changes->>'permanent_address'),'') else permanent_address end,
      emergency_contact_name=case when v_changes ? 'emergency_contact_name' then nullif(btrim(v_changes->>'emergency_contact_name'),'') else emergency_contact_name end,
      emergency_contact_phone=case when v_changes ? 'emergency_contact_phone' then nullif(btrim(v_changes->>'emergency_contact_phone'),'') else emergency_contact_phone end
    where school_id=p_school_id and id=v_request.student_id;
  end if;

  update people.student_profile_update_requests
  set status=p_decision,reviewed_by=auth.uid(),reviewed_at=now(),
      review_note=nullif(btrim(coalesce(p_review_note,'')),''),
      updated_at=now()
  where id=p_request_id and school_id=p_school_id;
end;
$function$;
revoke all on function public.review_student_profile_update_request(uuid,uuid,text,text) from public,anon;
grant execute on function public.review_student_profile_update_request(uuid,uuid,text,text) to authenticated;
