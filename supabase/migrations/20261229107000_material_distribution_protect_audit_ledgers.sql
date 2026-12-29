-- Prevent client-side forgery of approval history and disposition reports.
create or replace function inventory.log_material_request_decision()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if old.status is distinct from new.status and new.status in ('approved','rejected') then
  insert into inventory.material_request_approval_history(school_id,request_id,from_status,to_status,decision_note,actor_id,decided_at)
  values(new.school_id,new.id,old.status,new.status,new.decision_note,auth.uid(),coalesce(new.decided_at,now()));
 end if;
 return new;
end;
$$;
revoke all on function inventory.log_material_request_decision() from public,anon,authenticated;

create or replace function inventory.create_material_disposition()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.condition in ('damaged','lost') then
  insert into inventory.material_dispositions(school_id,return_id,distribution_id,quantity,condition,reported_by)
  values(new.school_id,new.id,new.distribution_id,new.quantity,new.condition,auth.uid());
 end if;
 return new;
end;
$$;
revoke all on function inventory.create_material_disposition() from public,anon,authenticated;

revoke insert on inventory.material_request_approval_history,inventory.material_dispositions from authenticated;
drop policy if exists material_request_approval_history_insert on inventory.material_request_approval_history;
drop policy if exists material_dispositions_insert on inventory.material_dispositions;
