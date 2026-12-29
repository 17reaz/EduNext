-- Issues #81 and #83: canonicalize staff identifiers and phone numbers at the database boundary.
create or replace function private.normalize_staff_identity_fields()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_phone_digits text;
begin
  new.employee_code := upper(regexp_replace(btrim(coalesce(new.employee_code, '')), '[[:space:]]+', '-', 'g'));
  if new.employee_code = '' or char_length(new.employee_code) > 64 then
    raise exception 'Employee ID must contain 1 to 64 characters' using errcode = '22023';
  end if;

  new.phone := nullif(regexp_replace(btrim(coalesce(new.phone, '')), '[[:space:]().-]', '', 'g'), '');
  if new.phone is not null then
    if new.phone !~ '^\+?[0-9]+$' then
      raise exception 'Enter a valid phone number using digits and an optional leading plus sign' using errcode = '22023';
    end if;
    v_phone_digits := regexp_replace(new.phone, '[^0-9]', '', 'g');
    if char_length(v_phone_digits) < 7 or char_length(v_phone_digits) > 15 then
      raise exception 'Phone number must contain 7 to 15 digits' using errcode = '22023';
    end if;
  end if;
  return new;
end
$function$;

create or replace function private.normalize_invitation_employee_code()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.employee_code is not null then
    new.employee_code := upper(regexp_replace(btrim(new.employee_code), '[[:space:]]+', '-', 'g'));
    if new.employee_code = '' or char_length(new.employee_code) > 64 then
      raise exception 'Employee ID must contain 1 to 64 characters' using errcode = '22023';
    end if;
  end if;
  return new;
end
$function$;

update people.staff
set employee_code = upper(regexp_replace(btrim(employee_code), '[[:space:]]+', '-', 'g')),
    phone = nullif(regexp_replace(btrim(coalesce(phone, '')), '[[:space:]().-]', '', 'g'), '')
where employee_code is distinct from upper(regexp_replace(btrim(employee_code), '[[:space:]]+', '-', 'g'))
   or phone is distinct from nullif(regexp_replace(btrim(coalesce(phone, '')), '[[:space:]().-]', '', 'g'), '');

update identity.school_invitations
set employee_code = upper(regexp_replace(btrim(employee_code), '[[:space:]]+', '-', 'g'))
where employee_code is not null
  and employee_code is distinct from upper(regexp_replace(btrim(employee_code), '[[:space:]]+', '-', 'g'));

drop trigger if exists normalize_staff_identity_fields on people.staff;
create trigger normalize_staff_identity_fields
before insert or update of employee_code, phone on people.staff
for each row execute function private.normalize_staff_identity_fields();

drop trigger if exists normalize_invitation_employee_code on identity.school_invitations;
create trigger normalize_invitation_employee_code
before insert or update of employee_code on identity.school_invitations
for each row execute function private.normalize_invitation_employee_code();

create unique index if not exists staff_school_employee_code_ci_uidx
  on people.staff (school_id, upper(employee_code));
create unique index if not exists invitations_pending_employee_code_ci_uidx
  on identity.school_invitations (school_id, upper(employee_code))
  where status = 'pending' and employee_code is not null;

revoke all on function private.normalize_staff_identity_fields() from public, anon, authenticated;
revoke all on function private.normalize_invitation_employee_code() from public, anon, authenticated;
