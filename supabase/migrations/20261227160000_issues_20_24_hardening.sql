-- Hardening for EduNex issues #20, #21, #22 and #24.
create or replace function private.guard_school_role_identity()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.is_system and lower(btrim(new.name)) not in ('owner','admin','staff') then
    raise exception 'Only reserved platform-defined roles may be system roles';
  elsif not new.is_system and lower(btrim(new.name)) in ('owner','admin','staff') then
    raise exception 'This role name is reserved for a system role';
  end if;
  if tg_op='UPDATE' and old.is_system and
     (new.is_system is distinct from old.is_system or new.name is distinct from old.name) then
    raise exception 'System role identity cannot be changed';
  end if;
  if tg_op='UPDATE' and not old.is_system and new.is_system then
    raise exception 'Custom roles cannot be promoted to system roles';
  end if;
  return new;
end; $$;
drop trigger if exists school_role_identity_guard on identity.roles;
create trigger school_role_identity_guard before insert or update of name,is_system on identity.roles
for each row execute function private.guard_school_role_identity();

alter table public.sms_recharge_requests
  add constraint sms_recharge_credits_limit check(requested_credits between 1 and 100000) not valid,
  add constraint sms_recharge_amount_limit check(amount_bdt > 0 and amount_bdt <= 10000000) not valid,
  add constraint sms_recharge_transaction_id_length check(length(btrim(transaction_id)) between 1 and 120) not valid,
  add constraint sms_recharge_payer_number_length check(payer_number is null or length(payer_number)<=32) not valid,
  add constraint sms_recharge_note_length check(note is null or length(note)<=500) not valid;

alter table public.hr_payroll_entries
  add constraint hr_payroll_non_negative_net_salary
  check(deductions <= basic_salary + allowances + bonus) not valid;

create or replace function public.save_school_student(
 p_school_id uuid,p_student_id uuid,p_profile jsonb,p_guardians jsonb default '[]'::jsonb
) returns uuid language plpgsql security definer set search_path=''
as $$
declare v_id uuid; v_guardian jsonb; v_guardian_id uuid; v_permission text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 v_permission:=case when p_student_id is null then 'students.create' else 'students.update' end;
 if not private.has_school_permission(p_school_id,v_permission) then raise exception 'You do not have permission to save this student'; end if;
 if nullif(pg_catalog.btrim(coalesce(p_profile->>'student_code','')),'') is null
   or nullif(pg_catalog.btrim(coalesce(p_profile->>'first_name','')),'') is null then
   raise exception 'Student ID and first name are required';
 end if;
 if jsonb_typeof(coalesce(p_guardians,'[]'::jsonb))<>'array' then
   raise exception 'Guardians must be provided as an array';
 end if;
 if p_student_id is null then
  insert into people.students(school_id,student_code,first_name,last_name,date_of_birth,gender,admission_date,status,phone,email,blood_group,present_address,permanent_address,emergency_contact_name,emergency_contact_phone,previous_school,notes,photo_path)
  values(p_school_id,pg_catalog.btrim(p_profile->>'student_code'),pg_catalog.btrim(p_profile->>'first_name'),
   nullif(pg_catalog.btrim(coalesce(p_profile->>'last_name','')),''),nullif(p_profile->>'date_of_birth','')::date,
   nullif(p_profile->>'gender',''),nullif(p_profile->>'admission_date','')::date,coalesce(nullif(p_profile->>'status',''),'active'),
   nullif(p_profile->>'phone',''),nullif(p_profile->>'email',''),nullif(p_profile->>'blood_group',''),
   nullif(p_profile->>'present_address',''),nullif(p_profile->>'permanent_address',''),
   nullif(p_profile->>'emergency_contact_name',''),nullif(p_profile->>'emergency_contact_phone',''),
   nullif(p_profile->>'previous_school',''),nullif(p_profile->>'notes',''),nullif(p_profile->>'photo_path',''))
  returning id into v_id;
 else
  update people.students set student_code=pg_catalog.btrim(p_profile->>'student_code'),
   first_name=pg_catalog.btrim(p_profile->>'first_name'),last_name=nullif(pg_catalog.btrim(coalesce(p_profile->>'last_name','')),''),
   date_of_birth=nullif(p_profile->>'date_of_birth','')::date,gender=nullif(p_profile->>'gender',''),
   admission_date=nullif(p_profile->>'admission_date','')::date,status=coalesce(nullif(p_profile->>'status',''),'active'),
   phone=nullif(p_profile->>'phone',''),email=nullif(p_profile->>'email',''),blood_group=nullif(p_profile->>'blood_group',''),
   present_address=nullif(p_profile->>'present_address',''),permanent_address=nullif(p_profile->>'permanent_address',''),
   emergency_contact_name=nullif(p_profile->>'emergency_contact_name',''),emergency_contact_phone=nullif(p_profile->>'emergency_contact_phone',''),
   previous_school=nullif(p_profile->>'previous_school',''),notes=nullif(p_profile->>'notes',''),
   photo_path=coalesce(nullif(p_profile->>'photo_path',''),photo_path)
  where id=p_student_id and school_id=p_school_id returning id into v_id;
  if v_id is null then raise exception 'Student not found in this school'; end if;
 end if;
 delete from people.student_guardians where school_id=p_school_id and student_id=v_id;
 for v_guardian in select value from jsonb_array_elements(coalesce(p_guardians,'[]'::jsonb)) loop
  if jsonb_typeof(v_guardian)<>'object' then raise exception 'Each guardian entry must be an object'; end if;
  if v_guardian ? 'is_primary' and jsonb_typeof(v_guardian->'is_primary') not in ('boolean','null') then
   raise exception 'Guardian is_primary must be a boolean';
  end if;
  if nullif(pg_catalog.btrim(coalesce(v_guardian->>'full_name','')),'') is not null then
   insert into people.guardians(school_id,full_name,phone,email,occupation)
   values(p_school_id,pg_catalog.btrim(v_guardian->>'full_name'),nullif(v_guardian->>'phone',''),
    nullif(v_guardian->>'email',''),nullif(v_guardian->>'occupation','')) returning id into v_guardian_id;
   insert into people.student_guardians(school_id,student_id,guardian_id,relationship,is_primary)
   values(p_school_id,v_id,v_guardian_id,nullif(v_guardian->>'relationship',''),
    coalesce((v_guardian->>'is_primary')::boolean,false));
  end if;
 end loop;
 return v_id;
exception when unique_violation then raise exception 'This student ID is already used in this school';
end; $$;
