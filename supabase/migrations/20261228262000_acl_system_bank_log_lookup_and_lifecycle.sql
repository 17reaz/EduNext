-- Bank statement lookup is also available to users with ACL bank-log access.
drop policy if exists acl_bank_log_bank_accounts_select on finance.bank_accounts;
create policy acl_bank_log_bank_accounts_select on finance.bank_accounts for select to authenticated
using(private.has_school_permission(school_id,'acl-system.bank_logs.view'));

-- Set acknowledgement/resolution actors and timestamps for both new and existing alerts.
create or replace function private.set_critical_alert_lifecycle()
returns trigger language plpgsql set search_path=''
as $$
begin
 if new.status='acknowledged' and (tg_op='INSERT' or old.status is distinct from 'acknowledged') then
   new.acknowledged_by:=auth.uid(); new.acknowledged_at:=now();
 end if;
 if new.status='resolved' and (tg_op='INSERT' or old.status is distinct from 'resolved') then
   new.resolved_by:=auth.uid(); new.resolved_at:=now();
 elsif new.status<>'resolved' then
   new.resolved_by:=null; new.resolved_at:=null;
 end if;
 return new;
end;
$$;
drop trigger if exists critical_alert_lifecycle on operations.critical_alerts;
create trigger critical_alert_lifecycle before insert or update on operations.critical_alerts for each row execute function private.set_critical_alert_lifecycle();

alter table operations.payment_gateway_configs drop constraint if exists payment_gateway_active_requires_reference;
alter table operations.payment_gateway_configs add constraint payment_gateway_active_requires_reference
check(status <> 'active' or nullif(btrim(credential_reference),'') is not null);
alter table operations.attendance_connections drop constraint if exists attendance_active_requires_reference;
alter table operations.attendance_connections add constraint attendance_active_requires_reference
check(status <> 'active' or nullif(btrim(integration_reference),'') is not null);
