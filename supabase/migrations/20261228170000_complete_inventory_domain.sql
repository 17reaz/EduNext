-- Complete Inventory domain: catalogue, purchasing, immutable stock ledger, assets and depreciation.
-- Existing inventory.items and stock_movements are extended in place; no existing rows are removed.

alter table inventory.items
  add column if not exists description text,
  add column if not exists barcode text,
  add column if not exists is_active boolean not null default true,
  add column if not exists average_cost numeric(14,2) not null default 0 check (average_cost >= 0),
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists inventory_items_school_name_unique
  on inventory.items (school_id, lower(btrim(name)));
create unique index if not exists inventory_items_school_barcode_unique
  on inventory.items (school_id, lower(btrim(barcode))) where barcode is not null and btrim(barcode) <> '';
create index if not exists inventory_items_school_category_idx
  on inventory.items (school_id, category, is_active);

alter table inventory.stock_movements
  add column if not exists notes text,
  add column if not exists created_by uuid references auth.users(id) on delete set null default auth.uid(),
  add column if not exists source_type text,
  add column if not exists source_id uuid;

alter table inventory.stock_movements drop constraint if exists stock_movements_quantity_check;
alter table inventory.stock_movements add constraint stock_movements_quantity_check
  check (quantity <> 0);
create index if not exists inventory_stock_movements_item_date_idx
  on inventory.stock_movements (school_id, item_id, movement_date desc, created_at desc);

create table if not exists inventory.suppliers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  supplier_code text not null,
  name text not null check (char_length(btrim(name)) between 2 and 160),
  contact_person text,
  phone text,
  email text,
  address text,
  tax_reference text,
  notes text,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id,id),
  unique (school_id,supplier_code)
);
create unique index if not exists inventory_suppliers_school_name_unique on inventory.suppliers(school_id,lower(btrim(name)));

create table if not exists inventory.purchases (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  purchase_no text not null,
  supplier_id uuid not null,
  purchase_date date not null default current_date,
  expected_date date,
  status text not null default 'draft' check (status in ('draft','ordered','received','cancelled')),
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  notes text,
  received_at timestamptz,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id,id),
  unique (school_id,purchase_no),
  foreign key (school_id,supplier_id) references inventory.suppliers(school_id,id),
  check (expected_date is null or expected_date >= purchase_date)
);

create table if not exists inventory.purchase_lines (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  purchase_id uuid not null,
  item_id uuid not null,
  quantity numeric(14,3) not null check (quantity > 0),
  unit_cost numeric(14,2) not null default 0 check (unit_cost >= 0),
  line_total numeric(16,2) generated always as (round(quantity * unit_cost,2)) stored,
  created_at timestamptz not null default now(),
  foreign key (school_id,purchase_id) references inventory.purchases(school_id,id) on delete cascade,
  foreign key (school_id,item_id) references inventory.items(school_id,id),
  unique (school_id,purchase_id,item_id)
);

create table if not exists inventory.fixed_assets (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  asset_code text not null,
  name text not null check (char_length(btrim(name)) between 2 and 180),
  category text,
  serial_number text,
  purchase_date date not null,
  purchase_cost numeric(14,2) not null check (purchase_cost > 0),
  salvage_value numeric(14,2) not null default 0 check (salvage_value >= 0),
  useful_life_months integer not null check (useful_life_months > 0),
  depreciation_method text not null default 'straight_line' check (depreciation_method in ('straight_line','reducing_balance','none')),
  accumulated_depreciation numeric(14,2) not null default 0 check (accumulated_depreciation >= 0),
  status text not null default 'active' check (status in ('active','disposed','written_off')),
  location text,
  notes text,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id,id),
  unique (school_id,asset_code),
  check (salvage_value <= purchase_cost),
  check (accumulated_depreciation <= purchase_cost - salvage_value)
);

create unique index if not exists inventory_fixed_assets_school_name_unique on inventory.fixed_assets(school_id,lower(btrim(name)));

create table if not exists inventory.depreciation_entries (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  asset_id uuid not null,
  period_start date not null,
  period_end date not null,
  method text not null check (method in ('straight_line','reducing_balance')),
  opening_value numeric(14,2) not null check (opening_value >= 0),
  depreciation_amount numeric(14,2) not null check (depreciation_amount > 0),
  closing_value numeric(14,2) not null check (closing_value >= 0),
  status text not null default 'calculated' check (status in ('calculated','posted','reversed')),
  posted_at timestamptz,
  posted_by uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (school_id,id),
  foreign key (school_id,asset_id) references inventory.fixed_assets(school_id,id),
  unique (school_id,asset_id,period_start,period_end),
  check (period_end >= period_start),
  check (closing_value = opening_value - depreciation_amount)
);

