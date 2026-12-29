-- Issue #99: atomically apply approved HR profile updates before marking requests approved.
create or replace function private.apply_hr_profile_update_request(
  p_school_id uuid,
  p_request_id uuid
) returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_request public.hr_profile_update_requests%rowtype;
  v_changes jsonb;
  v_email text;
  v_phone text;
  v_date_of_birth date;
begin
  select * into v_request
  from public.hr_profile_update_requests
  where school_id = p_school_id and id = p_request_id and status = 'pending'
  for update;
  if not found then raise exception 'Pending profile update request not found' using errcode = 'P0002'; end if;

  v_changes := v_request.requested_changes;
  if v_changes is null or jsonb_typeof(v_changes) <> 'object' or v_changes = '{}'::jsonb then
    raise exception 'Profile update request must contain an object with changes' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_object_keys(v_changes) as item(key)
    where key not in (
      'email','date_of_birth','gender','national_id',
      'emergency_contact_name','emergency_contact_phone',
      'present_address','permanent_address',
      'bank_name','bank_account_name','bank_account_number'
    )
  ) then
    raise exception 'Profile update request contains unsupported fields' using errcode = '22023';
  end if;

  v_email := nullif(lower(btrim(coalesce(v_changes->>'email',''))), '');
  if v_changes ? 'email' and v_email is not null and (
    char_length(v_email) > 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ) then
    raise exception 'Requested email address is invalid' using errcode = '22023';
  end if;

  if v_changes ? 'date_of_birth' and nullif(v_changes->>'date_of_birth','') is not null then
    v_date_of_birth := (v_changes->>'date_of_birth')::date;
    if v_date_of_birth > current_date then
      raise exception 'Date of birth cannot be in the future' using errcode = '22023';
    end if;
  end if;

  v_phone := nullif(regexp_replace(btrim(coalesce(v_changes->>'emergency_contact_phone','')), '[[:space:]().-]', '', 'g'), '');
  if v_changes ? 'emergency_contact_phone' and v_phone is not null and v_phone !~ '^\+?[0-9]{7,15}$' then
    raise exception 'Emergency contact phone must contain 7 to 15 digits' using errcode = '22023';
  end if;

  if v_changes ? 'gender' and char_length(coalesce(v_changes->>'gender','')) > 32 then raise exception 'Gender value is too long' using errcode = '22023'; end if;
  if v_changes ? 'national_id' and char_length(coalesce(v_changes->>'national_id','')) > 50 then raise exception 'National ID must not exceed 50 characters' using errcode = '22023'; end if;
  if v_changes ? 'emergency_contact_name' and char_length(coalesce(v_changes->>'emergency_contact_name','')) > 120 then raise exception 'Emergency contact name must not exceed 120 characters' using errcode = '22023'; end if;
  if v_changes ? 'present_address' and char_length(coalesce(v_changes->>'present_address','')) > 500 then raise exception 'Present address must not exceed 500 characters' using errcode = '22023'; end if;
  if v_changes ? 'permanent_address' and char_length(coalesce(v_changes->>'permanent_address','')) > 500 then raise exception 'Permanent address must not exceed 500 characters' using errcode = '22023'; end if;
  if v_changes ? 'bank_name' and char_length(coalesce(v_changes->>'bank_name','')) > 100 then raise exception 'Bank name must not exceed 100 characters' using errcode = '22023'; end if;
  if v_changes ? 'bank_account_name' and char_length(coalesce(v_changes->>'bank_account_name','')) > 120 then raise exception 'Bank account name must not exceed 120 characters' using errcode = '22023'; end if;
  if v_changes ? 'bank_account_number' and char_length(coalesce(v_changes->>'bank_account_number','')) > 34 then raise exception 'Bank account number must not exceed 34 characters' using errcode = '22023'; end if;

  insert into public.hr_employee_profiles as current_profile (
    school_id, staff_id, email, date_of_birth, gender, national_id,
    emergency_contact_name, emergency_contact_phone, present_address,
    permanent_address, bank_name, bank_account_name, bank_account_number
  ) values (
    p_school_id, v_request.staff_id,
    case when v_changes ? 'email' then v_email else null end,
    case when v_changes ? 'date_of_birth' then v_date_of_birth else null end,
    case when v_changes ? 'gender' then nullif(btrim(v_changes->>'gender'),'') else null end,
    case when v_changes ? 'national_id' then nullif(btrim(v_changes->>'national_id'),'') else null end,
    case when v_changes ? 'emergency_contact_name' then nullif(btrim(v_changes->>'emergency_contact_name'),'') else null end,
    case when v_changes ? 'emergency_contact_phone' then v_phone else null end,
    case when v_changes ? 'present_address' then nullif(btrim(v_changes->>'present_address'),'') else null end,
    case when v_changes ? 'permanent_address' then nullif(btrim(v_changes->>'permanent_address'),'') else null end,
    case when v_changes ? 'bank_name' then nullif(btrim(v_changes->>'bank_name'),'') else null end,
    case when v_changes ? 'bank_account_name' then nullif(btrim(v_changes->>'bank_account_name'),'') else null end,
    case when v_changes ? 'bank_account_number' then nullif(btrim(v_changes->>'bank_account_number'),'') else null end
  )
  on conflict (school_id, staff_id) do update set
    email = case when v_changes ? 'email' then excluded.email else current_profile.email end,
    date_of_birth = case when v_changes ? 'date_of_birth' then excluded.date_of_birth else current_profile.date_of_birth end,
    gender = case when v_changes ? 'gender' then excluded.gender else current_profile.gender end,
    national_id = case when v_changes ? 'national_id' then excluded.national_id else current_profile.national_id end,
    emergency_contact_name = case when v_changes ? 'emergency_contact_name' then excluded.emergency_contact_name else current_profile.emergency_contact_name end,
    emergency_contact_phone = case when v_changes ? 'emergency_contact_phone' then excluded.emergency_contact_phone else current_profile.emergency_contact_phone end,
    present_address = case when v_changes ? 'present_address' then excluded.present_address else current_profile.present_address end,
    permanent_address = case when v_changes ? 'permanent_address' then excluded.permanent_address else current_profile.permanent_address end,
    bank_name = case when v_changes ? 'bank_name' then excluded.bank_name else current_profile.bank_name end,
    bank_account_name = case when v_changes ? 'bank_account_name' then excluded.bank_account_name else current_profile.bank_account_name end,
    bank_account_number = case when v_changes ? 'bank_account_number' then excluded.bank_account_number else current_profile.bank_account_number end,
    updated_at = now();
