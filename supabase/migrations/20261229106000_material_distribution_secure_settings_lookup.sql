-- Read distribution settings without making trigger behavior depend on settings-page SELECT access.
create or replace function private.get_material_distribution_setting(p_school_id uuid,p_setting_key text)
returns text language plpgsql stable security definer set search_path=''
as $$
begin
 if p_setting_key not in ('issue_approval','return_tracking') then return null; end if;
 if not (
   private.has_school_table_permission(p_school_id,'material-distribution','distribution','create')
   or private.has_school_table_permission(p_school_id,'material-distribution','distribution','update')
   or private.has_school_permission(p_school_id,'material-distribution.settings.view')
 ) then return null; end if;
 return (select s.settings->>p_setting_key from operations.module_workspace_settings s
   where s.school_id=p_school_id and s.module_key='material-distribution' and s.page_key='settings' limit 1);
end;
$$;
revoke all on function private.get_material_distribution_setting(uuid,text) from public,anon,authenticated;
grant execute on function private.get_material_distribution_setting(uuid,text) to authenticated;

create or replace function inventory.post_material_distribution()
returns trigger language plpgsql security invoker set search_path=''
as $$
declare v_request inventory.material_requests%rowtype; v_already_issued numeric:=0; v_issue_approval text:='not-required';
begin
 if auth.uid() is null then raise exception 'Authenticated actor required' using errcode='42501'; end if;
 if not private.has_school_table_permission(new.school_id,'material-distribution','distribution','create')
  or not private.has_school_table_permission(new.school_id,'inventory','stock_movements','create') then
  raise exception 'You do not have permission to issue materials' using errcode='42501';
 end if;
 v_issue_approval:=coalesce(private.get_material_distribution_setting(new.school_id,'issue_approval'),'not-required');
 if v_issue_approval='required' and new.request_id is null then raise exception 'A manager-approved student request is required before issuing materials' using errcode='23514'; end if;
 perform 1 from inventory.items i where i.school_id=new.school_id and i.id=new.item_id and i.is_active for update;
 if not found then raise exception 'Active inventory item not found' using errcode='23503'; end if;
 if new.request_id is not null then
  select * into v_request from inventory.material_requests where school_id=new.school_id and id=new.request_id for update;
  if not found or v_request.status<>'approved' or v_request.student_id<>new.student_id or v_request.item_id<>new.item_id then raise exception 'Distribution must match an approved request' using errcode='23514'; end if;
  select coalesce(sum(quantity),0) into v_already_issued from inventory.material_distributions where school_id=new.school_id and request_id=new.request_id;
  if v_already_issued+new.quantity>v_request.quantity then raise exception 'Issued quantity exceeds the approved request balance' using errcode='23514'; end if;
  if v_already_issued+new.quantity=v_request.quantity then update inventory.material_requests set status='fulfilled',updated_at=now() where school_id=new.school_id and id=new.request_id; end if;
 end if;
 insert into inventory.stock_movements(school_id,item_id,movement_type,quantity,reference,movement_date,source_type,source_id,notes)
 values(new.school_id,new.item_id,'out',new.quantity,new.distribution_no,new.issued_on,'material_distribution',new.id,'Issued to student '||new.student_id::text);
 new.issued_by:=auth.uid(); return new;
end;
$$;

create or replace function inventory.post_material_return()
returns trigger language plpgsql security invoker set search_path=''
as $$
declare v_distribution inventory.material_distributions%rowtype; v_return_tracking text:='enabled';
begin
 if auth.uid() is null then raise exception 'Authenticated actor required' using errcode='42501'; end if;
 if not private.has_school_table_permission(new.school_id,'material-distribution','distribution','update')
  or not private.has_school_table_permission(new.school_id,'inventory','stock_movements','create') then raise exception 'You do not have permission to receive returned materials' using errcode='42501'; end if;
 v_return_tracking:=coalesce(private.get_material_distribution_setting(new.school_id,'return_tracking'),'enabled');
 if v_return_tracking='disabled' then raise exception 'Material return tracking is disabled by school settings' using errcode='23514'; end if;
 select * into v_distribution from inventory.material_distributions where school_id=new.school_id and id=new.distribution_id for update;
 if not found then raise exception 'Distribution not found' using errcode='P0002'; end if;
 if v_distribution.returned_quantity+new.quantity>v_distribution.quantity then raise exception 'Return quantity exceeds the outstanding issued quantity' using errcode='23514'; end if;
 update inventory.material_distributions set returned_quantity=returned_quantity+new.quantity,status=case when returned_quantity+new.quantity=quantity then 'returned' else 'partially_returned' end where school_id=new.school_id and id=new.distribution_id;
 if new.condition='good' then
  insert into inventory.stock_movements(school_id,item_id,movement_type,quantity,reference,movement_date,source_type,source_id,notes)
  values(new.school_id,v_distribution.item_id,'in',new.quantity,v_distribution.distribution_no,new.returned_on,'material_return',new.id,coalesce(new.notes,'Good condition return'));
 end if;
 new.received_by:=auth.uid(); return new;
end;
$$;
