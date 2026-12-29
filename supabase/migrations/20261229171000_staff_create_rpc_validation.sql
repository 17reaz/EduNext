-- Issue #36: enforce staff input bounds and phone format in the database RPC.
create or replace function public.create_school_staff(
  p_school_id uuid,
  p_employee_code text,
  p_full_name text,
  p_designation text default null,
  p_phone text default null,
  p_joining_date date default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_id uuid;
  v_employee_code text := btrim(coalesce(p_employee_code, ''));
  v_full_name text := btrim(coalesce(p_full_name, ''));
  v_designation text := nullif(btrim(coalesce(p_designation, '')), '');
  v_phone text := nullif(btrim(coalesce(p_phone, '')), '');
  v_phone_digits text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if not private.has_school_permission(p_school_id, 'staff.create') then
    raise exception 'You do not have permission to create staff' using errcode = '42501';
  end if;

  if v_employee_code = '' or char_length(v_employee_code) > 64
    or v_full_name = '' or char_length(v_full_name) > 120 then
    raise exception 'Employee ID (1–64 characters) and full name (1–120 characters) are required' using errcode = '22023';
  end if;
  if v_designation is not null and char_length(v_designation) > 120 then
    raise exception 'Designation must not exceed 120 characters' using errcode = '22023';
  end if;
  if v_phone is not null then
    if char_length(v_phone) > 32 or v_phone !~ '^\+?[0-9][0-9 .()/-]*$' then
      raise exception 'Enter a valid phone number (maximum 32 characters)' using errcode = '22023';
    end if;
    v_phone_digits := regexp_replace(v_phone, '[^0-9]', '', 'g');
    if char_length(v_phone_digits) < 7 or char_length(v_phone_digits) > 15 then
      raise exception 'Phone number must contain 7 to 15 digits' using errcode = '22023';
    end if;
  end if;

  insert into people.staff(school_id, employee_code, full_name, designation, phone, joining_date, status)
  values (p_school_id, v_employee_code, v_full_name, v_designation, v_phone, p_joining_date, 'active')
  returning id into v_id;
  return v_id;
exception
  when unique_violation then
    raise exception 'This employee ID is already used in this school' using errcode = '23505';
end;
$function$;

revoke all on function public.create_school_staff(uuid, text, text, text, text, date) from public, anon;
grant execute on function public.create_school_staff(uuid, text, text, text, text, date) to authenticated;
