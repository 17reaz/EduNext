-- Issue fixes #101-#117 and #119-#120.
-- Timetable integrity.
create unique index if not exists class_routines_class_period_unique
  on academics.class_routines (school_id, class_id, weekday, period_no)
  where section_id is null;
create unique index if not exists class_routines_section_period_unique
  on academics.class_routines (school_id, class_id, section_id, weekday, period_no)
  where section_id is not null;
alter table academics.class_routines
  add constraint class_routines_time_order_check check (ends_at > starts_at) not valid;
alter table transport.routes
  add constraint transport_routes_monthly_fee_nonnegative check (monthly_fee >= 0) not valid;
alter table discipline.incidents
  add constraint discipline_incidents_status_check
  check (status in ('open','under_review','resolved','closed')) not valid;

-- Ensure the selected exam subject belongs to the same exam and school.
create unique index if not exists exam_subjects_school_exam_id_unique
  on assessment.exam_subjects (school_id, exam_id, id);
alter table assessment.exam_routines
  drop constraint if exists exam_routines_subject_fk;
alter table assessment.exam_routines
  add constraint exam_routines_exam_subject_same_exam_fk
  foreign key (school_id, exam_id, exam_subject_id)
  references assessment.exam_subjects (school_id, exam_id, id) on delete cascade;

-- Serialize exam routine writes per school before checking overlapping room / invigilator assignments.
create or replace function assessment.guard_exam_routine_overlap()
returns trigger language plpgsql set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.school_id::text, 0));
  if new.room is not null and exists (
    select 1 from assessment.exam_routines r
    where r.school_id = new.school_id and r.id is distinct from new.id
      and r.room is not null and pg_catalog.lower(pg_catalog.btrim(r.room)) = pg_catalog.lower(pg_catalog.btrim(new.room))
      and pg_catalog.tstzrange(r.starts_at,r.ends_at,'[)') && pg_catalog.tstzrange(new.starts_at,new.ends_at,'[)')
  ) then raise exception 'The selected room is already assigned during this time.'; end if;
  if new.invigilator_id is not null and exists (
    select 1 from assessment.exam_routines r
    where r.school_id = new.school_id and r.id is distinct from new.id
      and r.invigilator_id = new.invigilator_id
      and pg_catalog.tstzrange(r.starts_at,r.ends_at,'[)') && pg_catalog.tstzrange(new.starts_at,new.ends_at,'[)')
  ) then raise exception 'The invigilator is already assigned during this time.'; end if;
  return new;
end;
$$;
drop trigger if exists guard_exam_routine_overlap_before_write on assessment.exam_routines;
create trigger guard_exam_routine_overlap_before_write
before insert or update of school_id, starts_at, ends_at, room, invigilator_id
on assessment.exam_routines for each row execute function assessment.guard_exam_routine_overlap();

-- Finance amount integrity. Existing rows are not scanned until explicitly validated.
alter table finance.fee_structures
  add constraint fee_structures_amount_nonnegative check (amount >= 0) not valid;
alter table finance.expenses
  add constraint expenses_amount_nonnegative check (amount >= 0) not valid;

-- HR defaults are provisioned at school creation, never during a read.
insert into public.hr_leave_types (school_id,name,annual_quota,is_paid)
select s.id, defaults.name, defaults.annual_quota, true
from core.schools s
cross join (values ('Casual Leave',10),('Medical Leave',14),('Earned Leave',20)) as defaults(name,annual_quota)
on conflict (school_id,name) do nothing;

create or replace function private.seed_school_hr_leave_types()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.hr_leave_types (school_id,name,annual_quota,is_paid)
  values (new.id,'Casual Leave',10,true),(new.id,'Medical Leave',14,true),(new.id,'Earned Leave',20,true)
  on conflict (school_id,name) do nothing;
  return new;
end;
$$;
drop trigger if exists seed_school_hr_leave_types_after_insert on core.schools;
create trigger seed_school_hr_leave_types_after_insert after insert on core.schools
for each row execute function private.seed_school_hr_leave_types();

