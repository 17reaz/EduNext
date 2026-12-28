-- Restrict the legacy SMS center tables to the granular Communications permissions.
drop policy if exists sms_wallets_member_read on public.sms_wallets;
create policy sms_wallets_member_read on public.sms_wallets for select to authenticated
using(private.has_school_permission(school_id,'communications.sms.send') or private.has_school_permission(school_id,'communications.manage.manage'));

drop policy if exists sms_delivery_logs_member_read on public.sms_delivery_logs;
create policy sms_delivery_logs_member_read on public.sms_delivery_logs for select to authenticated
using(private.has_school_permission(school_id,'communications.delivery_logs.view'));

drop policy if exists sms_recharge_requests_member_read on public.sms_recharge_requests;
create policy sms_recharge_requests_member_read on public.sms_recharge_requests for select to authenticated
using(private.has_school_permission(school_id,'communications.manage.manage'));

drop policy if exists sms_recharge_requests_member_submit on public.sms_recharge_requests;
create policy sms_recharge_requests_member_submit on public.sms_recharge_requests for insert to authenticated
with check(private.has_school_permission(school_id,'communications.manage.manage') and created_by=auth.uid() and status='pending' and reviewed_by is null and reviewed_at is null);
