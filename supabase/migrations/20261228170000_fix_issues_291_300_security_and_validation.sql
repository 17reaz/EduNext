-- Resolve EduNext issues #291-#300 with additive, forward-only database hardening.
begin;

-- #293: the self-service staff directory is sensitive and requires its dedicated permission.
create or replace function public.get_school_staff_directory(p_school_id uuid)
returns table (id uuid, user_id uuid, employee_code text, full_name text, designation text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not private.is_school_member(p_school_id) then
    raise exception 'School membership required' using errcode = '42501';
  end if;
  if not private.has_school_permission(p_school_id, 'teaching-self-care.employee_directory.view') then
    raise exception 'You do not have permission to view the employee directory' using errcode = '42501';
  end if;
  if not exists (
    select 1 from people.staff s
    where s.school_id = p_school_id and s.user_id = auth.uid() and s.status = 'active'
  ) then
    raise exception 'An active employee account is required' using errcode = '42501';
  end if;
  return query
    select s.id, s.user_id, s.employee_code, s.full_name, s.designation
    from people.staff s
    where s.school_id = p_school_id and s.status = 'active'
    order by s.full_name;
end;
$$;
revoke all on function public.get_school_staff_directory(uuid) from public, anon;
grant execute on function public.get_school_staff_directory(uuid) to authenticated;

-- #294: view-only users may read settings but cannot write them.
drop policy if exists student_module_settings_insert on people.student_module_settings;
create policy student_module_settings_insert on people.student_module_settings
for insert to authenticated
with check (private.has_school_permission(school_id, 'students.update'));
drop policy if exists student_module_settings_update on people.student_module_settings;
create policy student_module_settings_update on people.student_module_settings
for update to authenticated
using (private.has_school_permission(school_id, 'students.update'))
with check (private.has_school_permission(school_id, 'students.update'));

-- #295: audience visibility is an authorization boundary, not just a UI preference.
drop policy if exists student_diary_entries_select on people.student_diary_entries;
create policy student_diary_entries_select on people.student_diary_entries
for select to authenticated
using (
  (
    visibility = 'staff'
    and private.has_school_permission(school_id, 'students.view')
  )
  or (
    visibility = 'student'
    and private.has_school_permission(school_id, 'students.diary.view')
  )
  or (
    visibility = 'parent'
    and private.has_school_permission(school_id, 'students.diary.view')
  )
);

-- #296: enforce limits for direct API writes as well as browser forms.
alter table people.student_diary_entries
  add constraint student_diary_title_length_check
    check (char_length(btrim(title)) between 1 and 160) not valid,
  add constraint student_diary_content_length_check
    check (char_length(btrim(content)) between 1 and 10000) not valid;

-- #297: external requester policy is enforced even for direct PostgREST inserts.
create or replace function admin_service.enforce_external_requester_setting()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_allow_external boolean;
begin
  if new.requested_for in ('visitor', 'other') then
    select coalesce((settings ->> 'allow_external_requesters')::boolean, true)
      into v_allow_external
      from admin_service.school_settings
      where school_id = new.school_id;
    if not coalesce(v_allow_external, true) then
      raise exception 'External requesters are disabled for this school'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists admin_service_external_requester_guard on admin_service.requests;
create trigger admin_service_external_requester_guard
before insert or update of requested_for, school_id on admin_service.requests
for each row execute function admin_service.enforce_external_requester_setting();
revoke all on function admin_service.enforce_external_requester_setting() from public, anon, authenticated;

-- #298: validate JSON values before casting or applying a requested student profile update.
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
  v_key text;
  v_value text;
  v_max_length integer;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'students.update') then
    raise exception 'You do not have permission to review student profile requests' using errcode = '42501';
  end if;
  if p_decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected' using errcode = '22023';
  end if;

  select * into v_request
  from people.student_profile_update_requests
  where school_id = p_school_id and id = p_request_id
  for update;
  if not found then raise exception 'Profile update request not found' using errcode = 'P0002'; end if;
  if v_request.status <> 'pending' then
    raise exception 'This request has already been reviewed' using errcode = '23514';
  end if;

  if p_decision = 'approved' then
    v_changes := v_request.requested_changes;
    if v_changes is null or jsonb_typeof(v_changes) <> 'object' then
      raise exception 'Requested profile changes must be a JSON object' using errcode = '22023';
    end if;
    if exists (
      select 1 from jsonb_object_keys(v_changes) as requested_key(key)
      where key not in (
        'first_name','last_name','date_of_birth','gender','phone','email',
        'present_address','permanent_address','emergency_contact_name','emergency_contact_phone'
      )
    ) then
      raise exception 'Request contains unsupported profile fields' using errcode = '22023';
    end if;

    for v_key in select jsonb_object_keys(v_changes) loop
      if jsonb_typeof(v_changes -> v_key) not in ('string', 'null') then
        raise exception 'Profile field % must be a string or null', v_key using errcode = '22023';
      end if;
      if jsonb_typeof(v_changes -> v_key) = 'string' then
        v_value := v_changes ->> v_key;
        v_max_length := case v_key
          when 'first_name' then 120
          when 'last_name' then 120
          when 'date_of_birth' then 10
          when 'gender' then 40
          when 'phone' then 40
          when 'email' then 254
          when 'present_address' then 500
          when 'permanent_address' then 500
          when 'emergency_contact_name' then 120
          when 'emergency_contact_phone' then 40
          else 0
        end;
        if char_length(v_value) > v_max_length then
          raise exception 'Profile field % exceeds its maximum length of % characters', v_key, v_max_length
            using errcode = '22023';
        end if;
      end if;
    end loop;

    if v_changes ? 'first_name'
      and nullif(btrim(v_changes ->> 'first_name'), '') is null then
      raise exception 'First name cannot be empty' using errcode = '22023';
    end if;

    if v_changes ? 'date_of_birth' and nullif(v_changes ->> 'date_of_birth', '') is not null then
      if (v_changes ->> 'date_of_birth') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} then
        raise exception 'Date of birth must use YYYY-MM-DD format' using errcode = '22023';
      end if;
      begin
        perform (v_changes ->> 'date_of_birth')::date;
      exception when others then
        raise exception 'Date of birth is not a valid calendar date' using errcode = '22023';
      end;
      if (v_changes ->> 'date_of_birth')::date > current_date then
        raise exception 'Date of birth cannot be in the future' using errcode = '22023';
      end if;
    end if;

    if v_changes ? 'email' and nullif(btrim(v_changes ->> 'email'), '') is not null
      and (v_changes ->> 'email') !~* '^[A-Z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Z0-9-]+([.][A-Z0-9-]+)+ then
      raise exception 'Email address format is invalid' using errcode = '22023';
    end if;

    update people.students set
      first_name = coalesce(nullif(btrim(v_changes ->> 'first_name'), ''), first_name),
      last_name = case when v_changes ? 'last_name' then nullif(btrim(v_changes ->> 'last_name'), '') else last_name end,
      date_of_birth = case when v_changes ? 'date_of_birth' then nullif(v_changes ->> 'date_of_birth', '')::date else date_of_birth end,
      gender = case when v_changes ? 'gender' then nullif(btrim(v_changes ->> 'gender'), '') else gender end,
      phone = case when v_changes ? 'phone' then nullif(btrim(v_changes ->> 'phone'), '') else phone end,
      email = case when v_changes ? 'email' then nullif(lower(btrim(v_changes ->> 'email')), '') else email end,
      present_address = case when v_changes ? 'present_address' then nullif(btrim(v_changes ->> 'present_address'), '') else present_address end,
      permanent_address = case when v_changes ? 'permanent_address' then nullif(btrim(v_changes ->> 'permanent_address'), '') else permanent_address end,
      emergency_contact_name = case when v_changes ? 'emergency_contact_name' then nullif(btrim(v_changes ->> 'emergency_contact_name'), '') else emergency_contact_name end,
      emergency_contact_phone = case when v_changes ? 'emergency_contact_phone' then nullif(btrim(v_changes ->> 'emergency_contact_phone'), '') else emergency_contact_phone end
    where school_id = p_school_id and id = v_request.student_id;
  end if;

  update people.student_profile_update_requests
  set status = p_decision, reviewed_by = auth.uid(), reviewed_at = now(),
      review_note = nullif(btrim(coalesce(p_review_note, '')), ''),
      updated_at = now()
  where id = p_request_id and school_id = p_school_id;
