-- Floor Operations: school buildings, floors, room maps and timetable allocations.
begin;

alter table academics.class_routines
  add constraint class_routines_school_id_id_key unique (school_id, id);

create table if not exists operations.buildings (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  building_code text not null,
  name text not null,
  address text,
  building_type text not null default 'academic'
    check (building_type in ('academic','administrative','residential','sports','other')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, building_code),
  check (length(btrim(building_code)) between 1 and 24),
  check (length(btrim(name)) between 1 and 120)
);

create table if not exists operations.floors (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  building_id uuid not null,
  name text not null,
  floor_number smallint not null,
  map_columns smallint not null default 6 check (map_columns between 2 and 16),
  map_rows smallint not null default 5 check (map_rows between 2 and 16),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, building_id, floor_number),
  foreign key (school_id, building_id)
    references operations.buildings(school_id, id) on delete cascade,
  check (length(btrim(name)) between 1 and 80)
);

create table if not exists operations.rooms (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  floor_id uuid not null,
  room_number text not null,
  name text not null,
  room_type text not null default 'classroom'
    check (room_type in ('classroom','science_lab','computer_lab','library','office','auditorium','meeting','washroom','other')),
  capacity integer not null default 0 check (capacity between 0 and 5000),
  status text not null default 'active'
    check (status in ('active','maintenance','closed')),
  map_x smallint not null default 1,
  map_y smallint not null default 1,
  map_width smallint not null default 1 check (map_width between 1 and 16),
  map_height smallint not null default 1 check (map_height between 1 and 16),
  facilities text[] not null default '{}',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, floor_id, room_number),
  foreign key (school_id, floor_id)
    references operations.floors(school_id, id) on delete cascade,
  check (length(btrim(room_number)) between 1 and 24),
  check (length(btrim(name)) between 1 and 120),
  check (map_x between 1 and 16 and map_y between 1 and 16)
);

create table if not exists operations.room_allocations (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  room_id uuid not null,
  routine_id uuid not null,
  weekday smallint not null check (weekday between 0 and 6),
  period_no smallint not null check (period_no between 1 and 24),
  starts_at time not null,
  ends_at time not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, routine_id),
  unique (school_id, room_id, weekday, period_no),
  foreign key (school_id, room_id)
    references operations.rooms(school_id, id) on delete cascade,
  foreign key (school_id, routine_id)
    references academics.class_routines(school_id, id) on delete cascade,
  check (ends_at > starts_at)
);

create index if not exists floor_buildings_school_active_idx
  on operations.buildings(school_id, is_active, name);
create index if not exists floor_floors_school_building_idx
  on operations.floors(school_id, building_id, floor_number);
create index if not exists floor_rooms_school_floor_idx
  on operations.rooms(school_id, floor_id, status, room_number);
create index if not exists floor_allocations_school_slot_idx
  on operations.room_allocations(school_id, weekday, period_no, room_id);
create index if not exists floor_allocations_school_room_idx
  on operations.room_allocations(school_id, room_id, weekday, starts_at);

create or replace function operations.sync_room_allocation_schedule()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_routine academics.class_routines%rowtype;
begin
  select * into v_routine
  from academics.class_routines
  where school_id = new.school_id and id = new.routine_id;
  if not found then
    raise exception 'Class routine was not found in this school' using errcode = '23503';
  end if;
  new.weekday := v_routine.weekday;
  new.period_no := v_routine.period_no;
  new.starts_at := v_routine.starts_at;
  new.ends_at := v_routine.ends_at;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists room_allocations_sync_schedule on operations.room_allocations;
create trigger room_allocations_sync_schedule
before insert or update of school_id, room_id, routine_id
on operations.room_allocations
for each row execute function operations.sync_room_allocation_schedule();

create or replace function operations.touch_floor_operations_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['buildings','floors','rooms','room_allocations'] loop
    execute format('drop trigger if exists %I on operations.%I',t||'_touch_updated_at',t);
    execute format('create trigger %I before update on operations.%I for each row execute function operations.touch_floor_operations_updated_at()',t||'_touch_updated_at',t);
    execute format('alter table operations.%I enable row level security',t);
    execute format('revoke all on operations.%I from anon, authenticated',t);
    execute format('grant select, insert, update, delete on operations.%I to authenticated',t);
  end loop;
