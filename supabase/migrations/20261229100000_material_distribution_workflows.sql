-- Material Distribution: tenant-scoped issue, request and return ledger.
-- Inventory stock_movements remains the single source of truth for on-hand quantities.

create table if not exists inventory.material_requests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  request_no text not null,
  student_id uuid not null,
  item_id uuid not null,
  quantity numeric(14,3) not null check (quantity > 0),
  request_date date not null default current_date,
  required_by date,
  reason text,
  status text not null default 'submitted'
    check (status in ('draft','submitted','approved','rejected','fulfilled','cancelled')),
  decision_note text,
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id,id),
  unique (school_id,request_no),
  foreign key (school_id,item_id) references inventory.items(school_id,id),
  check (required_by is null or required_by >= request_date)
);

create table if not exists inventory.material_distributions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  distribution_no text not null,
  student_id uuid not null,
  item_id uuid not null,
  request_id uuid,
  quantity numeric(14,3) not null check (quantity > 0),
  returned_quantity numeric(14,3) not null default 0 check (returned_quantity >= 0),
  issued_on date not null default current_date,
  status text not null default 'issued' check (status in ('issued','partially_returned','returned')),
  reference text,
  notes text,
  issued_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (school_id,id),
  unique (school_id,distribution_no),
  foreign key (school_id,item_id) references inventory.items(school_id,id),
  foreign key (school_id,request_id) references inventory.material_requests(school_id,id),
  check (returned_quantity <= quantity)
);

create table if not exists inventory.material_returns (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  distribution_id uuid not null,
  quantity numeric(14,3) not null check (quantity > 0),
  returned_on date not null default current_date,
  condition text not null default 'good' check (condition in ('good','damaged','lost')),
  notes text,
  received_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key (school_id,distribution_id) references inventory.material_distributions(school_id,id)
);

create index if not exists material_requests_school_status_date_idx
  on inventory.material_requests(school_id,status,request_date desc);
create index if not exists material_distributions_school_student_date_idx
  on inventory.material_distributions(school_id,student_id,issued_on desc);
create index if not exists material_distributions_school_item_date_idx
  on inventory.material_distributions(school_id,item_id,issued_on desc);
create index if not exists material_returns_school_distribution_idx
  on inventory.material_returns(school_id,distribution_id,returned_on desc);

create or replace function inventory.guard_material_request()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if old.school_id is distinct from new.school_id
      or old.request_no is distinct from new.request_no
      or old.student_id is distinct from new.student_id
      or old.item_id is distinct from new.item_id
      or old.quantity is distinct from new.quantity then
      raise exception 'Request identity and quantity cannot be changed after creation' using errcode='23514';
    end if;
    if old.status in ('fulfilled','rejected','cancelled') and new.status is distinct from old.status then
      raise exception 'Closed requests cannot be reopened' using errcode='23514';
    end if;
    if new.status in ('approved','rejected') and old.status not in ('submitted','draft') then
      raise exception 'Only submitted requests can be decided' using errcode='23514';
    end if;
    if new.status in ('approved','rejected') and new.decided_by is null then
      new.decided_by := auth.uid();
      new.decided_at := now();
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;
revoke all on function inventory.guard_material_request() from public,anon,authenticated;
drop trigger if exists material_request_guard on inventory.material_requests;
create trigger material_request_guard before update on inventory.material_requests
for each row execute function inventory.guard_material_request();

create or replace function inventory.post_material_distribution()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare v_request inventory.material_requests%rowtype;
begin
  if auth.uid() is null then raise exception 'Authenticated actor required' using errcode='42501'; end if;
  if not private.has_school_table_permission(new.school_id,'material-distribution','distribution','create')
    or not private.has_school_table_permission(new.school_id,'inventory','stock_movements','create') then
    raise exception 'You do not have permission to issue materials' using errcode='42501';
  end if;
  perform 1 from inventory.items i
    where i.school_id=new.school_id and i.id=new.item_id and i.is_active for update;
  if not found then raise exception 'Active inventory item not found' using errcode='23503'; end if;
  if new.request_id is not null then
    select * into v_request from inventory.material_requests
      where school_id=new.school_id and id=new.request_id for update;
    if not found or v_request.status <> 'approved'
      or v_request.student_id <> new.student_id or v_request.item_id <> new.item_id
      or new.quantity > v_request.quantity then
      raise exception 'Distribution must match an approved request and its quantity' using errcode='23514';
    end if;
    update inventory.material_requests set status='fulfilled', updated_at=now()
      where school_id=new.school_id and id=new.request_id;
  end if;
  insert into inventory.stock_movements(school_id,item_id,movement_type,quantity,reference,movement_date,source_type,source_id,notes)
  values(new.school_id,new.item_id,'out',new.quantity,new.distribution_no,new.issued_on,'material_distribution',new.id,
    'Issued to student ' || new.student_id::text);
  new.issued_by := auth.uid();
  return new;