end
$function$;

create or replace function public.review_hr_request(
  p_school_id uuid,
  p_request_id uuid,
  p_request_type text,
  p_status text,
  p_review_note text
) returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_updated integer;
  v_leave record;
  v_balance public.hr_leave_balances%rowtype;
  v_year integer;
begin
  if v_actor is null then raise exception 'Authentication is required.' using errcode = '28000'; end if;
  if p_status not in ('approved', 'rejected') then raise exception 'Review status must be approved or rejected.' using errcode = '22023'; end if;
  if not private.has_school_permission(p_school_id, 'hr.manage.manage') then
    raise exception 'You do not have permission to review HR requests.' using errcode = '42501';
  end if;

  case p_request_type
    when 'hr_leave_applications' then
      select l.*, t.annual_quota into v_leave
      from public.hr_leave_applications l
      join public.hr_leave_types t on t.id = l.leave_type_id and t.school_id = l.school_id
      where l.id = p_request_id and l.school_id = p_school_id and l.status = 'pending'
      for update of l;
      if not found then raise exception 'Leave request not found or already reviewed.' using errcode = 'P0002'; end if;
      if p_status = 'approved' then
        if extract(year from v_leave.start_date) <> extract(year from v_leave.end_date) then
          raise exception 'A leave request cannot cross calendar years. Split it into separate requests.' using errcode = '22023';
        end if;
        v_year := extract(year from v_leave.start_date)::integer;
        insert into public.hr_leave_balances(school_id, staff_id, leave_type_id, balance_year, allocated_days)
        values (p_school_id, v_leave.staff_id, v_leave.leave_type_id, v_year, v_leave.annual_quota)
        on conflict (school_id, staff_id, leave_type_id, balance_year) do nothing;
        select * into v_balance
        from public.hr_leave_balances
        where school_id = p_school_id and staff_id = v_leave.staff_id
          and leave_type_id = v_leave.leave_type_id and balance_year = v_year
        for update;
        if v_balance.used_days + v_leave.days > v_balance.allocated_days + v_balance.carried_forward_days then
          raise exception 'Insufficient leave balance. Available: % days.',
            (v_balance.allocated_days + v_balance.carried_forward_days - v_balance.used_days)
            using errcode = '23514';
        end if;
        update public.hr_leave_balances
        set used_days = used_days + v_leave.days, updated_at = now()
        where id = v_balance.id;
        insert into public.hr_leave_transactions(
          school_id, staff_id, leave_type_id, leave_application_id, balance_year,
          transaction_type, days, note
        ) values (
          p_school_id, v_leave.staff_id, v_leave.leave_type_id, p_request_id, v_year,
          'usage', v_leave.days, 'Approved leave application'
        );
      end if;
      update public.hr_leave_applications
      set status = p_status, reviewed_by = v_actor, reviewed_at = now(),
          review_note = nullif(btrim(p_review_note), '')
      where id = p_request_id and school_id = p_school_id and status = 'pending';
    when 'hr_profile_update_requests' then
      if p_status = 'approved' then
        perform private.apply_hr_profile_update_request(p_school_id, p_request_id);
      else
        perform 1 from public.hr_profile_update_requests
        where id = p_request_id and school_id = p_school_id and status = 'pending'
        for update;
        if not found then raise exception 'Pending profile update request not found' using errcode = 'P0002'; end if;
      end if;
      update public.hr_profile_update_requests
      set status = p_status, reviewed_by = v_actor, reviewed_at = now()
      where id = p_request_id and school_id = p_school_id and status = 'pending';
    when 'hr_schedule_overrides' then
      update public.hr_schedule_overrides
      set status = p_status, approved_by = v_actor, approved_at = now()
      where id = p_request_id and school_id = p_school_id and status = 'pending';
    else
      raise exception 'Unsupported HR request type.' using errcode = '22023';
  end case;

  get diagnostics v_updated = row_count;
  if v_updated <> 1 then
    raise exception 'The request was not found, is outside this school, or has already been reviewed.' using errcode = 'P0002';
  end if;
end
$function$;

-- Keep the four-argument UI call compatible while routing through the full server-side review workflow.
create or replace function public.review_hr_request(
  p_school_id uuid,
  p_request_id uuid,
  p_request_type text,
  p_status text
) returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  perform public.review_hr_request(p_school_id, p_request_id, p_request_type, p_status, null);
end
$function$;

revoke all on function private.apply_hr_profile_update_request(uuid,uuid) from public, anon, authenticated;
revoke all on function public.review_hr_request(uuid,uuid,text,text,text) from public, anon;
grant execute on function public.review_hr_request(uuid,uuid,text,text,text) to authenticated;
revoke all on function public.review_hr_request(uuid,uuid,text,text) from public, anon;
grant execute on function public.review_hr_request(uuid,uuid,text,text) to authenticated;
