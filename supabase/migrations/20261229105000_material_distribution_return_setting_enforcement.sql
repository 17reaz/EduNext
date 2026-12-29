-- Enforce school return tracking settings at the stock-return boundary.
create or replace function inventory.post_material_return()
returns trigger language plpgsql security invoker set search_path=''
as $$
declare
 v_distribution inventory.material_distributions%rowtype;
 v_return_tracking text := 'enabled';
begin
 if auth.uid() is null then raise exception 'Authenticated actor required' using errcode='42501'; end if;
 if not private.has_school_table_permission(new.school_id,'material-distribution','distribution','update')
  or not private.has_school_table_permission(new.school_id,'inventory','stock_movements','create') then
  raise exception 'You do not have permission to receive returned materials' using errcode='42501';
 end if;
 select coalesce(max(settings->>'return_tracking'),'enabled') into v_return_tracking
  from operations.module_workspace_settings where school_id=new.school_id and module_key='material-distribution' and page_key='settings';
 if v_return_tracking='disabled' then raise exception 'Material return tracking is disabled by school settings' using errcode='23514'; end if;
 select * into v_distribution from inventory.material_distributions where school_id=new.school_id and id=new.distribution_id for update;
 if not found then raise exception 'Distribution not found' using errcode='P0002'; end if;
 if v_distribution.returned_quantity+new.quantity>v_distribution.quantity then
  raise exception 'Return quantity exceeds the outstanding issued quantity' using errcode='23514';
 end if;
 update inventory.material_distributions set returned_quantity=returned_quantity+new.quantity,
  status=case when returned_quantity+new.quantity=quantity then 'returned' else 'partially_returned' end
  where school_id=new.school_id and id=new.distribution_id;
 if new.condition='good' then
  insert into inventory.stock_movements(school_id,item_id,movement_type,quantity,reference,movement_date,source_type,source_id,notes)
  values(new.school_id,v_distribution.item_id,'in',new.quantity,v_distribution.distribution_no,new.returned_on,'material_return',new.id,coalesce(new.notes,'Good condition return'));
 end if;
 new.received_by:=auth.uid(); return new;
end;
$$;
