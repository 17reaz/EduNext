-- Issue #142: serialize stock movement writes and reject negative on-hand balances.
create index if not exists stock_movements_school_item_idx
  on inventory.stock_movements (school_id, item_id);

create or replace function private.validate_inventory_stock_balance()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_school_id uuid;
  v_item_id uuid;
  v_balance numeric(14,2);
  v_delta numeric(14,2);
  v_exclude_id uuid;
begin
  if tg_op = 'DELETE' then
    v_exclude_id := old.id;
    v_school_id := old.school_id;
    v_item_id := old.item_id;
  else
    v_school_id := new.school_id;
    v_item_id := new.item_id;
  end if;

  if tg_op = 'UPDATE' then
    v_exclude_id := old.id;
  end if;

  if tg_op = 'UPDATE' and (
    new.school_id is distinct from old.school_id
    or new.item_id is distinct from old.item_id
  ) then
    raise exception 'Stock movements cannot be moved between schools or items' using errcode = '22023';
  end if;

  perform 1 from inventory.items i
  where i.school_id = v_school_id and i.id = v_item_id
  for update;
  if not found then raise exception 'Inventory item not found in this school' using errcode = '23503'; end if;

  select coalesce(sum(
    case m.movement_type
      when 'in' then m.quantity
      when 'out' then -m.quantity
      when 'adjustment' then m.quantity
      else 0
    end
  ), 0)
  into v_balance
  from inventory.stock_movements m
  where m.school_id = v_school_id and m.item_id = v_item_id
    and (v_exclude_id is null or m.id is distinct from v_exclude_id);

  if tg_op = 'DELETE' then
    if v_balance < 0 then
      raise exception 'Deleting this stock movement would create a negative balance' using errcode = '23514';
    end if;
    return old;
  end if;

  if new.quantity is null or new.quantity <= 0 then
    raise exception 'Stock movement quantity must be greater than zero' using errcode = '22023';
  end if;
  if new.movement_type not in ('in', 'out', 'adjustment') then
    raise exception 'Unsupported stock movement type' using errcode = '22023';
  end if;

  v_delta := case new.movement_type
    when 'in' then new.quantity
    when 'out' then -new.quantity
    when 'adjustment' then new.quantity
  end;
  if v_balance + v_delta < 0 then
    raise exception 'Insufficient stock. Available: %; requested: %', v_balance, new.quantity
      using errcode = '23514';
  end if;
  return new;
end
$function$;

drop trigger if exists stock_movements_validate_balance on inventory.stock_movements;
create trigger stock_movements_validate_balance
before insert or update or delete on inventory.stock_movements
for each row execute function private.validate_inventory_stock_balance();

revoke all on function private.validate_inventory_stock_balance() from public, anon, authenticated;
