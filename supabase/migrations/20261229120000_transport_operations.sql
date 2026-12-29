-- Dedicated, tenant-scoped transport operations.
-- Existing routes and vehicles are preserved; this migration adds the missing operational lifecycle.

create table if not exists transport.route_stops (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  route_id uuid not null references transport.routes(id) on delete cascade,
  stop_name text not null check (char_length(btrim(stop_name)) between 1 and 160),
  stop_order integer not null check (stop_order > 0),
  pickup_time time,
  dropoff_time time,
  monthly_fee numeric(12,2) not null default 0 check (monthly_fee >= 0),
  status text not null default 'active' check (status in ('active','inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, route_id, stop_order),
  unique (school_id, id)
);
create index if not exists route_stops_route_order_idx on transport.route_stops(school_id, route_id, stop_order);

create table if not exists transport.passenger_assignments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  student_id uuid not null references people.students(id) on delete restrict,
  route_id uuid not null references transport.routes(id) on delete restrict,
  stop_id uuid references transport.route_stops(id) on delete set null,
  start_date date not null default current_date,
  end_date date,
  status text not null default 'active' check (status in ('pending','active','suspended','completed','cancelled')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date),
  unique (school_id, id)
);
create unique index if not exists transport_one_active_assignment_per_student
  on transport.passenger_assignments(school_id, student_id) where status = 'active';
create index if not exists transport_assignments_route_status_idx
  on transport.passenger_assignments(school_id, route_id, status);

create table if not exists transport.fuel_logs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  vehicle_id uuid not null references transport.vehicles(id) on delete restrict,
  fuel_date date not null default current_date,
  litres numeric(10,2) not null check (litres > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  total_cost numeric(12,2) generated always as (round(litres * unit_price, 2)) stored,
  odometer numeric(12,1) check (odometer is null or odometer >= 0),
  supplier text,
  receipt_reference text,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists transport_fuel_logs_vehicle_date_idx
  on transport.fuel_logs(school_id, vehicle_id, fuel_date desc);

create table if not exists transport.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  vehicle_id uuid not null references transport.vehicles(id) on delete restrict,
  service_type text not null check (char_length(btrim(service_type)) between 1 and 160),
  service_date date not null default current_date,
  odometer numeric(12,1) check (odometer is null or odometer >= 0),
  cost numeric(12,2) not null default 0 check (cost >= 0),
  vendor text,
  next_service_date date,
  status text not null default 'scheduled' check (status in ('scheduled','in-progress','completed','cancelled')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (next_service_date is null or next_service_date >= service_date)
);
create index if not exists transport_maintenance_vehicle_date_idx
  on transport.maintenance_records(school_id, vehicle_id, service_date desc);

create table if not exists transport.transport_settings (
  school_id uuid primary key references core.schools(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now()
);

create or replace function transport.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $function$
begin
  new.updated_at := now();
  return new;
end;
$function$;
revoke all on function transport.touch_updated_at() from public, anon, authenticated;

drop trigger if exists route_stops_touch_updated_at on transport.route_stops;
create trigger route_stops_touch_updated_at before update on transport.route_stops
for each row execute function transport.touch_updated_at();
drop trigger if exists passenger_assignments_touch_updated_at on transport.passenger_assignments;
create trigger passenger_assignments_touch_updated_at before update on transport.passenger_assignments
for each row execute function transport.touch_updated_at();
drop trigger if exists maintenance_records_touch_updated_at on transport.maintenance_records;
create trigger maintenance_records_touch_updated_at before update on transport.maintenance_records
for each row execute function transport.touch_updated_at();
drop trigger if exists transport_settings_touch_updated_at on transport.transport_settings;
create trigger transport_settings_touch_updated_at before update on transport.transport_settings
for each row execute function transport.touch_updated_at();

create or replace function transport.set_settings_actor()
returns trigger language plpgsql set search_path = ''
as $function$
begin
  new.updated_by := auth.uid();
  if tg_op = 'UPDATE' then new.updated_at := now(); end if;
  return new;
end;
$function$;
revoke all on function transport.set_settings_actor() from public, anon, authenticated;
drop trigger if exists transport_settings_set_actor on transport.transport_settings;
create trigger transport_settings_set_actor before insert or update on transport.transport_settings
for each row execute function transport.set_settings_actor();

-- Keep relationships within the same school even when a client submits forged foreign IDs.
create or replace function transport.validate_school_relationships()
returns trigger language plpgsql security definer set search_path = ''
as $function$
declare
  v_school uuid;
begin
  if tg_table_name = 'route_stops' then
    select school_id into v_school from transport.routes where id = new.route_id;
    if v_school is distinct from new.school_id then raise exception 'Route must belong to the active school'; end if;
  elsif tg_table_name = 'passenger_assignments' then
    select school_id into v_school from people.students where id = new.student_id;
    if v_school is distinct from new.school_id then raise exception 'Student must belong to the active school'; end if;
    select school_id into v_school from transport.routes where id = new.route_id;
    if v_school is distinct from new.school_id then raise exception 'Route must belong to the active school'; end if;
    if new.stop_id is not null then
      select school_id into v_school from transport.route_stops where id = new.stop_id and route_id = new.route_id;
      if v_school is distinct from new.school_id then raise exception 'Stop must belong to the selected route and school'; end if;
    end if;
  else
    select school_id into v_school from transport.vehicles where id = new.vehicle_id;
    if v_school is distinct from new.school_id then raise exception 'Vehicle must belong to the active school'; end if;
  end if;
  return new;
end;
$function$;
revoke all on function transport.validate_school_relationships() from public, anon, authenticated;

drop trigger if exists route_stops_validate_school on transport.route_stops;
create trigger route_stops_validate_school before insert or update on transport.route_stops
for each row execute function transport.validate_school_relationships();
drop trigger if exists passenger_assignments_validate_school on transport.passenger_assignments;
create trigger passenger_assignments_validate_school before insert or update on transport.passenger_assignments
for each row execute function transport.validate_school_relationships();
drop trigger if exists fuel_logs_validate_school on transport.fuel_logs;
create trigger fuel_logs_validate_school before insert or update on transport.fuel_logs
for each row execute function transport.validate_school_relationships();
drop trigger if exists maintenance_records_validate_school on transport.maintenance_records;
create trigger maintenance_records_validate_school before insert or update on transport.maintenance_records
for each row execute function transport.validate_school_relationships();

alter table transport.route_stops enable row level security;
alter table transport.passenger_assignments enable row level security;
alter table transport.fuel_logs enable row level security;
alter table transport.maintenance_records enable row level security;
alter table transport.transport_settings enable row level security;
revoke all on schema transport from anon;
grant usage on schema transport to authenticated;
revoke all on table transport.route_stops, transport.passenger_assignments, transport.fuel_logs,
  transport.maintenance_records, transport.transport_settings from anon, authenticated;
grant select, insert, update, delete on transport.route_stops, transport.passenger_assignments,
  transport.fuel_logs, transport.maintenance_records to authenticated;
grant select, insert, update on transport.transport_settings to authenticated;

-- View/create/update/delete is permission checked per operation and per school.
do $policies$
declare
  v_table text;
  v_page text;
  v_action text;
begin
  for v_table, v_page in select * from (values
    ('route_stops','transport_requests'),
    ('passenger_assignments','student_assignments'),
    ('fuel_logs','fuel'),
    ('maintenance_records','maintenance')
  ) as t(table_name,page_key)
  loop
    foreach v_action in array array['select','insert','update','delete'] loop
      execute format('drop policy if exists %I on transport.%I',v_table||'_'||v_action,v_table);
      if v_action = 'select' then
        execute format('create policy %I on transport.%I for select to authenticated using (private.has_school_permission(school_id, %L))',v_table||'_select',v_table,'transport.'||v_page||'.view');
      elsif v_action = 'insert' then
        execute format('create policy %I on transport.%I for insert to authenticated with check (private.has_school_permission(school_id, %L))',v_table||'_insert',v_table,'transport.'||v_page||'.create');
      elsif v_action = 'update' then
        execute format('create policy %I on transport.%I for update to authenticated using (private.has_school_permission(school_id, %L)) with check (private.has_school_permission(school_id, %L))',v_table||'_update',v_table,'transport.'||v_page||'.update','transport.'||v_page||'.update');
      else
        execute format('create policy %I on transport.%I for delete to authenticated using (private.has_school_permission(school_id, %L))',v_table||'_delete',v_table,'transport.'||v_page||'.delete');
      end if;
    end loop;
  end loop;
end;
$policies$;

drop policy if exists transport_settings_select on transport.transport_settings;
create policy transport_settings_select on transport.transport_settings for select to authenticated
using (private.has_school_permission(school_id,'transport.settings.view'));
drop policy if exists transport_settings_insert on transport.transport_settings;
create policy transport_settings_insert on transport.transport_settings for insert to authenticated
with check (private.has_school_permission(school_id,'transport.settings.update'));
drop policy if exists transport_settings_update on transport.transport_settings;
create policy transport_settings_update on transport.transport_settings for update to authenticated
using (private.has_school_permission(school_id,'transport.settings.update'))
with check (private.has_school_permission(school_id,'transport.settings.update'));

with pages(page_key,page_title) as (values
  ('transport_requests','Routes & stops'),
  ('student_assignments','Student passenger assignments'),
  ('fuel','Fuel logs'),
  ('maintenance','Vehicle maintenance'),
  ('reports','Transport reports'),
  ('settings','Transport settings')
), actions(action_key,action_label) as (values
  ('view','View'),('create','Create'),('update','Update'),('delete','Delete')
)
insert into identity.permissions(permission_key,description)
select 'transport.'||p.page_key||'.'||a.action_key,a.action_label||' '||lower(p.page_title)
from pages p cross join actions a
on conflict(permission_key) do update set description=excluded.description;

insert into identity.role_permissions(role_id,permission_id)
select r.id,p.id from identity.roles r
join identity.permissions p on p.permission_key like any(array[
  'transport.transport_requests.%','transport.student_assignments.%','transport.fuel.%',
  'transport.maintenance.%','transport.reports.%','transport.settings.%'
])
where r.name='Admin'
on conflict do nothing;


-- Passenger assignment capacity is checked under a vehicle row lock to prevent concurrent overbooking.
create or replace function transport.validate_passenger_capacity()
returns trigger language plpgsql security definer set search_path = ''
as $function$
declare
  v_vehicle_id uuid;
  v_capacity integer;
  v_assigned integer;
begin
  if new.status <> 'active' then return new; end if;
  select r.vehicle_id, v.capacity
    into v_vehicle_id, v_capacity
  from transport.routes r
  join transport.vehicles v on v.id = r.vehicle_id and v.school_id = r.school_id
  where r.id = new.route_id and r.school_id = new.school_id
  for update of v;
  if v_vehicle_id is null or v_capacity is null then
    raise exception 'Assign an active vehicle with a passenger capacity before activating passengers';
  end if;
  select count(*)::integer into v_assigned
  from transport.passenger_assignments a
  where a.school_id = new.school_id and a.route_id = new.route_id and a.status = 'active'
    and a.id <> new.id;
  if v_assigned >= v_capacity then
    raise exception 'The selected route vehicle has reached its passenger capacity';
  end if;
  return new;
end;
$function$;
revoke all on function transport.validate_passenger_capacity() from public, anon, authenticated;
drop trigger if exists passenger_assignments_capacity on transport.passenger_assignments;
create trigger passenger_assignments_capacity before insert or update on transport.passenger_assignments
for each row execute function transport.validate_passenger_capacity();

-- Related-record lookups are limited to the page that needs them; reports receive read-only access to aggregate sources.
drop policy if exists transport_routes_related_select on transport.routes;
create policy transport_routes_related_select on transport.routes for select to authenticated
using (
  private.has_school_permission(school_id,'transport.passenger_assignments.view')
  or private.has_school_permission(school_id,'transport.student_assignments.view')
  or private.has_school_permission(school_id,'transport.reports.view')
);
drop policy if exists transport_vehicles_related_select on transport.vehicles;
create policy transport_vehicles_related_select on transport.vehicles for select to authenticated
using (
  private.has_school_permission(school_id,'transport.transport_requests.view')
  or private.has_school_permission(school_id,'transport.student_assignments.view')
  or private.has_school_permission(school_id,'transport.fuel.view')
  or private.has_school_permission(school_id,'transport.maintenance.view')
  or private.has_school_permission(school_id,'transport.reports.view')
);
drop policy if exists transport_route_stops_related_select on transport.route_stops;
create policy transport_route_stops_related_select on transport.route_stops for select to authenticated
using (
  private.has_school_permission(school_id,'transport.student_assignments.view')
  or private.has_school_permission(school_id,'transport.reports.view')
);
drop policy if exists transport_assignments_fleet_lookup_select on transport.passenger_assignments;
create policy transport_assignments_fleet_lookup_select on transport.passenger_assignments for select to authenticated
using (private.has_school_permission(school_id,'transport.passenger_assignments.view'));
drop policy if exists transport_assignments_report_select on transport.passenger_assignments;
create policy transport_assignments_report_select on transport.passenger_assignments for select to authenticated
using (private.has_school_permission(school_id,'transport.reports.view'));
drop policy if exists transport_fuel_report_select on transport.fuel_logs;
create policy transport_fuel_report_select on transport.fuel_logs for select to authenticated
using (private.has_school_permission(school_id,'transport.reports.view'));
drop policy if exists transport_maintenance_report_select on transport.maintenance_records;
create policy transport_maintenance_report_select on transport.maintenance_records for select to authenticated
using (private.has_school_permission(school_id,'transport.reports.view'));

-- A narrow lookup RPC exposes only the student fields needed by transport staff.
create or replace function transport.get_transport_students(p_school_id uuid)
returns table(id uuid, student_code text, first_name text, last_name text)
language plpgsql stable security definer set search_path = ''
as $function$
begin
  if not private.has_school_permission(p_school_id, 'transport.student_assignments.view') then
    raise exception 'Transport passenger assignment view permission required';
  end if;
  return query
    select s.id, s.student_code, s.first_name, s.last_name
    from people.students s
    where s.school_id = p_school_id and s.status = 'active'
    order by s.student_code
    limit 2000;
end;
$function$;
revoke all on function transport.get_transport_students(uuid) from public, anon;
grant execute on function transport.get_transport_students(uuid) to authenticated;
