-- Issue #165: serialize student/staff plan usage with an atomic per-school counter.
-- The existing RLS count check remains as a secondary guard; this trigger is the
-- concurrency-safe source of enforcement for INSERT and school reassignment.

create table if not exists private.school_resource_usage (
  school_id uuid not null references core.schools(id) on delete cascade,
  resource text not null check (resource in ('students','staff')),
  used_count bigint not null default 0 check (used_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (school_id, resource)
);

revoke all on private.school_resource_usage from public, anon, authenticated;

-- Freeze writes while the initial counter snapshot is built so the counters
-- cannot miss rows created during the backfill.
lock table people.students, people.staff in access exclusive mode;

insert into private.school_resource_usage(school_id, resource, used_count)
select school_id, 'students', count(*) from people.students group by school_id
on conflict (school_id, resource) do update
set used_count = excluded.used_count, updated_at = now();

insert into private.school_resource_usage(school_id, resource, used_count)
select school_id, 'staff', count(*) from people.staff group by school_id
on conflict (school_id, resource) do update
set used_count = excluded.used_count, updated_at = now();

create or replace function private.enforce_school_resource_limit_counter()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_resource text := tg_table_name;
  v_limit integer := 0;
  v_features jsonb;
  v_new_count bigint;
begin
  if v_resource not in ('students', 'staff') then
    raise exception 'Unsupported school resource table';
  end if;

  if tg_op = 'UPDATE' and old.school_id is not distinct from new.school_id then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    update private.school_resource_usage
      set used_count = greatest(used_count - 1, 0), updated_at = now()
      where school_id = old.school_id and resource = v_resource;
  end if;

  select p.features into v_features
  from platform.subscriptions s
  join platform.subscription_plans p on p.id = s.plan_id
  where s.school_id = new.school_id
    and s.status in ('trial', 'active', 'past_due')
    and (s.expires_at is null or s.expires_at > now() or s.grace_period_ends_at > now())
  order by s.started_at desc nulls last
  limit 1;

  if v_features is null then
    raise exception 'No active subscription is available for this school';
  end if;

  v_limit := coalesce((v_features -> 'limits' ->> v_resource)::integer, 0);

  insert into private.school_resource_usage(school_id, resource, used_count)
  values (new.school_id, v_resource, 0)
  on conflict (school_id, resource) do nothing;

  update private.school_resource_usage
  set used_count = used_count + 1, updated_at = now()
  where school_id = new.school_id
    and resource = v_resource
    and (v_limit <= 0 or used_count < v_limit)
  returning used_count into v_new_count;

  if v_new_count is null then
    raise exception 'The school has reached its % plan limit', v_resource
      using errcode = '23514';
  end if;

  return new;
end
$function$;

create or replace function private.decrement_school_resource_limit_counter()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  update private.school_resource_usage
  set used_count = greatest(used_count - 1, 0), updated_at = now()
  where school_id = old.school_id and resource = tg_table_name;
  return old;
end
$function$;

drop trigger if exists students_plan_limit_counter on people.students;
create trigger students_plan_limit_counter
before insert or update of school_id on people.students
for each row execute function private.enforce_school_resource_limit_counter();

drop trigger if exists staff_plan_limit_counter on people.staff;
create trigger staff_plan_limit_counter
before insert or update of school_id on people.staff
for each row execute function private.enforce_school_resource_limit_counter();

drop trigger if exists students_plan_limit_counter_delete on people.students;
create trigger students_plan_limit_counter_delete
after delete on people.students
for each row execute function private.decrement_school_resource_limit_counter();

drop trigger if exists staff_plan_limit_counter_delete on people.staff;
create trigger staff_plan_limit_counter_delete
after delete on people.staff
for each row execute function private.decrement_school_resource_limit_counter();

revoke all on function private.enforce_school_resource_limit_counter() from public, anon, authenticated;
revoke all on function private.decrement_school_resource_limit_counter() from public, anon, authenticated;
