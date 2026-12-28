-- Complete the remaining Admin Service approval, staff assignment and SLA workflows.
begin;

alter table admin_service.requests
  add column if not exists approver_id uuid references auth.users(id) on delete set null,
  add column if not exists approval_status text not null default 'not_required'
    check (approval_status in ('not_required','pending','approved','rejected')),
  add column if not exists approved_by uuid references auth.users(id) on delete set null,
  add column if not exists approved_at timestamptz,
  add column if not exists approval_note text;

create index if not exists admin_service_requests_school_assignee_idx
  on admin_service.requests(school_id,assigned_to,created_at desc);
create index if not exists admin_service_requests_school_approver_idx
  on admin_service.requests(school_id,approver_id,status) where approval_status='pending';

create table if not exists admin_service.approval_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  request_id uuid not null,
  approver_id uuid not null references auth.users(id) on delete restrict,
  decision text not null check (decision in ('approved','rejected','reassigned')),
  note text,
  decided_at timestamptz not null default now(),
  actor_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  foreign key (school_id,request_id)
    references admin_service.requests(school_id,id) on delete restrict
);
create index if not exists admin_service_approval_events_school_request_idx
  on admin_service.approval_events(school_id,request_id,decided_at desc);

create table if not exists admin_service.sla_alerts (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  request_id uuid not null,
  alert_type text not null check (alert_type in ('due_soon','overdue')),
  due_date date not null,
  recipient_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  foreign key (school_id,request_id)
    references admin_service.requests(school_id,id) on delete cascade,
  unique (school_id,request_id,alert_type,due_date)
);
create index if not exists admin_service_sla_alerts_school_created_idx
  on admin_service.sla_alerts(school_id,created_at desc);

alter table admin_service.approval_events enable row level security;
alter table admin_service.sla_alerts enable row level security;
grant select,insert on admin_service.approval_events to authenticated;
grant select,insert,update on admin_service.sla_alerts to authenticated;

drop policy if exists admin_service_approval_events_select on admin_service.approval_events;
create policy admin_service_approval_events_select on admin_service.approval_events
for select to authenticated using (
  private.has_school_table_permission(school_id,'admin_service','requests','view')
);
drop policy if exists admin_service_approval_events_insert on admin_service.approval_events;
create policy admin_service_approval_events_insert on admin_service.approval_events
for insert to authenticated with check (
  private.has_school_table_permission(school_id,'admin_service','requests','update')
  and actor_id=(select auth.uid())
);
drop policy if exists admin_service_sla_alerts_select on admin_service.sla_alerts;
create policy admin_service_sla_alerts_select on admin_service.sla_alerts
for select to authenticated using (
  private.has_school_table_permission(school_id,'admin_service','requests','view')
  and (recipient_id is null or recipient_id=(select auth.uid()))
);
drop policy if exists admin_service_sla_alerts_update on admin_service.sla_alerts;
create policy admin_service_sla_alerts_update on admin_service.sla_alerts
for update to authenticated using (
  private.has_school_table_permission(school_id,'admin_service','requests','update')
  and (recipient_id is null or recipient_id=(select auth.uid()))
) with check (
  private.has_school_table_permission(school_id,'admin_service','requests','update')
  and (recipient_id is null or recipient_id=(select auth.uid()))
);

-- Assignment and approver selection must point to active staff in the same school.
create or replace function admin_service.guard_request_staff()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if new.assigned_to is not null and not exists (
    select 1 from people.staff s
    where s.school_id=new.school_id and s.user_id=new.assigned_to and s.status='active'
  ) then raise exception 'Assignee must be an active staff member of this school'; end if;
  if new.approver_id is not null and not exists (
    select 1 from people.staff s
    where s.school_id=new.school_id and s.user_id=new.approver_id and s.status='active'
  ) then raise exception 'Approver must be an active staff member of this school'; end if;
  if tg_op='INSERT' and new.approval_status='not_required' and new.status='waiting' then
    new.approval_status := 'pending';
  end if;
  return new;
end;
$$;
drop trigger if exists admin_service_request_staff_guard on admin_service.requests;
create trigger admin_service_request_staff_guard
before insert or update of assigned_to,approver_id,approval_status,status on admin_service.requests
for each row execute function admin_service.guard_request_staff();

-- Approval decisions are atomic and append-only. Only the assigned approver or a
-- school member with the existing Admin Service update permission may decide.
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

-- Materialize due-soon and overdue reminders once per day. This function is intended
-- for a scheduled Supabase cron invocation and may also be called by an authorized
-- school administrator for an immediate refresh.
create or replace function admin_service.generate_sla_alerts(p_school_id uuid)
returns integer language plpgsql security definer set search_path=''
as $$
declare v_count integer;
begin
  if auth.uid() is not null and not private.has_school_table_permission(p_school_id,'admin_service','requests','view') then
    raise exception 'You do not have permission to view Admin Service SLA alerts';
  end if;
  insert into admin_service.sla_alerts(school_id,request_id,alert_type,due_date,recipient_id)
  select r.school_id,r.id,
    case when r.due_date < current_date then 'overdue' else 'due_soon' end,
    r.due_date,coalesce(r.assigned_to,r.approver_id)
  from admin_service.requests r
  where r.school_id=p_school_id and r.due_date is not null
    and r.status not in ('completed','rejected','cancelled','closed')
    and r.due_date <= current_date + 1
  on conflict (school_id,request_id,alert_type,due_date) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function admin_service.generate_sla_alerts(uuid) from public,anon;
grant execute on function admin_service.generate_sla_alerts(uuid) to authenticated;

-- Keep audit functions private to triggers.
revoke execute on function admin_service.guard_request_staff() from public,anon,authenticated;

commit;
