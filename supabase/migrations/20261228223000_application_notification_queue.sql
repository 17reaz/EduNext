alter table public.application_notification_logs
 add column if not exists subject text,
 add column if not exists message_body text,
 add column if not exists idempotency_key text,
 add column if not exists dedupe_key text;
alter table public.application_notification_logs drop constraint if exists application_notification_logs_status_check;
alter table public.application_notification_logs add constraint application_notification_logs_status_check
 check(status in ('queued','sent','failed','skipped'));
create unique index if not exists application_notification_logs_dedupe_idx
 on public.application_notification_logs(school_id,submission_id,event_type,channel,recipient,dedupe_key)
 where dedupe_key is not null;
grant update on public.application_notification_logs to authenticated;
drop policy if exists application_notification_logs_update on public.application_notification_logs;
create policy application_notification_logs_update on public.application_notification_logs for update to authenticated
 using(private.has_school_permission(school_id,'applications.manage.manage'))
 with check(private.has_school_permission(school_id,'applications.manage.manage'));
