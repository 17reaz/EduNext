-- Enforce approval-required services on request creation and prevent bypass via direct status updates.
begin;

create or replace function admin_service.guard_request_staff()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_requires_approval boolean:=false;
begin
  if new.assigned_to is not null and not exists (
    select 1 from people.staff s where s.school_id=new.school_id and s.user_id=new.assigned_to and s.status='active'
  ) then raise exception 'Assignee must be an active staff member of this school'; end if;
  if new.approver_id is not null and not exists (
    select 1 from people.staff s where s.school_id=new.school_id and s.user_id=new.approver_id and s.status='active'
  ) then raise exception 'Approver must be an active staff member of this school'; end if;

  if new.service_id is not null then
    select requires_approval into v_requires_approval
    from admin_service.service_catalogue
    where school_id=new.school_id and id=new.service_id;
  end if;

  if tg_op='INSERT' then
    -- Never trust client-supplied approval metadata.
    new.approved_by:=null;
    new.approved_at:=null;
    new.approval_note:=null;
    if coalesce(v_requires_approval,false) or new.approver_id is not null or new.status='waiting' then
      new.approval_status:='pending';
      new.status:='waiting';
    else
      new.approval_status:='not_required';
      new.status:='open';
    end if;
  elsif tg_op='UPDATE' and old.approver_id is distinct from new.approver_id
    and new.approver_id is not null and new.approval_status='not_required' then
    new.approval_status:='pending';
    new.status:='waiting';
  end if;
  return new;
end;
$$;
revoke execute on function admin_service.guard_request_staff() from public,anon,authenticated;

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
  if old.approval_status='pending' and new.approval_status='pending'
    and new.status not in ('waiting','cancelled') then
    raise exception 'A pending request must be approved before work can proceed';
  end if;
  return new;
end;
$$;
revoke execute on function admin_service.guard_approval_transition() from public,anon,authenticated;
drop trigger if exists admin_service_approval_transition_guard on admin_service.requests;
create trigger admin_service_approval_transition_guard
before update of status,approval_status,approved_by,approved_at,approval_note on admin_service.requests
for each row execute function admin_service.guard_approval_transition();

commit;