-- School-scoped updated timestamps.
create or replace function inventory.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin new.updated_at := now(); return new; end;
$$;
revoke all on function inventory.touch_updated_at() from public, anon, authenticated;
drop trigger if exists inventory_items_touch on inventory.items;
create trigger inventory_items_touch before update on inventory.items for each row execute function inventory.touch_updated_at();
drop trigger if exists inventory_suppliers_touch on inventory.suppliers;
create trigger inventory_suppliers_touch before update on inventory.suppliers for each row execute function inventory.touch_updated_at();
drop trigger if exists inventory_purchases_touch on inventory.purchases;
create trigger inventory_purchases_touch before update on inventory.purchases for each row execute function inventory.touch_updated_at();
drop trigger if exists inventory_assets_touch on inventory.fixed_assets;
create trigger inventory_assets_touch before update on inventory.fixed_assets for each row execute function inventory.touch_updated_at();

-- Stock movements are append-only. An adjustment is a signed quantity (+/-).
create or replace function inventory.guard_stock_movement()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare v_balance numeric;
begin
  if tg_op <> 'INSERT' then
    raise exception 'Stock movements are immutable; create a reversing movement instead' using errcode='55000';
  end if;
  if auth.uid() is null then raise exception 'Authenticated actor required' using errcode='42501'; end if;
  if new.movement_type not in ('in','out','adjustment') then raise exception 'Invalid movement type' using errcode='22023'; end if;
  if new.movement_type in ('in','out') and new.quantity <= 0 then raise exception 'Quantity must be positive' using errcode='22023'; end if;
  if new.movement_type = 'adjustment' and new.quantity = 0 then raise exception 'Adjustment cannot be zero' using errcode='22023'; end if;

  perform 1 from inventory.items i where i.school_id=new.school_id and i.id=new.item_id and i.is_active for update;
  if not found then raise exception 'Active item not found in this school' using errcode='23503'; end if;

  select coalesce(sum(case movement_type when 'in' then quantity when 'out' then -quantity else quantity end),0)
    into v_balance from inventory.stock_movements
    where school_id=new.school_id and item_id=new.item_id;

  if new.movement_type='out' and new.quantity > v_balance then
    raise exception 'Insufficient stock. Available: %', v_balance using errcode='23514';
  end if;
  if new.movement_type='adjustment' and v_balance + new.quantity < 0 then
    raise exception 'Adjustment cannot reduce stock below zero. Available: %', v_balance using errcode='23514';
  end if;
  new.created_by := auth.uid();
  return new;
end;
$$;
revoke all on function inventory.guard_stock_movement() from public, anon, authenticated;
drop trigger if exists inventory_stock_movement_guard on inventory.stock_movements;
create trigger inventory_stock_movement_guard before insert or update or delete on inventory.stock_movements
for each row execute function inventory.guard_stock_movement();

-- Existing stock movement UPDATE/DELETE policies are removed: ledger corrections are compensating entries.
drop policy if exists permission_update on inventory.stock_movements;
drop policy if exists permission_delete on inventory.stock_movements;
revoke update, delete on inventory.stock_movements from authenticated;
grant select, insert on inventory.stock_movements to authenticated;

-- New domain tables use the existing permission resolver, preserving school tenancy.
do $$
declare t text;
begin
  foreach t in array array['suppliers','purchases','purchase_lines','fixed_assets','depreciation_entries'] loop
    execute format('alter table inventory.%I enable row level security',t);
    execute format('revoke all on inventory.%I from anon, authenticated',t);
    execute format('grant select, insert, update, delete on inventory.%I to authenticated',t);
    execute format('drop policy if exists inventory_%I_select on inventory.%I',t,t);
    execute format('create policy inventory_%I_select on inventory.%I for select to authenticated using (private.has_school_table_permission(school_id,''inventory'',''%I'',''view''))',t,t,t);
    execute format('drop policy if exists inventory_%I_insert on inventory.%I',t,t);
    execute format('create policy inventory_%I_insert on inventory.%I for insert to authenticated with check (private.has_school_table_permission(school_id,''inventory'',''%I'',''create''))',t,t,t);
    execute format('drop policy if exists inventory_%I_update on inventory.%I',t,t);
    execute format('create policy inventory_%I_update on inventory.%I for update to authenticated using (private.has_school_table_permission(school_id,''inventory'',''%I'',''update'')) with check (private.has_school_table_permission(school_id,''inventory'',''%I'',''update''))',t,t,t,t);
    execute format('drop policy if exists inventory_%I_delete on inventory.%I',t,t);
    execute format('create policy inventory_%I_delete on inventory.%I for delete to authenticated using (private.has_school_table_permission(school_id,''inventory'',''%I'',''delete''))',t,t,t);
  end loop;
