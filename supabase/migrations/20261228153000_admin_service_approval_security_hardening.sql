-- Harden Admin Service approval transitions and immutable event records.
begin;

revoke insert on admin_service.approval_events from authenticated;
grant select on admin_service.approval_events to authenticated;
revoke insert,update on admin_service.sla_alerts from authenticated;
grant select,update (acknowledged_at) on admin_service.sla_alerts to authenticated;

create or replace function admin_service.guard_approval_transition()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if old.approval_status is distinct from new.approval_status
    or old.approved_by is distinct from new.approved_by
    or old.approved_at is distinct from new.approved_at
    or old.approval_note is distinct from new.approval_note then
    if current_setting('admin_service.approval_decision',true) is distinct from 'on' then
      raise exception 'Approval fields can only be changed through the approval workflow';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists admin_service_approval_transition_guard on admin_service.requests;
create trigger admin_service_approval_transition_guard
before update of approval_status,approved_by,approved_at,approval_note on admin_service.requests
for each row execute function admin_service.guard_approval_transition();
revoke execute on function admin_service.guard_approval_transition() from public,anon,authenticated;

create or replace function admin_service.decide_request_approval(
  p_school_id uuid,p_request_id uuid,p_decision text,p_note text default null
) returns void language plpgsql security definer set search_path=''
as $$
declare v_request admin_service.requests%rowtype; v_actor uuid:=auth.uid();
begin
  if v_actor is null then raise exception 'Authentication required'; end if;
  if p_decision not in ('approved','rejected') then raise exception 'Invalid approval decision'; end if;
  if p_note is not null and char_length(btrim(p_note))>2000 then raise exception 'Approval note is too long'; end if;
  select * into v_request from admin_service.requests
    where school_id=p_school_id and id=p_request_id for update;
  if not found then raise exception 'Request not found'; end if;
  if v_request.approval_status<>'pending' then raise exception 'Request is not awaiting approval'; end if;
  if v_request.approver_id is distinct from v_actor
    and not private.has_school_table_permission(p_school_id,'admin_service','requests','update') then
    raise exception 'Only the assigned approver or an authorized Admin Service manager may decide';
  end if;
  perform set_config('admin_service.approval_decision','on',true);
  update admin_service.requests set
    approval_status=p_decision,
    approved_by=case when p_decision='approved' then v_actor else null end,
    approved_at=now(),
    approval_note=nullif(btrim(p_note),''),
    status=case when p_decision='approved' then 'open' else 'rejected' end,
    updated_at=now()
  where id=p_request_id and school_id=p_school_id;
  insert into admin_service.approval_events(school_id,request_id,approver_id,decision,note,actor_id)
  values(p_school_id,p_request_id,v_actor,p_decision,nullif(btrim(p_note),''),v_actor);
end;
$$;
revoke all on function admin_service.decide_request_approval(uuid,uuid,text,text) from public,anon;
grant execute on function admin_service.decide_request_approval(uuid,uuid,text,text) to authenticated;

commit;
