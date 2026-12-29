-- Harden material request approval and support partial fulfillment without closing the request early.
create or replace function inventory.guard_material_request()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status not in ('draft','submitted') then
      raise exception 'New requests must start as draft or submitted' using errcode='23514';
    end if;
    new.created_by := auth.uid();
  elsif tg_op = 'UPDATE' then
    if old.school_id is distinct from new.school_id or old.request_no is distinct from new.request_no
      or old.student_id is distinct from new.student_id or old.item_id is distinct from new.item_id
      or old.quantity is distinct from new.quantity then
      raise exception 'Request identity and quantity cannot be changed after creation' using errcode='23514';
    end if;
    if old.status in ('fulfilled','rejected','cancelled') and new.status is distinct from old.status then
      raise exception 'Closed requests cannot be reopened' using errcode='23514';
    end if;
    if new.status in ('approved','rejected') and old.status not in ('submitted','draft') then
      raise exception 'Only submitted requests can be decided' using errcode='23514';
    end if;
    if new.status in ('approved','rejected') then new.decided_by := auth.uid(); new.decided_at := now(); end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists material_request_guard on inventory.material_requests;
create trigger material_request_guard before insert or update on inventory.material_requests
for each row execute function inventory.guard_material_request();

create or replace function inventory.post_material_distribution()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare
  v_request inventory.material_requests%rowtype;
  v_already_issued numeric := 0;
begin
  if auth.uid() is null then raise exception 'Authenticated actor required' using errcode='42501'; end if;
  if not private.has_school_table_permission(new.school_id,'material-distribution','distribution','create')
    or not private.has_school_table_permission(new.school_id,'inventory','stock_movements','create') then
    raise exception 'You do not have permission to issue materials' using errcode='42501';
  end if;
  perform 1 from inventory.items i where i.school_id=new.school_id and i.id=new.item_id and i.is_active for update;
  if not found then raise exception 'Active inventory item not found' using errcode='23503'; end if;
  if new.request_id is not null then
    select * into v_request from inventory.material_requests where school_id=new.school_id and id=new.request_id for update;
    if not found or v_request.status <> 'approved' or v_request.student_id <> new.student_id
      or v_request.item_id <> new.item_id then
      raise exception 'Distribution must match an approved request' using errcode='23514';
    end if;
    select coalesce(sum(quantity),0) into v_already_issued
      from inventory.material_distributions where school_id=new.school_id and request_id=new.request_id;
    if v_already_issued + new.quantity > v_request.quantity then
      raise exception 'Issued quantity exceeds the approved request balance' using errcode='23514';
    end if;
    if v_already_issued + new.quantity = v_request.quantity then
      update inventory.material_requests set status='fulfilled',updated_at=now()
        where school_id=new.school_id and id=new.request_id;
    end if;
  end if;
  insert into inventory.stock_movements(school_id,item_id,movement_type,quantity,reference,movement_date,source_type,source_id,notes)
  values(new.school_id,new.item_id,'out',new.quantity,new.distribution_no,new.issued_on,'material_distribution',new.id,'Issued to student ' || new.student_id::text);
  new.issued_by := auth.uid();
  return new;
end;
$$;