end $$;


-- Prevent edits to received purchase lines and manual receipt-state changes.
create or replace function inventory.guard_purchase_line()
returns trigger language plpgsql security invoker set search_path = ''
as $inventory_fn$
declare v_purchase inventory.purchases%rowtype; v_school uuid; v_purchase_id uuid;
begin
  v_school := coalesce(new.school_id,old.school_id);
  v_purchase_id := coalesce(new.purchase_id,old.purchase_id);
  select * into v_purchase from inventory.purchases where school_id=v_school and id=v_purchase_id for update;
  if not found then raise exception 'Purchase not found' using errcode='P0002'; end if;
  if v_purchase.status not in ('draft','ordered') then raise exception 'Received or cancelled purchase lines cannot be changed' using errcode='23514'; end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$inventory_fn$;
revoke all on function inventory.guard_purchase_line() from public,anon,authenticated;
drop trigger if exists inventory_purchase_line_guard on inventory.purchase_lines;
create trigger inventory_purchase_line_guard before insert or update or delete on inventory.purchase_lines
for each row execute function inventory.guard_purchase_line();

create or replace function inventory.guard_purchase_status()
returns trigger language plpgsql security invoker set search_path = ''
as $inventory_fn$
begin
  if new.status='received' and old.status is distinct from 'received'
     and (new.received_at is null or not exists(
       select 1 from inventory.stock_movements m where m.school_id=new.school_id
       and m.source_type='purchase' and m.source_id=new.id
     )) then
    raise exception 'Use the Receive action to post stock into inventory' using errcode='23514';
  end if;
  if old.status='received' and new.status<>'received' then
    raise exception 'A received purchase cannot be reopened or cancelled' using errcode='23514';
  end if;
  return new;
end;
$inventory_fn$;
revoke all on function inventory.guard_purchase_status() from public,anon,authenticated;
drop trigger if exists inventory_purchase_status_guard on inventory.purchases;
create trigger inventory_purchase_status_guard before update on inventory.purchases
for each row execute function inventory.guard_purchase_status();

create or replace function inventory.create_purchase(
  p_school_id uuid,p_purchase_no text,p_supplier_id uuid,p_purchase_date date,
  p_expected_date date,p_notes text,p_lines jsonb
) returns uuid language plpgsql security invoker set search_path = ''
as $inventory_fn$
declare v_id uuid; v_line jsonb; v_item uuid; v_qty numeric; v_cost numeric;
begin
  if auth.uid() is null
     or not private.has_school_table_permission(p_school_id,'inventory','purchases','create')
     or not private.has_school_table_permission(p_school_id,'inventory','purchase_lines','create') then
    raise exception 'You do not have permission to create purchases' using errcode='42501';
  end if;
  if jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)=0 then
    raise exception 'At least one purchase line is required' using errcode='22023';
  end if;
  if exists(select 1 from jsonb_array_elements(p_lines) as e(value) group by value->>'item_id' having count(*)>1) then
    raise exception 'An item can appear only once in a purchase' using errcode='23505';
  end if;
  insert into inventory.purchases(school_id,purchase_no,supplier_id,purchase_date,expected_date,notes)
  values(p_school_id,btrim(p_purchase_no),p_supplier_id,p_purchase_date,p_expected_date,nullif(btrim(coalesce(p_notes,'')),''))
  returning id into v_id;
  for v_line in select value from jsonb_array_elements(p_lines) loop
    v_item := (v_line->>'item_id')::uuid;
    v_qty := (v_line->>'quantity')::numeric;
    v_cost := (v_line->>'unit_cost')::numeric;
    if v_qty<=0 or v_cost<0 then raise exception 'Invalid purchase quantity or unit cost' using errcode='22023'; end if;
    insert into inventory.purchase_lines(school_id,purchase_id,item_id,quantity,unit_cost)
    values(p_school_id,v_id,v_item,v_qty,v_cost);
  end loop;
  return v_id;
