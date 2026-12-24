-- Reconcile abandoned SMS reservations when the next send request arrives.
create or replace function public.sms_mark_stale_processing_for_review(p_older_than_minutes integer default 15)
returns integer language plpgsql security definer set search_path=''
as $fn$
declare v_count integer;
begin
  if coalesce(current_setting('request.jwt.claim.role',true),'') <> 'service_role' then
    raise exception 'service role required';
  end if;
  update public.sms_delivery_logs
    set status='review',
        provider_response=coalesce(provider_response,'No gateway outcome recorded; moved to manual review after timeout window')
    where status='processing'
      and created_at < now() - make_interval(mins=>greatest(1,least(coalesce(p_older_than_minutes,15),1440)));
  get diagnostics v_count = row_count;
  return v_count;
end;
$fn$;
revoke all on function public.sms_mark_stale_processing_for_review(integer) from public,anon,authenticated;
grant execute on function public.sms_mark_stale_processing_for_review(integer) to service_role;
