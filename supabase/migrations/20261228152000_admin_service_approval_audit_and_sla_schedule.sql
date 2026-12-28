-- Finish approval auditability and schedule SLA alert generation where pg_cron is enabled.
begin;

-- Enable Supabase Cron so SLA reminders are generated on an hourly schedule.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

create or replace function admin_service.guard_request_staff()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if new.assigned_to is not null and not exists (
    select 1 from people.staff s where s.school_id=new.school_id and s.user_id=new.assigned_to and s.status='active'
  ) then raise exception 'Assignee must be an active staff member of this school'; end if;
  if new.approver_id is not null and not exists (
    select 1 from people.staff s where s.school_id=new.school_id and s.user_id=new.approver_id and s.status='active'
  ) then raise exception 'Approver must be an active staff member of this school'; end if;
  if tg_op='INSERT' and new.status='waiting' then new.approval_status := 'pending'; end if;
  if tg_op='UPDATE' and old.approver_id is distinct from new.approver_id
    and new.approver_id is not null and new.approval_status='not_required' then
    new.approval_status := 'pending';
    new.status := 'waiting';
  end if;
  return new;
end;
$$;
revoke execute on function admin_service.guard_request_staff() from public,anon,authenticated;

create or replace function admin_service.record_approver_assignment_event()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if old.approver_id is distinct from new.approver_id then
    insert into admin_service.request_events(school_id,request_id,event_type,note,actor_id)
    values(new.school_id,new.id,'approver_changed',
      case when new.approver_id is null then 'Approval routing removed' else 'Approval routed to staff member' end,
      auth.uid());
  end if;
  return new;
end;
$$;
drop trigger if exists admin_service_approver_assignment_event on admin_service.requests;
create trigger admin_service_approver_assignment_event
after update of approver_id on admin_service.requests
for each row execute function admin_service.record_approver_assignment_event();
revoke execute on function admin_service.record_approver_assignment_event() from public,anon,authenticated;

create or replace function admin_service.generate_all_sla_alerts()
returns integer language plpgsql security definer set search_path=''
as $$
declare v_school uuid; v_total integer:=0;
begin
  for v_school in select distinct school_id from admin_service.requests loop
    v_total := v_total + admin_service.generate_sla_alerts(v_school);
  end loop;
  return v_total;
end;
$$;
revoke all on function admin_service.generate_all_sla_alerts() from public,anon,authenticated;

do $$
begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname='admin-service-sla-alerts';
    perform cron.schedule('admin-service-sla-alerts','0 * * * *',
      'select admin_service.generate_all_sla_alerts();');
  end if;
exception when undefined_table or undefined_function then
  raise notice 'pg_cron is not available; SLA alerts will be generated when Admin Service is opened.';
end;
$$;

commit;
