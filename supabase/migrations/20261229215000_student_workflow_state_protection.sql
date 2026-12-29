-- Issue #284: protect student workflow state and expose permission-scoped review RPCs.
insert into identity.permissions(permission_key, description)
values ('students.review.manage', 'Review student applications, sibling links and profile update requests')
on conflict (permission_key) do update set description = excluded.description;

insert into identity.role_permissions(role_id, permission_id)
select r.id, p.id
from identity.roles r
join identity.permissions p on p.permission_key = 'students.review.manage'
where r.name in ('Owner','Admin','Principal','Registrar')
on conflict do nothing;

create or replace function private.guard_student_workflow_state()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_status_field text := tg_argv[0];
  v_actor_field text := tg_argv[1];
  v_time_field text := tg_argv[2];
  v_requester_field text := tg_argv[3];
  v_note_field text := tg_argv[4];
  v_default_status text := tg_argv[5];
  v_allowed_states text[] := string_to_array(tg_argv[6], ',');
  v_old jsonb;
  v_new jsonb;
  v_patch jsonb := '{}'::jsonb;
  v_status text;
begin
  v_new := to_jsonb(new);
  if tg_op = 'INSERT' then
    v_patch := jsonb_build_object(v_status_field, v_default_status, v_actor_field, null, v_time_field, null);
    if v_requester_field <> '' then v_patch := v_patch || jsonb_build_object(v_requester_field, auth.uid()); end if;
    if v_note_field <> '' then v_patch := v_patch || jsonb_build_object(v_note_field, null); end if;
    new := jsonb_populate_record(new, v_patch);
    return new;
  end if;

  v_old := to_jsonb(old);
  if current_setting('app.student_workflow_action', true) <> 'review' then
    v_patch := jsonb_build_object(
      v_status_field, v_old -> v_status_field,
      v_actor_field, v_old -> v_actor_field,
      v_time_field, v_old -> v_time_field
    );
    if v_requester_field <> '' then v_patch := v_patch || jsonb_build_object(v_requester_field, v_old -> v_requester_field); end if;
    if v_note_field <> '' then v_patch := v_patch || jsonb_build_object(v_note_field, v_old -> v_note_field); end if;
    new := jsonb_populate_record(new, v_patch);
    return new;
  end if;

  v_status := v_new ->> v_status_field;
  if v_status is distinct from v_old ->> v_status_field then
    if not (v_status = any(v_allowed_states)) then
      raise exception 'Unsupported student workflow state: %', v_status using errcode = '22023';
    end if;
    v_patch := jsonb_build_object(v_actor_field, auth.uid(), v_time_field, now());
  else
    v_patch := jsonb_build_object(v_actor_field, v_old -> v_actor_field, v_time_field, v_old -> v_time_field);
  end if;
  if v_requester_field <> '' then v_patch := v_patch || jsonb_build_object(v_requester_field, v_old -> v_requester_field); end if;
  new := jsonb_populate_record(new, v_patch);
  return new;
end
$function$;

drop trigger if exists student_service_applications_guard_state on people.student_service_applications;
create trigger student_service_applications_guard_state
before insert or update on people.student_service_applications
for each row execute function private.guard_student_workflow_state(
  'status','reviewed_by','reviewed_at','','review_note','pending','pending,approved,rejected,withdrawn'
);

drop trigger if exists student_sibling_links_guard_state on people.student_sibling_links;
create trigger student_sibling_links_guard_state
before insert or update on people.student_sibling_links
for each row execute function private.guard_student_workflow_state(
  'verification_status','verified_by','verified_at','','','pending','pending,verified,rejected'
);

drop trigger if exists student_profile_update_requests_guard_state on people.student_profile_update_requests;
create trigger student_profile_update_requests_guard_state
before insert or update on people.student_profile_update_requests
for each row execute function private.guard_student_workflow_state(
  'status','reviewed_by','reviewed_at','requested_by','review_note','pending','pending,approved,rejected'
);

