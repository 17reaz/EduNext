-- Issue #140: create a real, tenant-scoped passenger assignment resource.
create table if not exists transport.passenger_assignments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  student_id uuid not null,
  route_id uuid not null,
  vehicle_id uuid not null,
  pickup_point text,
  dropoff_point text,
  status text not null default 'active' check (status in ('active','completed','cancelled')),
  assigned_at timestamptz not null default now(),
  notes text,
  created_at timestamptz not null default now(),
  unique (school_id, id),
  foreign key (school_id, student_id) references people.students(school_id,id),
  foreign key (school_id, route_id) references transport.routes(school_id,id),
  foreign key (school_id, vehicle_id) references transport.vehicles(school_id,id)
);

create index if not exists transport_passenger_assignments_school_route_idx
  on transport.passenger_assignments (school_id, route_id, status);
create index if not exists transport_passenger_assignments_school_vehicle_idx
  on transport.passenger_assignments (school_id, vehicle_id, status);
create unique index if not exists transport_passenger_assignments_one_active_per_student
  on transport.passenger_assignments (school_id, student_id)
  where status = 'active';

insert into identity.permissions(permission_key, description)
values
  ('transport.passenger_assignments.view', 'View student passenger assignments'),
  ('transport.passenger_assignments.create', 'Create student passenger assignments'),
  ('transport.passenger_assignments.update', 'Update student passenger assignments'),
  ('transport.passenger_assignments.delete', 'Delete student passenger assignments')
on conflict (permission_key) do update set description = excluded.description;

insert into identity.role_permissions(role_id, permission_id)
select r.id, p.id
from identity.roles r
join identity.permissions p on p.permission_key in (
  'transport.passenger_assignments.view',
  'transport.passenger_assignments.create',
  'transport.passenger_assignments.update',
  'transport.passenger_assignments.delete'
)
where r.name in ('Owner','Admin','Principal','Transport Manager')
on conflict do nothing;

alter table transport.passenger_assignments enable row level security;
grant select, insert, update, delete on transport.passenger_assignments to authenticated;
drop policy if exists tenant_member_manage on transport.passenger_assignments;
create policy passenger_assignments_select on transport.passenger_assignments
for select to authenticated
using (private.is_school_member(school_id) and private.has_school_permission(school_id, 'transport.passenger_assignments.view'));
create policy passenger_assignments_insert on transport.passenger_assignments
for insert to authenticated
with check (private.is_school_member(school_id) and private.has_school_permission(school_id, 'transport.passenger_assignments.create'));
create policy passenger_assignments_update on transport.passenger_assignments
for update to authenticated
using (private.is_school_member(school_id) and private.has_school_permission(school_id, 'transport.passenger_assignments.update'))
with check (private.is_school_member(school_id) and private.has_school_permission(school_id, 'transport.passenger_assignments.update'));
create policy passenger_assignments_delete on transport.passenger_assignments
for delete to authenticated
using (private.is_school_member(school_id) and private.has_school_permission(school_id, 'transport.passenger_assignments.delete'));

create or replace function private.validate_transport_passenger_assignment()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_student_status text;
  v_route_vehicle uuid;
  v_route_status text;
  v_vehicle_status text;
  v_capacity integer;
  v_active_count integer;
begin
  if tg_op = 'INSERT' and new.status <> 'active' then
    raise exception 'New passenger assignments must start as active' using errcode = '22023';
  end if;
  if new.status <> 'active' then return new; end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(new.school_id::text),
    pg_catalog.hashtext(new.vehicle_id::text)
  );
  perform 1 from transport.vehicles v
  where v.school_id = new.school_id and v.id = new.vehicle_id
  for update;
  if not found then raise exception 'Vehicle does not belong to this school' using errcode = '23503'; end if;

  select v.status, v.capacity into v_vehicle_status, v_capacity
  from transport.vehicles v where v.school_id = new.school_id and v.id = new.vehicle_id;
  if v_vehicle_status <> 'active' then raise exception 'Only active vehicles can receive passengers' using errcode = '23514'; end if;

  select r.vehicle_id, r.status into v_route_vehicle, v_route_status
  from transport.routes r where r.school_id = new.school_id and r.id = new.route_id;
  if not found or v_route_status <> 'active' or v_route_vehicle is distinct from new.vehicle_id then
    raise exception 'The selected active route must belong to this vehicle and school' using errcode = '23514';
  end if;

  select s.status into v_student_status
  from people.students s where s.school_id = new.school_id and s.id = new.student_id
  for share;
  if not found or lower(coalesce(v_student_status,'')) <> 'active' then
    raise exception 'Only active students in this school can be assigned to transport' using errcode = '23514';
  end if;

  if new.status = 'active' then
    select count(*) into v_active_count
    from transport.passenger_assignments a
    where a.school_id = new.school_id and a.vehicle_id = new.vehicle_id
      and a.status = 'active' and a.id is distinct from new.id;
    if v_capacity is not null and v_active_count >= v_capacity then
      raise exception 'This vehicle has reached its passenger capacity' using errcode = '23514';
    end if;
  end if;
  return new;
end
$function$;

drop trigger if exists passenger_assignments_validate on transport.passenger_assignments;
create trigger passenger_assignments_validate
before insert or update of school_id, student_id, route_id, vehicle_id, status
on transport.passenger_assignments
for each row execute function private.validate_transport_passenger_assignment();

revoke all on function private.validate_transport_passenger_assignment() from public, anon, authenticated;


create policy transport_vehicles_passenger_assignment_lookup on transport.vehicles
for select to authenticated
using (private.is_school_member(school_id) and private.has_school_permission(school_id, 'transport.passenger_assignments.view'));

create policy transport_routes_passenger_assignment_lookup on transport.routes
for select to authenticated
using (private.is_school_member(school_id) and private.has_school_permission(school_id, 'transport.passenger_assignments.view'));