end;
$function$;
revoke all on function public.review_student_profile_update_request(uuid, uuid, text, text) from public, anon;
grant execute on function public.review_student_profile_update_request(uuid, uuid, text, text) to authenticated;

-- #299: employees may read only the payroll periods referenced by their own payslips.
drop policy if exists hr_payroll_periods_select on public.hr_payroll_periods;
create policy hr_payroll_periods_select on public.hr_payroll_periods
for select to authenticated
using (
  private.has_school_permission(school_id, 'hr.payroll.view')
  or (
    private.has_school_permission(school_id, 'teaching-self-care.salary_payslips.view')
    and exists (
      select 1
      from public.hr_payroll_entries e
      join people.staff s on s.id = e.staff_id and s.school_id = e.school_id
      where e.school_id = hr_payroll_periods.school_id
        and e.payroll_period_id = hr_payroll_periods.id
        and s.user_id = auth.uid()
        and s.status = 'active'
    )
  )
);

-- #300: request rows are private; collection viewers receive only minimal receipt labels via RPC.
drop policy if exists admin_service_requests_select on admin_service.requests;
create policy admin_service_requests_select on admin_service.requests
for select to authenticated
using (
  private.has_school_table_permission(school_id, 'admin_service', 'requests', 'view')
);

create or replace function public.get_admin_service_collection_request_labels(p_school_id uuid)
returns table (id uuid, request_no text, title text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
    or not private.has_school_permission(p_school_id, 'admin-service.collections.view') then
    raise exception 'You do not have permission to view Admin Service collections' using errcode = '42501';
  end if;
  return query
    select distinct r.id, r.request_no, r.title
    from admin_service.requests r
    join admin_service.collections c
      on c.school_id = r.school_id and c.request_id = r.id
    where r.school_id = p_school_id
    order by r.request_no;
end;
$$;
revoke all on function public.get_admin_service_collection_request_labels(uuid) from public, anon;
grant execute on function public.get_admin_service_collection_request_labels(uuid) to authenticated;

revoke all on function admin_service.enforce_external_requester_setting() from public, anon, authenticated;

commit;
 then
        raise exception 'Date of birth must use YYYY-MM-DD format' using errcode = '22023';
      end if;
      begin
        perform (v_changes ->> 'date_of_birth')::date;
      exception when others then
        raise exception 'Date of birth is not a valid calendar date' using errcode = '22023';
      end;
      if (v_changes ->> 'date_of_birth')::date > current_date then
        raise exception 'Date of birth cannot be in the future' using errcode = '22023';
      end if;
    end if;

    if v_changes ? 'email' and nullif(btrim(v_changes ->> 'email'), '') is not null
      and (v_changes ->> 'email') !~* '^[A-Z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Z0-9-]+(\\.[A-Z0-9-]+)+$' then
      raise exception 'Email address format is invalid' using errcode = '22023';
    end if;

    update people.students set
      first_name = coalesce(nullif(btrim(v_changes ->> 'first_name'), ''), first_name),
      last_name = case when v_changes ? 'last_name' then nullif(btrim(v_changes ->> 'last_name'), '') else last_name end,
      date_of_birth = case when v_changes ? 'date_of_birth' then nullif(v_changes ->> 'date_of_birth', '')::date else date_of_birth end,
      gender = case when v_changes ? 'gender' then nullif(btrim(v_changes ->> 'gender'), '') else gender end,
      phone = case when v_changes ? 'phone' then nullif(btrim(v_changes ->> 'phone'), '') else phone end,
      email = case when v_changes ? 'email' then nullif(lower(btrim(v_changes ->> 'email')), '') else email end,
      present_address = case when v_changes ? 'present_address' then nullif(btrim(v_changes ->> 'present_address'), '') else present_address end,
      permanent_address = case when v_changes ? 'permanent_address' then nullif(btrim(v_changes ->> 'permanent_address'), '') else permanent_address end,
      emergency_contact_name = case when v_changes ? 'emergency_contact_name' then nullif(btrim(v_changes ->> 'emergency_contact_name'), '') else emergency_contact_name end,
      emergency_contact_phone = case when v_changes ? 'emergency_contact_phone' then nullif(btrim(v_changes ->> 'emergency_contact_phone'), '') else emergency_contact_phone end
    where school_id = p_school_id and id = v_request.student_id;
  end if;

  update people.student_profile_update_requests
  set status = p_decision, reviewed_by = auth.uid(), reviewed_at = now(),
      review_note = nullif(btrim(coalesce(p_review_note, '')), ''),
      updated_at = now()
  where id = p_request_id and school_id = p_school_id;
end;
$function$;
revoke all on function public.review_student_profile_update_request(uuid, uuid, text, text) from public, anon;
grant execute on function public.review_student_profile_update_request(uuid, uuid, text, text) to authenticated;

-- #299: employees may read only the payroll periods referenced by their own payslips.
drop policy if exists hr_payroll_periods_select on public.hr_payroll_periods;
create policy hr_payroll_periods_select on public.hr_payroll_periods
for select to authenticated
using (
  private.has_school_permission(school_id, 'hr.payroll.view')
  or (
    private.has_school_permission(school_id, 'teaching-self-care.salary_payslips.view')
    and exists (
      select 1
      from public.hr_payroll_entries e
      join people.staff s on s.id = e.staff_id and s.school_id = e.school_id
      where e.school_id = hr_payroll_periods.school_id
        and e.payroll_period_id = hr_payroll_periods.id
        and s.user_id = auth.uid()
        and s.status = 'active'
    )
  )
);

-- #300: request rows are private; collection viewers receive only minimal receipt labels via RPC.
drop policy if exists admin_service_requests_select on admin_service.requests;
create policy admin_service_requests_select on admin_service.requests
for select to authenticated
using (
  private.has_school_table_permission(school_id, 'admin_service', 'requests', 'view')
);

create or replace function public.get_admin_service_collection_request_labels(p_school_id uuid)
returns table (id uuid, request_no text, title text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
    or not private.has_school_permission(p_school_id, 'admin-service.collections.view') then
    raise exception 'You do not have permission to view Admin Service collections' using errcode = '42501';
  end if;
  return query
    select distinct r.id, r.request_no, r.title
    from admin_service.requests r
    join admin_service.collections c
      on c.school_id = r.school_id and c.request_id = r.id
    where r.school_id = p_school_id
    order by r.request_no;
end;
$$;
revoke all on function public.get_admin_service_collection_request_labels(uuid) from public, anon;
grant execute on function public.get_admin_service_collection_request_labels(uuid) to authenticated;

revoke all on function admin_service.enforce_external_requester_setting() from public, anon, authenticated;

commit;
 then
      raise exception 'Email address format is invalid' using errcode = '22023';
    end if;

    update people.students set
      first_name = coalesce(nullif(btrim(v_changes ->> 'first_name'), ''), first_name),
      last_name = case when v_changes ? 'last_name' then nullif(btrim(v_changes ->> 'last_name'), '') else last_name end,
      date_of_birth = case when v_changes ? 'date_of_birth' then nullif(v_changes ->> 'date_of_birth', '')::date else date_of_birth end,
      gender = case when v_changes ? 'gender' then nullif(btrim(v_changes ->> 'gender'), '') else gender end,
      phone = case when v_changes ? 'phone' then nullif(btrim(v_changes ->> 'phone'), '') else phone end,
      email = case when v_changes ? 'email' then nullif(lower(btrim(v_changes ->> 'email')), '') else email end,
      present_address = case when v_changes ? 'present_address' then nullif(btrim(v_changes ->> 'present_address'), '') else present_address end,
      permanent_address = case when v_changes ? 'permanent_address' then nullif(btrim(v_changes ->> 'permanent_address'), '') else permanent_address end,
      emergency_contact_name = case when v_changes ? 'emergency_contact_name' then nullif(btrim(v_changes ->> 'emergency_contact_name'), '') else emergency_contact_name end,
      emergency_contact_phone = case when v_changes ? 'emergency_contact_phone' then nullif(btrim(v_changes ->> 'emergency_contact_phone'), '') else emergency_contact_phone end
    where school_id = p_school_id and id = v_request.student_id;
  end if;

  update people.student_profile_update_requests
  set status = p_decision, reviewed_by = auth.uid(), reviewed_at = now(),
      review_note = nullif(btrim(coalesce(p_review_note, '')), ''),
      updated_at = now()
  where id = p_request_id and school_id = p_school_id;
end;
$function$;
revoke all on function public.review_student_profile_update_request(uuid, uuid, text, text) from public, anon;
grant execute on function public.review_student_profile_update_request(uuid, uuid, text, text) to authenticated;

-- #299: employees may read only the payroll periods referenced by their own payslips.
drop policy if exists hr_payroll_periods_select on public.hr_payroll_periods;
create policy hr_payroll_periods_select on public.hr_payroll_periods
for select to authenticated
using (
  private.has_school_permission(school_id, 'hr.payroll.view')
  or (
    private.has_school_permission(school_id, 'teaching-self-care.salary_payslips.view')
    and exists (
      select 1
      from public.hr_payroll_entries e
      join people.staff s on s.id = e.staff_id and s.school_id = e.school_id
      where e.school_id = hr_payroll_periods.school_id
        and e.payroll_period_id = hr_payroll_periods.id
        and s.user_id = auth.uid()
        and s.status = 'active'
    )
  )
);

-- #300: request rows are private; collection viewers receive only minimal receipt labels via RPC.
drop policy if exists admin_service_requests_select on admin_service.requests;
create policy admin_service_requests_select on admin_service.requests
for select to authenticated
using (
  private.has_school_table_permission(school_id, 'admin_service', 'requests', 'view')
);

create or replace function public.get_admin_service_collection_request_labels(p_school_id uuid)
returns table (id uuid, request_no text, title text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
    or not private.has_school_permission(p_school_id, 'admin-service.collections.view') then
    raise exception 'You do not have permission to view Admin Service collections' using errcode = '42501';
  end if;
  return query
    select distinct r.id, r.request_no, r.title
    from admin_service.requests r
    join admin_service.collections c
      on c.school_id = r.school_id and c.request_id = r.id
    where r.school_id = p_school_id
    order by r.request_no;
end;
$$;
revoke all on function public.get_admin_service_collection_request_labels(uuid) from public, anon;
grant execute on function public.get_admin_service_collection_request_labels(uuid) to authenticated;

revoke all on function admin_service.enforce_external_requester_setting() from public, anon, authenticated;

commit;
 then
        raise exception 'Date of birth must use YYYY-MM-DD format' using errcode = '22023';
      end if;
      begin
        perform (v_changes ->> 'date_of_birth')::date;
      exception when others then
        raise exception 'Date of birth is not a valid calendar date' using errcode = '22023';
      end;
      if (v_changes ->> 'date_of_birth')::date > current_date then
        raise exception 'Date of birth cannot be in the future' using errcode = '22023';
      end if;
    end if;

    if v_changes ? 'email' and nullif(btrim(v_changes ->> 'email'), '') is not null
      and (v_changes ->> 'email') !~* '^[A-Z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Z0-9-]+(\\.[A-Z0-9-]+)+$' then
      raise exception 'Email address format is invalid' using errcode = '22023';
    end if;

    update people.students set
      first_name = coalesce(nullif(btrim(v_changes ->> 'first_name'), ''), first_name),
      last_name = case when v_changes ? 'last_name' then nullif(btrim(v_changes ->> 'last_name'), '') else last_name end,
      date_of_birth = case when v_changes ? 'date_of_birth' then nullif(v_changes ->> 'date_of_birth', '')::date else date_of_birth end,
      gender = case when v_changes ? 'gender' then nullif(btrim(v_changes ->> 'gender'), '') else gender end,
      phone = case when v_changes ? 'phone' then nullif(btrim(v_changes ->> 'phone'), '') else phone end,
      email = case when v_changes ? 'email' then nullif(lower(btrim(v_changes ->> 'email')), '') else email end,
      present_address = case when v_changes ? 'present_address' then nullif(btrim(v_changes ->> 'present_address'), '') else present_address end,
      permanent_address = case when v_changes ? 'permanent_address' then nullif(btrim(v_changes ->> 'permanent_address'), '') else permanent_address end,
      emergency_contact_name = case when v_changes ? 'emergency_contact_name' then nullif(btrim(v_changes ->> 'emergency_contact_name'), '') else emergency_contact_name end,
      emergency_contact_phone = case when v_changes ? 'emergency_contact_phone' then nullif(btrim(v_changes ->> 'emergency_contact_phone'), '') else emergency_contact_phone end
    where school_id = p_school_id and id = v_request.student_id;
  end if;

  update people.student_profile_update_requests
  set status = p_decision, reviewed_by = auth.uid(), reviewed_at = now(),
      review_note = nullif(btrim(coalesce(p_review_note, '')), ''),
      updated_at = now()
  where id = p_request_id and school_id = p_school_id;
end;
$function$;
revoke all on function public.review_student_profile_update_request(uuid, uuid, text, text) from public, anon;
grant execute on function public.review_student_profile_update_request(uuid, uuid, text, text) to authenticated;

-- #299: employees may read only the payroll periods referenced by their own payslips.
drop policy if exists hr_payroll_periods_select on public.hr_payroll_periods;
create policy hr_payroll_periods_select on public.hr_payroll_periods
for select to authenticated
using (
  private.has_school_permission(school_id, 'hr.payroll.view')
  or (
    private.has_school_permission(school_id, 'teaching-self-care.salary_payslips.view')
    and exists (
      select 1
      from public.hr_payroll_entries e
      join people.staff s on s.id = e.staff_id and s.school_id = e.school_id
      where e.school_id = hr_payroll_periods.school_id
        and e.payroll_period_id = hr_payroll_periods.id
        and s.user_id = auth.uid()
        and s.status = 'active'
    )
  )
);

-- #300: request rows are private; collection viewers receive only minimal receipt labels via RPC.
drop policy if exists admin_service_requests_select on admin_service.requests;
create policy admin_service_requests_select on admin_service.requests
for select to authenticated
using (
  private.has_school_table_permission(school_id, 'admin_service', 'requests', 'view')
);

create or replace function public.get_admin_service_collection_request_labels(p_school_id uuid)
returns table (id uuid, request_no text, title text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
    or not private.has_school_permission(p_school_id, 'admin-service.collections.view') then
    raise exception 'You do not have permission to view Admin Service collections' using errcode = '42501';
  end if;
  return query
    select distinct r.id, r.request_no, r.title
    from admin_service.requests r
    join admin_service.collections c
      on c.school_id = r.school_id and c.request_id = r.id
    where r.school_id = p_school_id
    order by r.request_no;
end;
$$;
revoke all on function public.get_admin_service_collection_request_labels(uuid) from public, anon;
grant execute on function public.get_admin_service_collection_request_labels(uuid) to authenticated;

revoke all on function admin_service.enforce_external_requester_setting() from public, anon, authenticated;

commit;