-- Guard plan feature JSON and its module identifiers at the database boundary.
create or replace function private.validate_subscription_plan_features()
returns trigger language plpgsql set search_path = ''
as $$
declare v_module text; v_limit record;
begin
  if new.features is null or pg_catalog.jsonb_typeof(new.features) <> 'object' then
    raise exception 'Plan features must be a JSON object.';
  end if;
  if exists (select 1 from pg_catalog.jsonb_object_keys(new.features) as keys(key) where key not in ('limits','modules','trial_days')) then
    raise exception 'Plan features contain an unsupported property.';
  end if;
  if not (new.features ? 'modules') or pg_catalog.jsonb_typeof(new.features->'modules') is distinct from 'array' then
    raise exception 'Plan features.modules must be an array.';
  end if;
  if not (new.features ? 'limits') or pg_catalog.jsonb_typeof(new.features->'limits') is distinct from 'object' then
    raise exception 'Plan features.limits must be an object.';
  end if;
  if pg_catalog.jsonb_array_length(new.features->'modules') = 0 then raise exception 'At least one module must be enabled.'; end if;
  if (new.features->'modules') @> '["*"]'::jsonb and pg_catalog.jsonb_array_length(new.features->'modules') <> 1 then
    raise exception 'The wildcard module must be used by itself.';
  end if;
  for v_module in select pg_catalog.jsonb_array_elements_text(new.features->'modules') loop
    if v_module is null or (v_module <> '*' and v_module not in (
      'teaching-self-care','admission','students','discipline','academic','exam','alumni','accounts',
      'inventory','hr','library','transport','material-distribution','admin-service','resources',
      'communications','acl-system','help-support'
    )) then raise exception 'Unsupported subscription module: %', v_module; end if;
  end loop;
  if not (new.features->'limits' ? 'students' and new.features->'limits' ? 'staff' and new.features->'limits' ? 'storage_mb') then
    raise exception 'Plan limits must define students, staff and storage_mb.';
  end if;
  for v_limit in select key,value from pg_catalog.jsonb_each(new.features->'limits') loop
    if v_limit.key not in ('students','staff','storage_mb') or pg_catalog.jsonb_typeof(v_limit.value) is distinct from 'number' then
      raise exception 'Plan resource limits must be numeric values for students, staff and storage_mb.';
    end if;
    if (v_limit.value #>> '{}')::numeric < 0 or (v_limit.value #>> '{}')::numeric <> pg_catalog.trunc((v_limit.value #>> '{}')::numeric) then
      raise exception 'Plan resource limits must be non-negative integers for students, staff and storage_mb.';
    end if;
  end loop;
  if new.features ? 'trial_days' then
    if pg_catalog.jsonb_typeof(new.features->'trial_days') is distinct from 'number' then
      raise exception 'Plan trial_days must be a non-negative integer.';
    end if;
    if (new.features->>'trial_days')::numeric < 0 or (new.features->>'trial_days')::numeric <> pg_catalog.trunc((new.features->>'trial_days')::numeric) then
      raise exception 'Plan trial_days must be a non-negative integer.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists validate_subscription_plan_features_before_write on platform.subscription_plans;
create trigger validate_subscription_plan_features_before_write
before insert or update of features on platform.subscription_plans
for each row execute function private.validate_subscription_plan_features();

-- Never allow the final active paid plan to be deactivated.
create or replace function private.guard_last_active_paid_plan()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if old.is_active and not new.is_active and old.price > 0 then
    perform pg_catalog.pg_advisory_xact_lock(814725019);
    if not exists (
      select 1 from platform.subscription_plans p
      where p.id <> old.id and p.is_active and p.price > 0
    ) then raise exception 'At least one active paid subscription plan must remain available.'; end if;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_last_active_paid_plan_before_update on platform.subscription_plans;
create trigger guard_last_active_paid_plan_before_update
before update of is_active on platform.subscription_plans
for each row execute function private.guard_last_active_paid_plan();

-- Return the authoritative server-calculated amount with the created transaction.
drop function if exists platform.request_renewal(uuid,uuid,smallint,text,text,text);
create function platform.request_renewal(
  p_school_id uuid, p_plan_id uuid, p_billing_months smallint, p_payment_method text,
  p_payment_reference text default null, p_payment_note text default null
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_plan platform.subscription_plans%rowtype; v_subscription_id uuid;
  v_transaction_id uuid; v_amount numeric;
begin
  if not private.is_school_member(p_school_id) then raise exception 'Active school membership required'; end if;
  if p_billing_months not in (1,3,6,12) then raise exception 'Billing duration must be 1, 3, 6 or 12 months'; end if;
  if p_payment_method not in ('bank_transfer','mobile_banking','cash','card','other') then raise exception 'Unsupported payment method'; end if;
  select * into v_plan from platform.subscription_plans where id=p_plan_id and is_active=true;
  if not found then raise exception 'Selected plan is unavailable'; end if;
  if v_plan.billing_cycle='quarterly' and p_billing_months not in (3,6,12) then raise exception 'Quarterly plans require at least 3 months'; end if;
  if v_plan.billing_cycle='yearly' and p_billing_months <> 12 then raise exception 'Yearly plans require a 12-month term'; end if;
  v_amount := case v_plan.billing_cycle
    when 'quarterly' then v_plan.price * (p_billing_months / 3.0)
    when 'yearly' then v_plan.price * (p_billing_months / 12.0)
    else v_plan.price * p_billing_months end;
  select id into v_subscription_id from platform.subscriptions where school_id=p_school_id
    order by started_at desc nulls last limit 1;
  insert into platform.billing_transactions(school_id,subscription_id,plan_id,billing_months,amount,status,payment_method,payment_reference,payment_note)
  values(p_school_id,v_subscription_id,p_plan_id,p_billing_months,v_amount,'pending',p_payment_method,
    nullif(pg_catalog.btrim(coalesce(p_payment_reference,'')),''),nullif(pg_catalog.btrim(coalesce(p_payment_note,'')),''))
  returning id into v_transaction_id;
  return pg_catalog.jsonb_build_object('transaction_id',v_transaction_id,'amount',v_amount);
end;
$$;
revoke all on function platform.request_renewal(uuid,uuid,smallint,text,text,text) from public, anon;
grant execute on function platform.request_renewal(uuid,uuid,smallint,text,text,text) to authenticated;