end;
$$;
revoke all on function inventory.post_material_distribution() from public,anon,authenticated;
drop trigger if exists material_distribution_post_stock on inventory.material_distributions;
create trigger material_distribution_post_stock before insert on inventory.material_distributions
for each row execute function inventory.post_material_distribution();

create or replace function inventory.post_material_return()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare v_distribution inventory.material_distributions%rowtype;
begin
  if auth.uid() is null then raise exception 'Authenticated actor required' using errcode='42501'; end if;
  if not private.has_school_table_permission(new.school_id,'material-distribution','distribution','update')
    or not private.has_school_table_permission(new.school_id,'inventory','stock_movements','create') then
    raise exception 'You do not have permission to receive returned materials' using errcode='42501';
  end if;
  select * into v_distribution from inventory.material_distributions
    where school_id=new.school_id and id=new.distribution_id for update;
  if not found then raise exception 'Distribution not found' using errcode='P0002'; end if;
  if new.condition <> 'good' then
    raise exception 'Damaged or lost items must be recorded in notes and adjusted by an authorized inventory user' using errcode='23514';
  end if;
  if v_distribution.returned_quantity + new.quantity > v_distribution.quantity then
    raise exception 'Return quantity exceeds the outstanding issued quantity' using errcode='23514';
  end if;
  update inventory.material_distributions
    set returned_quantity=returned_quantity+new.quantity,
        status=case when returned_quantity+new.quantity=quantity then 'returned' else 'partially_returned' end
    where school_id=new.school_id and id=new.distribution_id;
  insert into inventory.stock_movements(school_id,item_id,movement_type,quantity,reference,movement_date,source_type,source_id,notes)
  values(new.school_id,v_distribution.item_id,'in',new.quantity,v_distribution.distribution_no,new.returned_on,
    'material_return',new.id,coalesce(new.notes,'Good condition return'));
  new.received_by := auth.uid();
  return new;
end;
$$;
revoke all on function inventory.post_material_return() from public,anon,authenticated;
drop trigger if exists material_return_post_stock on inventory.material_returns;
create trigger material_return_post_stock before insert on inventory.material_returns
for each row execute function inventory.post_material_return();

do $$
declare t text;
begin
  foreach t in array array['material_requests','material_distributions','material_returns'] loop
    execute format('alter table inventory.%I enable row level security',t);
    execute format('revoke all on inventory.%I from anon,authenticated',t);
    execute format('grant select,insert,update on inventory.%I to authenticated',t);
    execute format('drop policy if exists %I on inventory.%I',t || '_select',t);
    execute format('create policy %I on inventory.%I for select to authenticated using (private.has_school_table_permission(school_id,''material-distribution'',''%s'',''view''))',t || '_select',t,
      case t when 'material_requests' then 'requests' else 'distribution' end);
    execute format('drop policy if exists %I on inventory.%I',t || '_insert',t);
    execute format('create policy %I on inventory.%I for insert to authenticated with check (private.has_school_table_permission(school_id,''material-distribution'',''%s'',''create''))',t || '_insert',t,
      case t when 'material_requests' then 'requests' else 'distribution' end);
    execute format('drop policy if exists %I on inventory.%I',t || '_update',t);
    execute format('create policy %I on inventory.%I for update to authenticated using (private.has_school_table_permission(school_id,''material-distribution'',''%s'',''update'')) with check (private.has_school_table_permission(school_id,''material-distribution'',''%s'',''update''))',t || '_update',t,
      case t when 'material_requests' then 'requests' else 'distribution' end,
      case t when 'material_requests' then 'requests' else 'distribution' end);
  end loop;
end $$;
revoke delete on inventory.material_distributions, inventory.material_returns from authenticated;
grant select,insert,update on inventory.material_requests,inventory.material_distributions,inventory.material_returns to authenticated;