create or replace function public.review_student_service_application(
  p_school_id uuid,
  p_application_id uuid,
  p_decision text,
  p_review_note text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare v_updated integer;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id,'students.review.manage') then
    raise exception 'You do not have permission to review student service applications' using errcode = '42501';
  end if;
  if p_decision not in ('approved','rejected') then raise exception 'Decision must be approved or rejected' using errcode = '22023'; end if;
  if p_decision = 'rejected' and nullif(btrim(coalesce(p_review_note,'')),'') is null then
    raise exception 'A rejection reason is required' using errcode = '22023';
  end if;
  perform set_config('app.student_workflow_action','review',true);
  update people.student_service_applications
  set status = p_decision, reviewed_by = auth.uid(), reviewed_at = now(),
      review_note = nullif(btrim(coalesce(p_review_note,'')),''),
      updated_at = now()
  where school_id = p_school_id and id = p_application_id and status = 'pending';
  get diagnostics v_updated = row_count;
  if v_updated <> 1 then raise exception 'Pending service application not found or already reviewed' using errcode = 'P0002'; end if;
end
$function$;

create or replace function public.verify_student_sibling_link(
  p_school_id uuid,
  p_link_id uuid,
  p_decision text,
  p_review_note text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_updated integer;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id,'students.review.manage') then
    raise exception 'You do not have permission to verify sibling links' using errcode = '42501';
  end if;
  if p_decision not in ('verified','rejected') then raise exception 'Decision must be verified or rejected' using errcode = '22023'; end if;
  if p_decision = 'rejected' and nullif(btrim(coalesce(p_review_note,'')),'') is null then
    raise exception 'A rejection reason is required' using errcode = '22023';
  end if;
  perform set_config('app.student_workflow_action','review',true);
  update people.student_sibling_links
  set verification_status = p_decision, verified_by = auth.uid(), verified_at = now(),
      notes = case when nullif(btrim(coalesce(p_review_note,'')),'') is not null
        then concat_ws(E'\n', nullif(notes,''), 'Review: ' || btrim(p_review_note)) else notes end
  where school_id = p_school_id and id = p_link_id and verification_status = 'pending';
  get diagnostics v_updated = row_count;
  if v_updated <> 1 then raise exception 'Pending sibling link not found or already reviewed' using errcode = 'P0002'; end if;
end
$function$;

create or replace function public.review_student_profile_update_request(
  p_school_id uuid,
  p_request_id uuid,
  p_decision text,
  p_review_note text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_request people.student_profile_update_requests%rowtype;
  v_changes jsonb;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id,'students.review.manage') then
    raise exception 'You do not have permission to review student profile requests' using errcode='42501';
  end if;
  if p_decision not in ('approved','rejected') then
    raise exception 'Decision must be approved or rejected' using errcode='22023';
  end if;
  if p_decision = 'rejected' and nullif(btrim(coalesce(p_review_note,'')),'') is null then
    raise exception 'A rejection reason is required' using errcode='22023';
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

  perform set_config('app.student_workflow_action','review',true);
  update people.student_profile_update_requests
  set status=p_decision,reviewed_by=auth.uid(),reviewed_at=now(),
      review_note=nullif(btrim(coalesce(p_review_note,'')),''),
      updated_at=now()
  where id=p_request_id and school_id=p_school_id;
end
$function$;

revoke all on function private.guard_student_workflow_state() from public, anon, authenticated;
revoke all on function public.review_student_service_application(uuid,uuid,text,text) from public, anon;
grant execute on function public.review_student_service_application(uuid,uuid,text,text) to authenticated;
revoke all on function public.verify_student_sibling_link(uuid,uuid,text,text) from public, anon;
grant execute on function public.verify_student_sibling_link(uuid,uuid,text,text) to authenticated;
revoke all on function public.review_student_profile_update_request(uuid,uuid,text,text) from public, anon;
grant execute on function public.review_student_profile_update_request(uuid,uuid,text,text) to authenticated;

-- Workflow state is writable only through the narrowly scoped review RPCs.
revoke update on people.student_service_applications from authenticated;
revoke update on people.student_profile_update_requests from authenticated;
revoke update on people.student_sibling_links from authenticated;
grant update (relationship, notes) on people.student_sibling_links to authenticated;