end;
$inventory_fn$;
revoke all on function inventory.create_purchase(uuid,text,uuid,date,date,text,jsonb) from public,anon;
grant execute on function inventory.create_purchase(uuid,text,uuid,date,date,text,jsonb) to authenticated;

-- Purchases may only be edited before receiving; totals are always calculated from lines.
create or replace function inventory.refresh_purchase_total()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare v_purchase_id uuid; v_school_id uuid;
begin
  v_purchase_id := coalesce(new.purchase_id,old.purchase_id);
  v_school_id := coalesce(new.school_id,old.school_id);
  update inventory.purchases p set subtotal = coalesce((
    select sum(l.line_total) from inventory.purchase_lines l
    where l.school_id=v_school_id and l.purchase_id=v_purchase_id
  ),0)
  where p.school_id=v_school_id and p.id=v_purchase_id and p.status in ('draft','ordered');
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function inventory.refresh_purchase_total() from public, anon, authenticated;
drop trigger if exists inventory_purchase_lines_total on inventory.purchase_lines;
create trigger inventory_purchase_lines_total after insert or update or delete on inventory.purchase_lines
for each row execute function inventory.refresh_purchase_total();

create or replace function inventory.receive_purchase(p_school_id uuid,p_purchase_id uuid)
returns void language plpgsql security definer set search_path = ''
as $inventory_fn$
declare v_purchase inventory.purchases%rowtype; v_line record; v_balance numeric; v_old_cost numeric;
begin
  if auth.uid() is null
     or not private.has_school_table_permission(p_school_id,'inventory','purchases','update')
     or not private.has_school_table_permission(p_school_id,'inventory','stock_movements','create') then
    raise exception 'You do not have permission to receive purchases' using errcode='42501';
  end if;
  select * into v_purchase from inventory.purchases
    where school_id=p_school_id and id=p_purchase_id for update;
  if not found then raise exception 'Purchase not found' using errcode='P0002'; end if;
  if v_purchase.status not in ('draft','ordered') then raise exception 'Only draft or ordered purchases can be received' using errcode='23514'; end if;
  if not exists(select 1 from inventory.purchase_lines where school_id=p_school_id and purchase_id=p_purchase_id) then
    raise exception 'Add at least one item before receiving this purchase' using errcode='23514';
  end if;
  for v_line in select * from inventory.purchase_lines where school_id=p_school_id and purchase_id=p_purchase_id order by item_id loop
    select coalesce(sum(case movement_type when 'in' then quantity when 'out' then -quantity else quantity end),0)
      into v_balance from inventory.stock_movements where school_id=p_school_id and item_id=v_line.item_id;
    select average_cost into v_old_cost from inventory.items where school_id=p_school_id and id=v_line.item_id for update;
    update inventory.items set average_cost=case when v_balance+v_line.quantity > 0
      then round(((v_balance*coalesce(v_old_cost,0))+(v_line.quantity*v_line.unit_cost))/(v_balance+v_line.quantity),2)
      else v_line.unit_cost end
      where school_id=p_school_id and id=v_line.item_id;
    insert into inventory.stock_movements(school_id,item_id,movement_type,quantity,reference,movement_date,source_type,source_id,notes)
    values(p_school_id,v_line.item_id,'in',v_line.quantity,v_purchase.purchase_no,v_purchase.purchase_date,'purchase',p_purchase_id,'Goods received');
  end loop;
  update inventory.purchases set status='received',received_at=now() where school_id=p_school_id and id=p_purchase_id;
end;
$inventory_fn$;
revoke all on function inventory.receive_purchase(uuid,uuid) from public, anon;
grant execute on function inventory.receive_purchase(uuid,uuid) to authenticated;