end $$;

create policy buildings_select on operations.buildings
for select to authenticated
using (private.has_school_permission(school_id,'floor-operations.buildings_floors.view'));
create policy buildings_insert on operations.buildings
for insert to authenticated
with check (private.has_school_permission(school_id,'floor-operations.buildings_floors.create'));
create policy buildings_update on operations.buildings
for update to authenticated
using (private.has_school_permission(school_id,'floor-operations.buildings_floors.update'))
with check (private.has_school_permission(school_id,'floor-operations.buildings_floors.update'));
create policy buildings_delete on operations.buildings
for delete to authenticated
using (private.has_school_permission(school_id,'floor-operations.buildings_floors.delete'));

create policy floors_select on operations.floors
for select to authenticated
using (private.has_school_permission(school_id,'floor-operations.buildings_floors.view'));
create policy floors_insert on operations.floors
for insert to authenticated
with check (private.has_school_permission(school_id,'floor-operations.buildings_floors.create'));
create policy floors_update on operations.floors
for update to authenticated
using (private.has_school_permission(school_id,'floor-operations.buildings_floors.update'))
with check (private.has_school_permission(school_id,'floor-operations.buildings_floors.update'));
create policy floors_delete on operations.floors
for delete to authenticated
using (private.has_school_permission(school_id,'floor-operations.buildings_floors.delete'));

create policy rooms_select on operations.rooms
for select to authenticated
using (private.has_school_permission(school_id,'floor-operations.rooms.view'));
create policy rooms_insert on operations.rooms
for insert to authenticated
with check (private.has_school_permission(school_id,'floor-operations.rooms.create'));
create policy rooms_update on operations.rooms
for update to authenticated
using (private.has_school_permission(school_id,'floor-operations.rooms.update'))
with check (private.has_school_permission(school_id,'floor-operations.rooms.update'));
create policy rooms_delete on operations.rooms
for delete to authenticated
using (private.has_school_permission(school_id,'floor-operations.rooms.delete'));

create policy room_allocations_select on operations.room_allocations
for select to authenticated
using (private.has_school_permission(school_id,'floor-operations.room_allocation.view'));
create policy room_allocations_insert on operations.room_allocations
for insert to authenticated
with check (private.has_school_permission(school_id,'floor-operations.room_allocation.create'));
create policy room_allocations_update on operations.room_allocations
for update to authenticated
using (private.has_school_permission(school_id,'floor-operations.room_allocation.update'))
with check (private.has_school_permission(school_id,'floor-operations.room_allocation.update'));
create policy room_allocations_delete on operations.room_allocations
for delete to authenticated
using (private.has_school_permission(school_id,'floor-operations.room_allocation.delete'));

with permissions(permission_key,description) as (
  values
    ('floor-operations.overview.view','View Floor Operations overview'),
    ('floor-operations.school_map.view','View interactive school floor maps'),
    ('floor-operations.buildings_floors.view','View buildings and floors'),
    ('floor-operations.buildings_floors.create','Create buildings and floors'),
    ('floor-operations.buildings_floors.update','Update buildings and floors'),
    ('floor-operations.buildings_floors.delete','Delete buildings and floors'),
    ('floor-operations.rooms.view','View rooms'),
    ('floor-operations.rooms.create','Create rooms'),
    ('floor-operations.rooms.update','Update rooms'),
    ('floor-operations.rooms.delete','Delete rooms'),
    ('floor-operations.room_allocation.view','View room allocations'),
    ('floor-operations.room_allocation.create','Allocate rooms to class routines'),
    ('floor-operations.room_allocation.update','Update room allocations'),
    ('floor-operations.room_allocation.delete','Remove room allocations'),
    ('floor-operations.live_operations.view','View live classroom operations'),
    ('floor-operations.maintenance.view','View room maintenance'),
    ('floor-operations.reports.view','View floor utilization reports'),
    ('floor-operations.settings.view','View Floor Operations settings')
)
insert into identity.permissions(permission_key,description)
select permission_key,description from permissions
on conflict(permission_key) do update set description=excluded.description;

insert into identity.role_permissions(role_id,permission_id)
select r.id,p.id
from identity.roles r
cross join identity.permissions p
where r.name in ('Admin','Principal')
  and p.permission_key like 'floor-operations.%'
on conflict do nothing;

commit;
