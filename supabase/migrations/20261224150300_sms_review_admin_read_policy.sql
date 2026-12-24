-- Allow platform administrators to inspect uncertain SMS sends for reconciliation.
drop policy if exists sms_logs_platform_admin_read on public.sms_delivery_logs;
create policy sms_logs_platform_admin_read on public.sms_delivery_logs
  for select to authenticated
  using(public.is_edunext_platform_admin());