create or replace function inventory.post_depreciation(p_school_id uuid,p_entry_id uuid)
returns void language plpgsql security definer set search_path = ''
as $inventory_fn$
declare v_entry inventory.depreciation_entries%rowtype; v_asset inventory.fixed_assets%rowtype;
begin
  if auth.uid() is null
     or not private.has_school_table_permission(p_school_id,'inventory','depreciation_entries','update') then
    raise exception 'You do not have permission to post depreciation' using errcode='42501';
  end if;
  select * into v_entry from inventory.depreciation_entries where school_id=p_school_id and id=p_entry_id for update;
  if not found then raise exception 'Depreciation entry not found' using errcode='P0002'; end if;
  if v_entry.status <> 'calculated' then raise exception 'Only calculated entries can be posted' using errcode='23514'; end if;
  select * into v_asset from inventory.fixed_assets where school_id=p_school_id and id=v_entry.asset_id for update;
  if not found or v_asset.status <> 'active' then raise exception 'Active asset not found' using errcode='23514'; end if;
  if round(v_asset.purchase_cost-v_asset.salvage_value-v_asset.accumulated_depreciation,2) < v_entry.depreciation_amount then
    raise exception 'Depreciation exceeds the remaining depreciable amount' using errcode='23514';
  end if;
  update inventory.fixed_assets set accumulated_depreciation=accumulated_depreciation+v_entry.depreciation_amount
    where school_id=p_school_id and id=v_asset.id;
  update inventory.depreciation_entries set status='posted',posted_at=now(),posted_by=auth.uid()
    where school_id=p_school_id and id=p_entry_id;
end;
$inventory_fn$;
revoke all on function inventory.post_depreciation(uuid,uuid) from public, anon;
grant execute on function inventory.post_depreciation(uuid,uuid) to authenticated;
revoke update, delete on inventory.depreciation_entries from authenticated;
revoke update on inventory.fixed_assets from authenticated;
grant update (asset_code,name,category,serial_number,purchase_date,purchase_cost,salvage_value,useful_life_months,depreciation_method,status,location,notes,updated_at)
  on inventory.fixed_assets to authenticated;

create or replace function inventory.guard_depreciation_entry()
returns trigger language plpgsql security invoker set search_path = ''
as $inventory_fn$
begin
  if tg_op='INSERT' and (new.status<>'calculated' or new.posted_at is not null or new.posted_by is not null) then
    raise exception 'Depreciation entries must be created in calculated status' using errcode='23514';
  end if;
  if tg_op<>'INSERT' then raise exception 'Depreciation entries are immutable; posting is handled by the approved workflow' using errcode='55000'; end if;
  return new;
end;
$inventory_fn$;
revoke all on function inventory.guard_depreciation_entry() from public,anon,authenticated;
drop trigger if exists inventory_depreciation_entry_guard on inventory.depreciation_entries;
create trigger inventory_depreciation_entry_guard before insert on inventory.depreciation_entries
for each row execute function inventory.guard_depreciation_entry();

-- Create granular permissions and copy existing item-view role assignments (no hardcoded role names).
with pages(table_name) as (values
 ('suppliers'),('purchases'),('purchase_lines'),('fixed_assets'),('depreciation_entries'),('reports')
), actions(action_key) as (values ('view'),('create'),('update'),('delete'))
insert into identity.permissions(permission_key,description)
select 'inventory.'||table_name||'.'||action_key, initcap(action_key)||' inventory '||replace(table_name,'_',' ')
from pages cross join actions
on conflict(permission_key) do update set description=excluded.description;

insert into identity.role_permissions(role_id,permission_id)
select distinct source.role_id,target.id
from identity.role_permissions source
join identity.permissions source_permission on source_permission.id=source.permission_id and source_permission.permission_key='inventory.items.view'
join identity.permissions target on target.permission_key in (
 'inventory.suppliers.view','inventory.suppliers.create','inventory.suppliers.update','inventory.suppliers.delete',
 'inventory.purchases.view','inventory.purchases.create','inventory.purchases.update','inventory.purchases.delete',
 'inventory.purchase_lines.view','inventory.purchase_lines.create','inventory.purchase_lines.update','inventory.purchase_lines.delete',
 'inventory.fixed_assets.view','inventory.fixed_assets.create','inventory.fixed_assets.update','inventory.fixed_assets.delete',
 'inventory.depreciation_entries.view','inventory.depreciation_entries.create','inventory.depreciation_entries.update','inventory.depreciation_entries.delete',
 'inventory.reports.view'
)
on conflict do nothing;

insert into identity.permissions(permission_key,description)
values ('inventory.settings.update','Update inventory settings')
on conflict(permission_key) do update set description=excluded.description;
insert into identity.role_permissions(role_id,permission_id)
select rp.role_id,p.id from identity.role_permissions rp
join identity.permissions source on source.id=rp.permission_id and source.permission_key='inventory.items.view'
join identity.permissions p on p.permission_key='inventory.settings.update'
on conflict do nothing;
