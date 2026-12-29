-- Enforce the per-school issue approval setting at the stock-posting boundary.
create or replace function inventory.post_material_distribution()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare
  v_request inventory.material_requests%rowtype;
  v_already_issued numeric := 0;
  v_issue_approval text := 'not-required';
begin
  if auth.uid() is null then raise exception 'Authenticated actor required' using errcode='42501'; end if;
  if not private.has_school_table_permission(new.school_id,'material-distribution','distribution','create')
    or not private.has_school_table_permission(new.school_id,'inventory','stock_movements','create') then
    raise exception 'You do not have permission to issue materials' using errcode='42501';
  end if;
  select coalesce(max(settings->>'issue_approval'),'not-required') into v_issue_approval
    from operations.module_workspace_settings
    where school_id=new.school_id and module_key='material-distribution' and page_key='settings';
  if v_issue_approval='required' and new.request_id is null then
    raise exception 'A manager-approved student request is required before issuing materials' using errcode='23514';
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
